from __future__ import annotations

import datetime as dt
import json
import math
import hashlib
import os
import re
import sys
import time
from collections import defaultdict
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

def load_rendering_dependencies():
    global Workbook,XLImage,Alignment,Border,Font,PatternFill,Side,get_column_letter,Image,ImageDraw,ImageFont
    from openpyxl import Workbook
    from openpyxl.drawing.image import Image as XLImage
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    from PIL import Image, ImageDraw, ImageFont


sys.path.insert(0, str(Path(__file__).resolve().parent))
from ads_api_governor import account_locks, is_meta_rate_limit, record_usage_headers


BASE = Path(os.environ.get("META_WORKSPACE") or os.environ.get("ADS_WORKSPACE") or os.getcwd()).resolve()
REPORT_SLUG = os.environ.get("META_REPORT_SLUG", "meta_creative_analysis")
OUT_DIR = BASE / "outputs" / REPORT_SLUG
ASSET_DIR = OUT_DIR / "assets"
THUMB_DIR = OUT_DIR / "thumbs"
RAW_DIR = OUT_DIR / "raw"
ACCOUNT_ID = os.environ.get("META_ACCOUNT_ID", "").removeprefix("act_")
GRAPH_VERSION = "v25.0"
SINCE = os.environ.get("META_SINCE", "")
UNTIL = os.environ.get("META_UNTIL", "")


def graph_get(path: str, params: dict | None = None):
    params = dict(params or {})
    token = os.environ.get("META_ACCESS_TOKEN", "").strip()
    if not token:
        raise RuntimeError("Inject META_ACCESS_TOKEN securely from Keychain")
    params["access_token"] = token
    url = f"https://graph.facebook.com/{GRAPH_VERSION}/{path}?{urlencode(params, doseq=True)}"
    return graph_get_url(url)


def graph_get_url(url: str):
    for attempt in range(2):
        try:
            with urlopen(url, timeout=90) as response:
                record_usage_headers(
                    platform="meta",
                    account_id=ACCOUNT_ID,
                    operation=urlparse(url).path,
                    headers=dict(response.headers.items()),
                )
                return json.loads(response.read().decode("utf-8"))
        except HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            record_usage_headers(
                platform="meta",
                account_id=ACCOUNT_ID,
                operation=f"{urlparse(url).path}:ERROR",
                headers=dict(exc.headers.items()) if exc.headers else {},
            )
            try:
                payload = json.loads(body)
            except json.JSONDecodeError:
                payload = None
            if is_meta_rate_limit(http_status=exc.code, payload=payload, text=body):
                raise RuntimeError(f"Meta Graph API rate limit {exc.code}") from exc
            if exc.code not in {500, 502, 503, 504} or attempt == 1:
                raise RuntimeError(f"Meta Graph API error {exc.code}") from exc
            time.sleep(2)


def graph_paginate(path: str, params: dict):
    result = graph_get(path, params)
    data = list(result.get("data", []))
    while result.get("paging", {}).get("next"):
        result = graph_get_url(result["paging"]["next"])
        data.extend(result.get("data", []))
    return data


def fetch_ads_bulk(ad_ids: list[str]) -> list[dict]:
    fields = (
        "id,name,status,effective_status,campaign{name},adset{name},"
        "creative{id,name,thumbnail_url,image_url,image_hash,video_id,body,title,object_story_spec,asset_feed_spec}"
    )
    output: list[dict] = []
    for start in range(0, len(ad_ids), 50):
        batch = ad_ids[start : start + 50]
        payload = graph_get("", {"ids": ",".join(batch), "fields": fields})
        for ad_id in batch:
            item = payload.get(ad_id)
            if isinstance(item, dict):
                output.append(item)
            else:
                output.append({"id": ad_id, "name": "", "creative": {}, "fetch_error": "missing from bulk response"})
    return output


def clean_filename(value: str, fallback: str) -> str:
    value = re.sub(r"[\\/:*?\"<>|\r\n]+", "_", value or "").strip()
    value = re.sub(r"\s+", " ", value)
    return (value[:90] or fallback).strip(" .")


