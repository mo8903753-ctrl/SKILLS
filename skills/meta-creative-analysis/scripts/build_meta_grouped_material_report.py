from pathlib import Path
import json
import os
import re
import sys
from collections import defaultdict
from urllib.request import Request, urlopen

BASE = Path(os.environ.get("META_WORKSPACE") or os.environ.get("ADS_WORKSPACE") or os.getcwd()).resolve()
REPORT_SLUG = os.environ["META_REPORT_SLUG"]
ACCOUNT_ID = os.environ["META_ACCOUNT_ID"]
SINCE = os.environ["META_SINCE"]
UNTIL = os.environ["META_UNTIL"]
OUT_DIR = BASE / "outputs" / REPORT_SLUG
RAW_DIR = OUT_DIR / "raw"
ASSET_DIR = OUT_DIR / "assets"
PREVIEW_DIR = OUT_DIR / "group_previews"
PYDEPS = BASE / "tools" / "pydeps"
OUTPUT_XLSX = OUT_DIR / f"Meta素材成效_{ACCOUNT_ID}_{SINCE}_to_{UNTIL}_素材名称汇总版.xlsx"

if PYDEPS.exists():
    sys.path.insert(0, str(PYDEPS))

import imageio.v3 as iio
from PIL import Image, ImageDraw, ImageFont
from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


MATERIAL_RE = re.compile(r"\b((?:image|video|dpa)\s*\d+)\s*(?:-|_)?\s*text", re.I)
FALLBACK_RE = re.compile(r"\b((?:image|video|dpa)\s*\d+)\b", re.I)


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


def purchase_count(row):
    return first_action(row.get("actions"), [["purchase"], ["offsite_conversion.fb_pixel_purchase"], ["onsite_conversion.purchase"], ["omni_purchase"]])


def purchase_value(row):
    return first_action(row.get("action_values"), [["purchase"], ["offsite_conversion.fb_pixel_purchase"], ["onsite_conversion.purchase"], ["omni_purchase"]])


def lead_count(row):
    return first_action(row.get("actions"), [["lead"], ["onsite_web_lead"], ["offsite_conversion.fb_pixel_lead"]])


def safe_name(value: str) -> str:
    return "".join(c if c.isalnum() or c in "-_." else "_" for c in value)[:120]


def download_preview(url: str, material: str) -> Path | None:
    if not url:
        return None
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    out = PREVIEW_DIR / f"{safe_name(material)}_remote.jpg"
    if out.exists() and out.stat().st_size > 1000:
        return out
    try:
        req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urlopen(req, timeout=25) as response:
            out.write_bytes(response.read())
        return out if out.stat().st_size > 1000 else None
    except Exception:
        return None


def extract_frame(video_path: Path, material: str) -> Path | None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    out = PREVIEW_DIR / f"{safe_name(material)}_{safe_name(video_path.stem)}_frame.png"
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


def make_thumb(path: Path | None, label: str) -> Path:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    out = PREVIEW_DIR / f"thumb_{safe_name(label)}.png"
    if out.exists() and out.stat().st_size > 1000:
        return out
    if path and path.exists():
        try:
            img = Image.open(path).convert("RGBA")
            img.thumbnail((180, 110), Image.LANCZOS)
            canvas = Image.new("RGBA", (180, 110), (255, 255, 255, 0))
            canvas.alpha_composite(img, ((180 - img.width) // 2, (110 - img.height) // 2))
            canvas.save(out)
            return out
        except Exception:
            pass
    img = Image.new("RGB", (180, 110), "#F3F4F6")
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 18)
    except Exception:
        font = ImageFont.load_default()
    draw.text((14, 42), label, fill="#111827", font=font)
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

preview_by_material = {}
asset_ref_by_material = {}
asset_type_by_material = {}

local_files_by_creative = defaultdict(list)
if ASSET_DIR.exists():
    for path in ASSET_DIR.iterdir():
        if path.is_file():
            prefix = path.name.split("_", 1)[0]
            local_files_by_creative[prefix].append(path)

for material, g in grouped.items():
    local_preview = None
    for creative_id in sorted(g["creative_ids"]):
        files = local_files_by_creative.get(creative_id, [])
        if material.startswith("video"):
            mp4 = next((p for p in files if p.suffix.lower() == ".mp4"), None)
            if mp4:
                local_preview = extract_frame(mp4, material)
                asset_ref_by_material[material] = str(mp4)
                asset_type_by_material[material] = "video_frame"
                break
        img = next((p for p in files if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}), None)
        if img:
            local_preview = img
            asset_ref_by_material[material] = str(img)
            asset_type_by_material[material] = "image" if material.startswith("image") else "thumbnail"
            break
    if not local_preview:
        # Use creative URLs only as preview fallback, not as source performance logic.
        for ad in ads_list:
            cid = str((ad.get("creative") or {}).get("id") or "")
            if cid not in g["creative_ids"]:
                continue
            creative = ad.get("creative") or {}
            url = creative.get("image_url") or creative.get("thumbnail_url")
            local_preview = download_preview(url, material)
            if local_preview:
                asset_ref_by_material[material] = url or ""
                asset_type_by_material[material] = "preview"
                break
    preview_by_material[material] = make_thumb(local_preview, material)

summary_rows = []
for material, g in grouped.items():
    spend = g["spend"]
    imps = g["impressions"]
    clicks = g["link_clicks"]
    purchases = g["purchase_count"]
    value = g["purchase_value"]
    summary_rows.append({
        "素材名称": material,
        "素材类型": asset_type_by_material.get(material, "unknown"),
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
        "素材文件/URL": asset_ref_by_material.get(material, ""),
        "preview": preview_by_material.get(material),
    })
