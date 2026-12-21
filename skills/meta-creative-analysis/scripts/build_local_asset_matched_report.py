from pathlib import Path
import json
import math
import os
import re
import sys
from collections import defaultdict

BASE = Path(os.environ.get("META_WORKSPACE") or os.environ.get("ADS_WORKSPACE") or os.getcwd()).resolve()
REPORT_SLUG = os.environ["META_REPORT_SLUG"]
ACCOUNT_ID = os.environ["META_ACCOUNT_ID"]
SINCE = os.environ["META_SINCE"]
UNTIL = os.environ["META_UNTIL"]
REPORT_DIR = BASE / "outputs" / REPORT_SLUG
RAW_DIR = REPORT_DIR / "raw"
META_ASSET_DIR = REPORT_DIR / "assets"
LOCAL_ASSET_DIR = Path(os.environ["LOCAL_ASSET_DIR"])
OUT_XLSX = REPORT_DIR / f"Meta素材成效_{ACCOUNT_ID}_{SINCE}_to_{UNTIL}_本地素材匹配版.xlsx"
MATCH_DIR = REPORT_DIR / "local_match_previews"
PYDEPS = BASE / "tools" / "pydeps"

if PYDEPS.exists():
    sys.path.insert(0, str(PYDEPS))

import imageio.v3 as iio
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


MATERIAL_RE = re.compile(r"\b((?:image|video|dpa)\s*\d+)\s*(?:-|_)?\s*text", re.I)
FALLBACK_RE = re.compile(r"\b((?:image|video|dpa)\s*\d+)\b", re.I)
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def material_key(name: str) -> str:
    match = MATERIAL_RE.search(name or "") or FALLBACK_RE.search(name or "")
    if not match:
        return "未匹配"
    return re.sub(r"\s+", "", match.group(1)).lower()


def num(value) -> float:
    try:
        return float(value or 0)
    except Exception:
        return 0.0


def action_value(actions, exact_types):
    for item in actions or []:
        if item.get("action_type") in exact_types:
            return num(item.get("value"))
    return 0.0


def first_action(actions, groups):
    for group in groups:
        value = action_value(actions, set(group))
        if value:
            return value
    return 0.0


def link_clicks(row):
    return first_action(row.get("actions"), [["link_click"]]) or num(row.get("clicks"))


def lead_count(row):
    return first_action(row.get("actions"), [["lead"], ["onsite_web_lead"], ["offsite_conversion.fb_pixel_lead"]])


def purchase_count(row):
    return first_action(row.get("actions"), [["purchase"], ["offsite_conversion.fb_pixel_purchase"], ["onsite_conversion.purchase"], ["omni_purchase"]])


def purchase_value(row):
    return first_action(row.get("action_values"), [["purchase"], ["offsite_conversion.fb_pixel_purchase"], ["onsite_conversion.purchase"], ["omni_purchase"]])


def safe_name(value: str) -> str:
    return "".join(c if c.isalnum() or c in "-_." else "_" for c in value)[:120]


def dhash(path: Path, hash_size=16):
    img = Image.open(path).convert("L").resize((hash_size + 1, hash_size), Image.LANCZOS)
    arr = np.asarray(img)
    return (arr[:, 1:] > arr[:, :-1]).astype(np.uint8).flatten()


def ahash(path: Path, hash_size=16):
    img = Image.open(path).convert("L").resize((hash_size, hash_size), Image.LANCZOS)
    arr = np.asarray(img)
    return (arr > arr.mean()).astype(np.uint8).flatten()


def color_vec(path: Path, bins=8):
    img = Image.open(path).convert("RGB").resize((96, 96), Image.LANCZOS)
    arr = np.asarray(img)
    hist = []
    for ch in range(3):
        h, _ = np.histogram(arr[:, :, ch], bins=bins, range=(0, 256), density=True)
        hist.extend(h)
    v = np.asarray(hist, dtype=float)
    norm = np.linalg.norm(v)
    return v / norm if norm else v


def aspect(path: Path):
    img = Image.open(path)
    return img.width / img.height if img.height else 1.0


def hamming(a, b):
    return int(np.count_nonzero(a != b))