def num(value) -> float:
    try:
        return float(value or 0)
    except Exception:
        return 0.0


def action_value(actions, exact_types):
    exact = set(exact_types)
    for item in actions or []:
        if item.get("action_type") in exact:
            return num(item.get("value"))
    return 0.0


def first_action(actions, groups):
    for group in groups:
        value = action_value(actions, group)
        if value:
            return value
    return 0.0


def link_clicks(row):
    return first_action(row.get("actions"), [["link_click"]]) or num(row.get("clicks"))


def purchase_count(row):
    return first_action(
        row.get("actions"),
        [["purchase"], ["offsite_conversion.fb_pixel_purchase"], ["onsite_conversion.purchase"], ["omni_purchase"]],
    )


def purchase_value(row):
    return first_action(
        row.get("action_values"),
        [["purchase"], ["offsite_conversion.fb_pixel_purchase"], ["onsite_conversion.purchase"], ["omni_purchase"]],
    )


def lead_count(row):
    return first_action(
        row.get("actions"),
        [["lead"], ["onsite_web_lead"], ["offsite_conversion.fb_pixel_lead"]],
    )


def select_source_ads(insights, ads_data, campaign_filter="", limit=3, campaign_ids=None):
    """Bound the source-only conversation delivery before any media downloads.

    Ordinary full exports retain their existing behavior. Selection uses the
    registered literal campaign filter and original Meta LEADS arithmetic.
    """
    if type(limit) is not int or not 1 <= limit <= 5:
        raise ValueError("bounded creative source limit required")
    if campaign_ids is not None and(not isinstance(campaign_ids,list)or len(campaign_ids)>32 or any(not isinstance(x,str)or not x.isdigit()for x in campaign_ids)):
        raise ValueError("registered stable campaign IDs required")
    totals = {}
    for row in insights:
        if campaign_ids and str(row.get("campaign_id",""))not in campaign_ids:
            continue
        if not campaign_ids and campaign_filter and campaign_filter not in str(row.get("campaign_name", "")):
            continue
        ad_id = str(row.get("ad_id", ""))
        if not ad_id:
            continue
        spend, leads = num(row.get("spend")), lead_count(row)
        if not all(math.isfinite(x) and x >= 0 for x in (spend, leads)):
            raise ValueError("invalid creative ranking metrics")
        item = totals.setdefault(ad_id, {"ad_id": ad_id, "ad_name": row.get("ad_name", ""), "spend": 0, "leads": 0})
        item["spend"] += spend
        item["leads"] += leads
    candidates = list(totals.values())
    for item in candidates:
        item["cpl"] = item["spend"] / item["leads"] if item["leads"] else None
    converted = [x for x in candidates if x["spend"] > 0 and x["leads"] > 0]
    stable = [x for x in converted if x["leads"] >= 3]
    pool = stable or converted
    criterion = "lead_cpl_ascending" if pool else "no_verified_lead_winner"
    ranked = sorted(pool, key=lambda x: (x["cpl"], -x["leads"], x["ad_id"])) if pool else sorted(candidates, key=lambda x: (-x["spend"], x["ad_id"]))
    chosen = [x["ad_id"] for x in ranked[:limit]]
    by_id = {str(x.get("id", "")): x for x in ads_data}
    return [by_id[x] for x in chosen if x in by_id], dict(criterion=criterion, minimum_leads=3 if stable else 1 if converted else None,
        requested_limit=limit, selected_ad_ids=chosen, candidate_metrics=sorted(candidates, key=lambda x: x["ad_id"]),
        campaign_filter=campaign_filter, campaign_ids=campaign_ids or[],insufficient_conversion_sample=not bool(stable))