summary_rows.sort(key=lambda x: (x["购买金额"], x["购买数"], x["花费"]), reverse=True)

wb = Workbook()
ws = wb.active
ws.title = "分析结论"
total_spend = sum(r["花费"] for r in summary_rows)
total_imps = sum(r["曝光"] for r in summary_rows)
total_clicks = sum(r["链接点击"] for r in summary_rows)
total_purchases = sum(r["购买数"] for r in summary_rows)
total_value = sum(r["购买金额"] for r in summary_rows)
ws.append(["Meta素材成效分析结论（按素材名称聚合）"])
ws.append(["广告账号", f"{ACCOUNT_ID} / {account.get('name', '')}"])
ws.append(["日期范围", f"{SINCE} 至 {UNTIL}"])
ws.append(["口径", "从广告名称解析 imageXX / videoXX / dpaXX，忽略 -textXX 后缀，合并同一素材不同文案/广告。"])
ws.append([])
ws.append(["整体KPI", "数值"])
for label, value in [
    ("素材数", len(summary_rows)),
    ("图片素材数", sum(1 for r in summary_rows if str(r["素材名称"]).startswith("image"))),
    ("视频素材数", sum(1 for r in summary_rows if str(r["素材名称"]).startswith("video"))),
    ("DPA素材数", sum(1 for r in summary_rows if str(r["素材名称"]).startswith("dpa"))),
    ("未匹配素材数", sum(1 for r in summary_rows if r["素材名称"] == "未匹配")),
    ("总花费", total_spend),
    ("总曝光", total_imps),
    ("总链接点击", total_clicks),
    ("整体CTR", total_clicks / total_imps if total_imps else 0),
    ("整体CPC", total_spend / total_clicks if total_clicks else 0),
    ("购买数", total_purchases),
    ("购买金额", total_value),
    ("整体CPA", total_spend / total_purchases if total_purchases else 0),
    ("整体ROAS", total_value / total_spend if total_spend else 0),
]:
    ws.append([label, value])
ws.append([])
ws.append(["购买金额Top 10", "素材名称", "素材类型", "广告数量", "花费", "购买数", "购买金额", "ROAS"])
for i, r in enumerate(summary_rows[:10], 1):
    ws.append([i, r["素材名称"], r["素材类型"], r["广告数量"], r["花费"], r["购买数"], r["购买金额"], r["ROAS"]])
for col, width in {"A": 34, "B": 24, "C": 18, "D": 14, "E": 14, "F": 14, "G": 14, "H": 14}.items():
    ws.column_dimensions[col].width = width
style(ws)

ws = wb.create_sheet("素材汇总")
headers = ["素材预览", "素材名称", "素材类型", "广告数量", "广告名称示例", "花费", "曝光", "链接点击", "CTR", "CPC", "CPM", "LEAD数", "购买数", "购买金额", "CPA", "ROAS", "素材文件/URL"]
ws.append(headers)
for r in summary_rows:
    ws.append([""] + [r[h] for h in headers[1:]])
    row_no = ws.max_row
    ws.row_dimensions[row_no].height = 95
    if r["preview"]:
        ws.add_image(XLImage(str(r["preview"])), f"A{row_no}")
for col, width in {"A": 24, "B": 16, "C": 14, "D": 12, "E": 42, "F": 12, "G": 13, "H": 13, "I": 12, "J": 12, "K": 12, "L": 12, "M": 12, "N": 13, "O": 12, "P": 12, "Q": 58}.items():
    ws.column_dimensions[col].width = width
style(ws)

ws = wb.create_sheet("广告明细")
ad_headers = ["ad_id", "ad_name", "素材名称", "campaign_name", "adset_name", "spend", "impressions", "link_clicks", "ctr", "cpc", "cpm", "lead_count", "purchase_count", "purchase_value", "roas"]
ws.append(ad_headers)
for row in insights:
    spend = num(row.get("spend"))
    imps = num(row.get("impressions"))
    clicks = link_clicks(row)
    value = purchase_value(row)
    purchases = purchase_count(row)
    ws.append([
        row.get("ad_id"), row.get("ad_name"), material_key(row.get("ad_name", "")),
        row.get("campaign_name"), row.get("adset_name"), spend, int(imps), int(clicks),
        clicks / imps if imps else 0, spend / clicks if clicks else 0, spend / imps * 1000 if imps else 0,
        lead_count(row), purchases, value, value / spend if spend else 0,
    ])
for i in range(1, len(ad_headers) + 1):
    ws.column_dimensions[get_column_letter(i)].width = 18
ws.column_dimensions["B"].width = 38
ws.column_dimensions["D"].width = 34
ws.column_dimensions["E"].width = 34
style(ws)

ws = wb.create_sheet("账户信息")
ws.append(["字段", "值"])
for k, v in account.items():
    ws.append([k, json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v])
ws.append(["分析日期范围", f"{SINCE} 至 {UNTIL}"])
ws.append(["说明", "本表只使用该日期范围内广告级 insights；素材按广告名称前缀聚合。"])
ws.column_dimensions["A"].width = 24
ws.column_dimensions["B"].width = 80
style(ws)

wb.save(OUTPUT_XLSX)
print(json.dumps({
    "output": str(OUTPUT_XLSX),
    "material_count": len(summary_rows),
    "image_count": sum(1 for r in summary_rows if str(r["素材名称"]).startswith("image")),
    "video_count": sum(1 for r in summary_rows if str(r["素材名称"]).startswith("video")),
    "dpa_count": sum(1 for r in summary_rows if str(r["素材名称"]).startswith("dpa")),
    "unmatched_count": sum(1 for r in summary_rows if r["素材名称"] == "未匹配"),
    "ad_rows": len(insights),
}, ensure_ascii=False, indent=2))