def extract_video_frame(video_path: Path, label: str) -> Path | None:
    MATCH_DIR.mkdir(parents=True, exist_ok=True)
    out = MATCH_DIR / f"backend_frame_{safe_name(label)}_{safe_name(video_path.stem)}.png"
    if out.exists() and out.stat().st_size > 1000:
        return out
    frame = None
    for index in (30, 60, 15, 1, 0):
        try:
            frame = iio.imread(video_path, index=index)
            break
        except Exception:
            continue
    if frame is None:
        return None
    img = Image.fromarray(frame).convert("RGB")
    img.thumbnail((360, 220), Image.LANCZOS)
    canvas = Image.new("RGB", (360, 220), "white")
    canvas.paste(img, ((360 - img.width) // 2, (220 - img.height) // 2))
    canvas.save(out)
    return out


def thumb(path: Path | None, label: str) -> Path:
    MATCH_DIR.mkdir(parents=True, exist_ok=True)
    out = MATCH_DIR / f"thumb_{safe_name(label)}.png"
    if out.exists() and out.stat().st_size > 1000:
        return out
    if path and path.exists():
        try:
            img = Image.open(path).convert("RGBA")
            img.thumbnail((190, 118), Image.LANCZOS)
            canvas = Image.new("RGBA", (190, 118), (255, 255, 255, 0))
            canvas.alpha_composite(img, ((190 - img.width) // 2, (118 - img.height) // 2))
            canvas.save(out)
            return out
        except Exception:
            pass
    img = Image.new("RGB", (190, 118), "#F3F4F6")
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 18)
    except Exception:
        font = ImageFont.load_default()
    draw.text((14, 45), label, fill="#111827", font=font)
    img.save(out)
    return out


def style(ws):
    ws.freeze_panes = "A2"
    ws.sheet_view.showGridLines = False
    fill = PatternFill("solid", fgColor="1F4E78")
    white = Font(color="FFFFFF", bold=True)
    side = Side(style="thin", color="D9E2EC")
    border = Border(left=side, right=side, top=side, bottom=side)
    for cell in ws[1]:
        cell.fill = fill
        cell.font = white
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for row in ws.iter_rows():
        for cell in row:
            cell.border = border
            cell.alignment = Alignment(vertical="center", wrap_text=True)
    ws.auto_filter.ref = ws.dimensions


account = json.loads((RAW_DIR / "account.json").read_text(encoding="utf-8"))
insights = json.loads((RAW_DIR / "insights.json").read_text(encoding="utf-8"))
ads_list = json.loads((RAW_DIR / "ads.json").read_text(encoding="utf-8"))
ads = {item["id"]: item for item in ads_list}

local_images = [p for p in LOCAL_ASSET_DIR.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXTS]
local_features = []
for p in local_images:
    try:
        local_features.append({
            "path": p,
            "dhash": dhash(p),
            "ahash": ahash(p),
            "color": color_vec(p),
            "aspect": aspect(p),
        })
    except Exception:
        continue

grouped = defaultdict(lambda: {
    "ad_ids": set(),
    "ad_names": set(),
    "creative_ids": set(),
    "spend": 0.0,
    "impressions": 0.0,
    "link_clicks": 0.0,
    "lead_count": 0.0,
    "purchase_count": 0.0,
    "purchase_value": 0.0,
})
creative_to_material = {}
for row in insights:
    key = material_key(row.get("ad_name", ""))
    ad = ads.get(row.get("ad_id")) or {}
    creative_id = str((ad.get("creative") or {}).get("id") or "")
    if creative_id:
        creative_to_material[creative_id] = key
    g = grouped[key]
    g["ad_ids"].add(row.get("ad_id"))
    g["ad_names"].add(row.get("ad_name", ""))
    if creative_id:
        g["creative_ids"].add(creative_id)
    g["spend"] += num(row.get("spend"))
    g["impressions"] += num(row.get("impressions"))
    g["link_clicks"] += link_clicks(row)
    g["lead_count"] += lead_count(row)
    g["purchase_count"] += purchase_count(row)
    g["purchase_value"] += purchase_value(row)

backend_files_by_creative = defaultdict(list)
if META_ASSET_DIR.exists():
    for p in META_ASSET_DIR.iterdir():
        if p.is_file():
            backend_files_by_creative[p.name.split("_", 1)[0]].append(p)


def backend_refs_for_material(material: str, creative_ids: set[str]):
    refs = []
    for cid in sorted(creative_ids):
        for p in backend_files_by_creative.get(cid, []):
            if p.suffix.lower() in IMAGE_EXTS:
                refs.append(p)
            elif p.suffix.lower() == ".mp4":
                f = extract_video_frame(p, f"{material}_{cid}")
                if f:
                    refs.append(f)
    return refs


def match_local(refs: list[Path]):
    if not refs or not local_features:
        return None, None
    ref_features = []
    for r in refs:
        try:
            ref_features.append({
                "path": r,
                "dhash": dhash(r),
                "ahash": ahash(r),
                "color": color_vec(r),
                "aspect": aspect(r),
            })
        except Exception:
            continue
    if not ref_features:
        return None, None
    best = None
    for ref in ref_features:
        for loc in local_features:
            dh = hamming(ref["dhash"], loc["dhash"]) / len(ref["dhash"])
            ah = hamming(ref["ahash"], loc["ahash"]) / len(ref["ahash"])
            color_dist = float(np.linalg.norm(ref["color"] - loc["color"]))
            ar = abs(math.log((ref["aspect"] or 1) / (loc["aspect"] or 1)))
            score = 0.45 * dh + 0.30 * ah + 0.20 * min(color_dist, 2.0) / 2.0 + 0.05 * min(ar, 2.0) / 2.0
            cand = (score, loc["path"], ref["path"])
            if best is None or cand[0] < best[0]:
                best = cand
    return (best[1], best[0]) if best else (None, None)


summary_rows = []
match_rows = []
for material, g in grouped.items():
    refs = backend_refs_for_material(material, g["creative_ids"])
    local_match, score = match_local(refs)
    spend = g["spend"]
    imps = g["impressions"]
    clicks = g["link_clicks"]
    purchases = g["purchase_count"]
    value = g["purchase_value"]
    summary_rows.append({
        "素材名称": material,
        "素材类型": "video" if material.startswith("video") else ("dpa" if material.startswith("dpa") else "image"),
        "广告数量": len(g["ad_ids"]),
        "广告名称示例": "\n".join(sorted(g["ad_names"])[:6]),
        "花费": round(spend, 2),
        "曝光": int(imps),
        "链接点击": int(clicks),
        "CTR": clicks / imps if imps else 0,
        "CPC": spend / clicks if clicks else 0,
        "CPM": spend / imps * 1000 if imps else 0,
        "LEAD数": g["lead_count"],
        "购买数": purchases,
        "购买金额": round(value, 2),
        "CPA": spend / purchases if purchases else 0,
        "ROAS": value / spend if spend else 0,
        "本地匹配素材": str(local_match) if local_match else "",
        "匹配分数": round(score, 4) if score is not None else "",
        "后台参考数": len(refs),
        "preview": thumb(local_match, material),
    })
    match_rows.append({
        "素材名称": material,
        "本地匹配素材": str(local_match) if local_match else "",
        "匹配分数": round(score, 4) if score is not None else "",
        "后台参考图数量": len(refs),
        "广告名称示例": "\n".join(sorted(g["ad_names"])[:6]),
    })

summary_rows.sort(key=lambda x: (x["LEAD数"], x["花费"]), reverse=True)

wb = Workbook()
ws = wb.active
ws.title = "分析结论"
total_spend = sum(r["花费"] for r in summary_rows)
total_imps = sum(r["曝光"] for r in summary_rows)
total_clicks = sum(r["链接点击"] for r in summary_rows)
total_leads = sum(float(r["LEAD数"] or 0) for r in summary_rows)
ws.append(["SOLOS Meta素材成效分析（本地素材匹配版）"])
ws.append(["广告账号", f"{ACCOUNT_ID} / {account.get('name', '')}"])
ws.append(["日期范围", f"{SINCE} 至 {UNTIL}"])
ws.append(["素材包", str(LOCAL_ASSET_DIR)])
ws.append(["口径", "按广告名 imageXX/videoXX 聚合；素材预览使用本地素材包视觉匹配结果。"])
ws.append([])
for label, value in [
    ("素材组数", len(summary_rows)),
    ("本地素材图片数", len(local_features)),
    ("已匹配素材组数", sum(1 for r in summary_rows if r["本地匹配素材"])),
    ("未匹配素材组数", sum(1 for r in summary_rows if not r["本地匹配素材"])),
    ("总花费", total_spend),
    ("总曝光", total_imps),
    ("总链接点击", total_clicks),
    ("整体CTR", total_clicks / total_imps if total_imps else 0),
    ("整体CPC", total_spend / total_clicks if total_clicks else 0),
    ("LEAD数", total_leads),
    ("LEAD成本", total_spend / total_leads if total_leads else 0),
]:
    ws.append([label, value])
ws.column_dimensions["A"].width = 26
ws.column_dimensions["B"].width = 90
style(ws)

ws = wb.create_sheet("素材汇总")
headers = ["素材预览", "素材名称", "素材类型", "广告数量", "广告名称示例", "花费", "曝光", "链接点击", "CTR", "CPC", "CPM", "LEAD数", "LEAD成本", "购买数", "购买金额", "CPA", "ROAS", "本地匹配素材", "匹配分数", "后台参考数"]
ws.append(headers)
for r in summary_rows:
    lead_cost = r["花费"] / r["LEAD数"] if r["LEAD数"] else 0
    ws.append([
        "", r["素材名称"], r["素材类型"], r["广告数量"], r["广告名称示例"], r["花费"], r["曝光"], r["链接点击"], r["CTR"], r["CPC"], r["CPM"], r["LEAD数"], lead_cost, r["购买数"], r["购买金额"], r["CPA"], r["ROAS"], r["本地匹配素材"], r["匹配分数"], r["后台参考数"],
    ])
    row_no = ws.max_row
    ws.row_dimensions[row_no].height = 96
    ws.add_image(XLImage(str(r["preview"])), f"A{row_no}")
for col, width in {"A": 25, "B": 14, "C": 12, "D": 12, "E": 42, "F": 12, "G": 12, "H": 12, "I": 12, "J": 12, "K": 12, "L": 12, "M": 12, "N": 12, "O": 12, "P": 12, "Q": 12, "R": 78, "S": 12, "T": 12}.items():
    ws.column_dimensions[col].width = width
style(ws)

ws = wb.create_sheet("匹配明细")
ws.append(["素材名称", "本地匹配素材", "匹配分数", "后台参考图数量", "广告名称示例"])
for r in sorted(match_rows, key=lambda x: x["素材名称"]):
    ws.append([r["素材名称"], r["本地匹配素材"], r["匹配分数"], r["后台参考图数量"], r["广告名称示例"]])
for idx, width in enumerate([16, 90, 12, 16, 48], 1):
    ws.column_dimensions[get_column_letter(idx)].width = width
style(ws)

ws = wb.create_sheet("广告明细")
ad_headers = ["ad_id", "ad_name", "素材名称", "campaign_name", "adset_name", "spend", "impressions", "link_clicks", "ctr", "cpc", "cpm", "lead_count", "purchase_count", "purchase_value", "roas"]
ws.append(ad_headers)
for row in insights:
    spend = num(row.get("spend"))
    imps = num(row.get("impressions"))
    clicks = link_clicks(row)
    leads = lead_count(row)
    purchases = purchase_count(row)
    value = purchase_value(row)
    ws.append([row.get("ad_id"), row.get("ad_name"), material_key(row.get("ad_name", "")), row.get("campaign_name"), row.get("adset_name"), spend, int(imps), int(clicks), clicks / imps if imps else 0, spend / clicks if clicks else 0, spend / imps * 1000 if imps else 0, leads, purchases, value, value / spend if spend else 0])
for i in range(1, len(ad_headers) + 1):
    ws.column_dimensions[get_column_letter(i)].width = 18
ws.column_dimensions["B"].width = 32
ws.column_dimensions["D"].width = 36
ws.column_dimensions["E"].width = 36
style(ws)

wb.save(OUT_XLSX)
print(json.dumps({
    "output": str(OUT_XLSX),
    "material_count": len(summary_rows),
    "local_source_images": len(local_features),
    "matched_materials": sum(1 for r in summary_rows if r["本地匹配素材"]),
    "unmatched_materials": sum(1 for r in summary_rows if not r["本地匹配素材"]),
}, ensure_ascii=False, indent=2))