def source_checkpoint(path, value):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def extract_creative_assets(creative):
    assets = []
    if not creative:
        return assets

    def add(kind, asset_id="", url="", label="", source=""):
        key = (kind, asset_id, url)
        if any((a["kind"], a["asset_id"], a["url"]) == key for a in assets):
            return
        assets.append({"kind": kind, "asset_id": asset_id or "", "url": url or "", "label": label or "", "source": source})

    if creative.get("image_url"):
        add("image", creative.get("image_hash", ""), creative.get("image_url"), "creative image_url", "creative.image_url")
    if creative.get("thumbnail_url"):
        add("thumbnail", "", creative.get("thumbnail_url"), "creative thumbnail", "creative.thumbnail_url")
    if creative.get("video_id"):
        add("video", str(creative.get("video_id")), "", "creative video_id", "creative.video_id")

    spec = creative.get("object_story_spec") or {}
    for node in [spec.get("video_data") or {}, spec.get("link_data") or {}, spec.get("template_data") or {}]:
        if node.get("video_id"):
            add("video", str(node.get("video_id")), "", "object_story video", "object_story_spec")
        if node.get("image_hash"):
            add("image_hash", str(node.get("image_hash")), "", "object_story image_hash", "object_story_spec")
        if node.get("picture"):
            add("image", "", node.get("picture"), "object_story picture", "object_story_spec")

    afs = creative.get("asset_feed_spec") or {}
    for image in afs.get("images") or []:
        if image.get("url"):
            add("image", image.get("hash", ""), image.get("url"), image.get("adlabels", [{}])[0].get("name", ""), "asset_feed_spec.images")
        elif image.get("hash"):
            add("image_hash", image.get("hash"), "", image.get("adlabels", [{}])[0].get("name", ""), "asset_feed_spec.images")
    for video in afs.get("videos") or []:
        if video.get("video_id"):
            add("video", str(video.get("video_id")), "", video.get("adlabels", [{}])[0].get("name", ""), "asset_feed_spec.videos")
    return assets


def download_url(url: str, out: Path):
    if out.exists() and out.stat().st_size > 1000:
        return True
    request = Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urlopen(request, timeout=25) as response:
            out.write_bytes(response.read())
        return out.exists() and out.stat().st_size > 1000
    except Exception:
        return False


def resolve_and_download_asset(asset, creative_id):
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    kind = asset["kind"]
    asset_id = asset["asset_id"]
    url = asset["url"]
    downloaded_path = ""
    resolved_kind = kind
    resolved_url = url
    note = ""

    if kind == "image_hash" and asset_id:
        try:
            data = graph_get(f"act_{ACCOUNT_ID}/adimages", {"hashes": json.dumps([asset_id]), "fields": "hash,url,url_128"})
            images = data.get("data", [])
            if images:
                resolved_url = images[0].get("url") or images[0].get("url_128") or ""
                resolved_kind = "image"
        except Exception as exc:
            note = f"image hash resolve failed: {exc}"

    if kind == "video" and asset_id:
        try:
            video = graph_get(asset_id, {"fields": "id,source,picture,thumbnails,title,length"})
            resolved_url = video.get("source") or ""
            if resolved_url:
                out = ASSET_DIR / f"{creative_id}_{asset_id}.mp4"
                if download_url(resolved_url, out):
                    downloaded_path = str(out)
                    resolved_kind = "video_source"
            if not downloaded_path and os.environ.get("META_SOURCE_ONLY") != "1":
                thumbs = (((video.get("thumbnails") or {}).get("data")) or [])
                thumb_url = (thumbs[0].get("uri") if thumbs else "") or video.get("picture") or ""
                if thumb_url:
                    out = ASSET_DIR / f"{creative_id}_{asset_id}_thumbnail.jpg"
                    if download_url(thumb_url, out):
                        downloaded_path = str(out)
                        resolved_kind = "video_thumbnail"
                        note = "video source unavailable; downloaded thumbnail"
        except Exception as exc:
            note = f"video resolve failed: {exc}"

    if resolved_kind in {"image", "thumbnail"} and resolved_url:
        path = urlparse(resolved_url).path.lower()
        ext = ".jpg"
        if path.endswith(".png"):
            ext = ".png"
        elif path.endswith(".webp"):
            ext = ".webp"
        out = ASSET_DIR / f"{creative_id}_{clean_filename(asset_id or asset['label'] or resolved_kind, resolved_kind)}{ext}"
        if download_url(resolved_url, out):
            downloaded_path = str(out)
        elif not note:
            note = "download failed"

    return {
        **asset,
        "resolved_kind": resolved_kind,
        "resolved_url": resolved_url,
        "downloaded_path": downloaded_path,
        "note": note,
    }


def image_preview_card(text, out):
    img = Image.new("RGB", (360, 220), "#1F2937")
    draw = ImageDraw.Draw(img)
    try:
        font_big = ImageFont.truetype("arial.ttf", 34)
        font_small = ImageFont.truetype("arial.ttf", 22)
    except Exception:
        font_big = ImageFont.load_default()
        font_small = ImageFont.load_default()
    draw.text((28, 42), "VIDEO", fill="#FFFFFF", font=font_big)
    draw.text((28, 118), text[:34], fill="#D1D5DB", font=font_small)
    img.save(out)
    return out


def thumb_for(path_value, label):
    THUMB_DIR.mkdir(parents=True, exist_ok=True)
    if not path_value:
        out = THUMB_DIR / f"placeholder_{clean_filename(label, 'asset')}.png"
        return image_preview_card(label or "No preview", out)
    source = Path(path_value)
    if source.suffix.lower() == ".mp4":
        out = THUMB_DIR / f"placeholder_{source.stem}.png"
        return image_preview_card(source.name, out)
    out = THUMB_DIR / f"thumb_{source.stem}.png"
    if out.exists():
        return out
    try:
        img = Image.open(source).convert("RGBA")
        img.thumbnail((180, 110), Image.LANCZOS)
        canvas = Image.new("RGBA", (180, 110), (255, 255, 255, 0))
        canvas.alpha_composite(img, ((180 - img.width) // 2, (110 - img.height) // 2))
        canvas.save(out)
        return out
    except Exception:
        out = THUMB_DIR / f"placeholder_{clean_filename(source.stem, 'asset')}.png"
        return image_preview_card(source.name, out)


def add_img(ws, path_value, cell, label):
    img = XLImage(str(thumb_for(path_value, label)))
    ws.add_image(img, cell)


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


def write_workbook(account, insights, ads, asset_rows, creative_summary, out_path):
    wb = Workbook()
    wb.remove(wb.active)

    ws = wb.create_sheet("素材汇总")
    ws.append(["素材预览", "素材键", "素材类型", "关联广告数", "花费", "曝光", "链接点击", "CTR", "CPC", "CPM", "购买数", "购买金额", "CPA", "ROAS", "素材文件/URL"])
    for row in creative_summary:
        ws.append([
            "",
            row["creative_key"],
            row["asset_type"],
            row["ads_count"],
            row["spend"],
            row["impressions"],
            row["link_clicks"],
            row["ctr"],
            row["cpc"],
            row["cpm"],
            row["purchase_count"],
            row["purchase_value"],
            row["cpa"],
            row["roas"],
            row["asset_ref"],
        ])
        r = ws.max_row
        ws.row_dimensions[r].height = 92
        add_img(ws, row.get("preview_path"), f"A{r}", row["creative_key"])
    for col, width in {"A": 24, "B": 32, "C": 16, "D": 12, "E": 12, "F": 13, "G": 13, "H": 12, "I": 12, "J": 12, "K": 12, "L": 13, "M": 12, "N": 12, "O": 62}.items():
        ws.column_dimensions[col].width = width
    style(ws)

    ws = wb.create_sheet("广告明细")
    headers = ["ad_id", "ad_name", "campaign_name", "adset_name", "creative_id", "spend", "impressions", "link_clicks", "ctr", "cpc", "cpm", "lead_count", "purchase_count", "purchase_value", "roas"]
    ws.append(headers)
    for row in insights:
        spend = num(row.get("spend"))
        imps = num(row.get("impressions"))
        clicks = link_clicks(row)
        purchases = purchase_count(row)
        value = purchase_value(row)
        ws.append([
            row.get("ad_id"), row.get("ad_name"), row.get("campaign_name"), row.get("adset_name"),
            (ads.get(row.get("ad_id")) or {}).get("creative", {}).get("id", ""),
            spend, imps, clicks,
            clicks / imps if imps else 0,
            spend / clicks if clicks else 0,
            spend / imps * 1000 if imps else 0,
            lead_count(row), purchases, value, value / spend if spend else 0,
        ])
    for i in range(1, len(headers) + 1):
        ws.column_dimensions[get_column_letter(i)].width = 18
    ws.column_dimensions["B"].width = 42
    ws.column_dimensions["C"].width = 34
    ws.column_dimensions["D"].width = 34
    style(ws)

    ws = wb.create_sheet("素材下载清单")
    headers = ["creative_id", "ad_id", "ad_name", "素材类型", "asset_id", "来源字段", "resolved_kind", "已下载文件", "resolved_url", "备注"]
    ws.append(headers)
    for row in asset_rows:
        ws.append([row.get(h, "") for h in headers])
    for i in range(1, len(headers) + 1):
        ws.column_dimensions[get_column_letter(i)].width = 22
    ws.column_dimensions["C"].width = 44
    ws.column_dimensions["H"].width = 58
    ws.column_dimensions["I"].width = 58
    style(ws)

    ws = wb.create_sheet("账户信息")
    ws.append(["字段", "值"])
    for k, v in account.items():
        ws.append([k, json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v])
    ws.append(["分析日期范围", f"{SINCE} 至 {UNTIL}"])
    ws.append(["说明", "今天 2026-06-01 数据未纳入，避免当天数据波动。"])
    ws.column_dimensions["A"].width = 24
    ws.column_dimensions["B"].width = 80
    style(ws)

    wb.save(out_path)


def _main_locked():
    global REPORT_SLUG, OUT_DIR, ASSET_DIR, THUMB_DIR, RAW_DIR, ACCOUNT_ID, SINCE, UNTIL
    REPORT_SLUG = os.environ.get("META_REPORT_SLUG", REPORT_SLUG)
    ACCOUNT_ID = os.environ.get("META_ACCOUNT_ID", ACCOUNT_ID).removeprefix("act_")
    SINCE = os.environ.get("META_SINCE", SINCE)
    UNTIL = os.environ.get("META_UNTIL", UNTIL)
    if not ACCOUNT_ID or not SINCE or not UNTIL:
        raise RuntimeError("Set META_ACCOUNT_ID, META_SINCE, and META_UNTIL before running this script.")
    OUT_DIR = BASE / "outputs" / REPORT_SLUG
    ASSET_DIR = OUT_DIR / "assets"
    THUMB_DIR = OUT_DIR / "thumbs"
    RAW_DIR = OUT_DIR / "raw"
    for d in [OUT_DIR, ASSET_DIR, RAW_DIR, THUMB_DIR]:
        d.mkdir(parents=True, exist_ok=True)

    account = graph_get(f"act_{ACCOUNT_ID}", {"fields": "id,name,account_status,currency,timezone_name"})
    insights = graph_paginate(
        f"act_{ACCOUNT_ID}/insights",
        {
            "fields": "account_id,account_name,campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,impressions,clicks,spend,actions,action_values,date_start,date_stop",
            "level": "ad",
            "time_range[since]": SINCE,
            "time_range[until]": UNTIL,
            "limit": "500",
        },
    )

    RAW_DIR.joinpath("account.json").write_text(json.dumps(account, ensure_ascii=False, indent=2), encoding="utf-8")
    RAW_DIR.joinpath("insights.json").write_text(json.dumps(insights, ensure_ascii=False, indent=2), encoding="utf-8")

    insight_ad_ids = sorted({row.get("ad_id") for row in insights if row.get("ad_id")})
    source_only = os.environ.get("META_SOURCE_ONLY") == "1"
    bounded_source = source_only and bool(os.environ.get("META_SOURCE_TOP_N"))
    if bounded_source:
        selected, selection = select_source_ads(insights, [{"id": x} for x in insight_ad_ids], os.environ.get("META_CAMPAIGN_FILTER", ""), int(os.environ.get("META_SOURCE_TOP_N", "3")),json.loads(os.environ.get('META_CAMPAIGN_IDS','[]')))
        insight_ad_ids = [x["id"] for x in selected]
        source_checkpoint(RAW_DIR / "selection.json", selection)
    ads_data = fetch_ads_bulk(insight_ad_ids)
    ads = {item["id"]: item for item in ads_data}
    RAW_DIR.joinpath("ads.json").write_text(json.dumps(ads_data, ensure_ascii=False, indent=2), encoding="utf-8")

    asset_rows = []
    downloaded_by_key = {}
    for ad in ads_data:
        creative = ad.get("creative") or {}
        creative_id = creative.get("id", ad.get("id", "creative"))
        candidates=extract_creative_assets(creative)
        if bounded_source:
            if creative.get('image_hash')and not any(x['kind']=='image_hash'and x['asset_id']==creative['image_hash']for x in candidates):candidates.insert(0,dict(kind='image_hash',asset_id=creative['image_hash'],url='',label='creative image_hash',source='creative.image_hash'))
            candidates=sorted(candidates,key=lambda x:({'video':0,'image_hash':1,'image':2}.get(x['kind'],3)))
            if any(x['kind']=='video'for x in candidates):candidates=[x for x in candidates if x['kind']=='video']
        for asset in candidates:
            if bounded_source and asset["kind"] == "thumbnail":
                continue
            item = resolve_and_download_asset(asset, creative_id)
            item.update(
                {
                    "creative_id": creative_id,
                    "ad_id": ad.get("id", ""),
                    "ad_name": ad.get("name", ""),
                    "素材类型": item.get("kind", ""),
                    "asset_id": item.get("asset_id", ""),
                    "来源字段": item.get("source", ""),
                    "resolved_kind": item.get("resolved_kind", ""),
                    "已下载文件": item.get("downloaded_path", ""),
                    "resolved_url": item.get("resolved_url", ""),
                    "备注": item.get("note", ""),
                }
            )
            asset_rows.append(item)
            if source_only:
                if item.get("downloaded_path"):
                    item["downloaded_sha256"] = hashlib.sha256(Path(item["downloaded_path"]).read_bytes()).hexdigest()
                source_checkpoint(RAW_DIR / "assets.json", asset_rows)
            key = creative_id
            downloaded_by_key.setdefault(key, item)
            if bounded_source and item.get("downloaded_path") and item.get("resolved_kind") in ("image", "video_source"):
                break

    RAW_DIR.joinpath("assets.json").write_text(json.dumps(asset_rows, ensure_ascii=False, indent=2), encoding="utf-8")
    # The existing employee read runner only needs immutable raw/API assets.
    # Rendering is optional and must not block collection on a headless runtime.
    if os.environ.get("META_SOURCE_ONLY") == "1":
        print(json.dumps({"source_only": True, "raw_directory": str(RAW_DIR), "asset_count": len(asset_rows)}))
        return
    load_rendering_dependencies()


    return render_collected(account, insights, ads_data, asset_rows)


def render_collected(account, insights, ads_data, asset_rows):
    """Render existing verified raw data without another API collection."""
    load_rendering_dependencies()
    ads = {item["id"]: item for item in ads_data}
    downloaded_by_key = {}
    for item in asset_rows:
        downloaded_by_key.setdefault(item["creative_id"], item)
    grouped = defaultdict(lambda: {"ads": set(), "spend": 0.0, "impressions": 0.0, "link_clicks": 0.0, "lead_count": 0.0, "purchase_count": 0.0, "purchase_value": 0.0})
    for row in insights:
        ad = ads.get(row.get("ad_id")) or {}
        creative = ad.get("creative") or {}
        creative_id = creative.get("id", row.get("ad_id", "unknown"))
        g = grouped[creative_id]
        g["ads"].add(row.get("ad_id"))
        g["spend"] += num(row.get("spend"))
        g["impressions"] += num(row.get("impressions"))
        g["link_clicks"] += link_clicks(row)
        g["lead_count"] += lead_count(row)
        g["purchase_count"] += purchase_count(row)
        g["purchase_value"] += purchase_value(row)

    creative_summary = []
    for creative_id, g in grouped.items():
        asset = downloaded_by_key.get(creative_id, {})
        spend = g["spend"]
        imps = g["impressions"]
        clicks = g["link_clicks"]
        purchases = g["purchase_count"]
        value = g["purchase_value"]
        creative_summary.append(
            {
                "creative_key": creative_id,
                "asset_type": asset.get("resolved_kind") or asset.get("kind") or "",
                "ads_count": len(g["ads"]),
                "spend": round(spend, 2),
                "impressions": int(imps),
                "link_clicks": int(clicks),
                "ctr": clicks / imps if imps else 0,
                "cpc": spend / clicks if clicks else 0,
                "cpm": spend / imps * 1000 if imps else 0,
                "lead_count": g["lead_count"],
                "purchase_count": purchases,
                "purchase_value": round(value, 2),
                "cpa": spend / purchases if purchases else 0,
                "roas": value / spend if spend else 0,
                "preview_path": asset.get("downloaded_path", ""),
                "asset_ref": asset.get("downloaded_path") or asset.get("resolved_url") or asset.get("asset_id") or "",
            }
        )
    creative_summary.sort(key=lambda x: (x["purchase_value"], x["purchase_count"], x["spend"]), reverse=True)

    output = OUT_DIR / f"Meta素材分析_{ACCOUNT_ID}_{SINCE}_to_{UNTIL}.xlsx"
    write_workbook(account, insights, ads, asset_rows, creative_summary, output)
    print(json.dumps({
        "output": str(output),
        "account": account,
        "insight_rows": len(insights),
        "ads_rows": len(ads_data),
        "asset_rows": len(asset_rows),
        "downloaded_assets": sum(1 for row in asset_rows if row.get("downloaded_path")),
    }, ensure_ascii=False, indent=2))

    return output


def main():
    if os.environ.get("META_SOURCE_ONLY") != "1":
        load_rendering_dependencies()  # Preserve default failure-before-API behavior.
    account_id = os.environ.get("META_ACCOUNT_ID", ACCOUNT_ID).removeprefix("act_")
    if not account_id:
        raise RuntimeError("Set META_ACCOUNT_ID before running this script.")
    with account_locks([("meta", account_id)], job=f"meta-creative-analysis:{REPORT_SLUG}"):
        _main_locked()


if __name__ == "__main__":
    if os.environ.get('META_SOURCE_ONLY')=='1':
        try:main()
        except Exception as error:
            # Existing host subprocess protocol: codes only, no URL/body/token.
            chain=[];item=error;seen=set();status=None
            for _ in range(4):
                if item is None or id(item)in seen:break
                seen.add(id(item));name=type(item).__name__;chain.append(name if name in('RuntimeError','HTTPError','TimeoutError','PermissionError','ValueError','FileNotFoundError')else'OtherError')
                if isinstance(item,HTTPError)and item.code in(400,401,403,404,408,429,500,502,503,504):status=status or item.code
                item=item.__cause__ or item.__context__
            RAW_DIR.mkdir(parents=True,exist_ok=True)
            source_checkpoint(RAW_DIR/'source-error.json',dict(stage='media_collector',error_chain=chain,http_status=status,fingerprint=hashlib.sha256(str(error).encode()).hexdigest(),automatic_retry=False))
            raise SystemExit(1)
    else:main()
