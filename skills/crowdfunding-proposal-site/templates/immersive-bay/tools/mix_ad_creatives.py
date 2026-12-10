#!/usr/bin/env python3
"""
Merge, QA-verify, optimize, and 2D-interleave ad-flywheel-impact outputs
(images + AI/source videos) into a crowdfunding-proposal-site project's
assets/ad-creatives/ directory.

Strict QA gates:
- Images: qa_status passed, valid SHA-256, and generation evidence
  (production_method == 'image_generation', complete_ad == true, tool,
  output_sha256, prompt_path, record_path matching tool & hash, input_assets).
- Videos: explicit visual_review_status == passed AND audio_review_status == passed,
  has_audio != false, valid SHA-256 if provided, ffmpeg zero-error decode + real
  audio stream present, and for ai_video_generation: platform_model,
  anchor_image_path, prompt_path, raw_video_path, frame_template, qa_sheet_path.
- Missing manifests, blocked/empty branches, or QA failures all produce explicit
  gap entries with missing_count, reason, and suggestion.
- Deterministic 2D grid placement prevents adjacent horizontal & vertical
  collisions across Page 1 & Page 2 (zero holes, zero row spillover).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import shutil
import subprocess
from collections import Counter
from pathlib import Path
from typing import Any


PASSED_QA_STATES = {
    "passed",
    "visually_reviewed",
    "visually_reviewed_figma_image_node_verified",
    "approved",
}


def resolve_ffmpeg() -> str | None:
    ff = shutil.which("ffmpeg")
    if ff:
        return ff
    try:
        import imageio_ffmpeg  # type: ignore

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def resolve_safe_path(root: Path, rel_or_abs: str | None) -> Path | None:
    if not isinstance(rel_or_abs, str) or not rel_or_abs.strip():
        return None
    p = Path(rel_or_abs.strip())
    if p.is_absolute():
        resolved = p.resolve()
        return resolved if resolved.is_file() else None
    if ".." in p.parts:
        return None
    resolved = (root / p).resolve()
    root_res = root.resolve()
    if root_res not in resolved.parents and resolved != root_res:
        return None
    return resolved if resolved.is_file() else None


def probe_video_stream(src: Path, ffmpeg_bin: str | None) -> tuple[bool, bool, str]:
    """Verify full decode zero-error and presence of an audio stream."""
    if not ffmpeg_bin:
        return False, False, "ffmpeg not found"
    info = subprocess.run([ffmpeg_bin, "-hide_banner", "-i", str(src)], capture_output=True, text=True)
    has_video = "Video:" in info.stderr
    has_audio = "Audio:" in info.stderr
    if not has_video:
        return False, has_audio, "no video stream"
    if not has_audio:
        return False, False, "missing audio stream"
    dec = subprocess.run([ffmpeg_bin, "-v", "error", "-i", str(src), "-f", "null", "-"], capture_output=True, text=True)
    if dec.returncode != 0 or dec.stderr.strip():
        err = (dec.stderr.strip() or f"exit {dec.returncode}")[:180]
        return False, has_audio, f"decode error: {err}"
    return True, has_audio, "ok"


def infer_palette(item: dict[str, Any]) -> str:
    for key in ("palette", "color_scheme", "theme", "tone"):
        val = item.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip().lower()
    text = json.dumps(item, ensure_ascii=False).lower()
    if any(k in text for k in ("dark", "black", "obsidian", "night", "暗", "黑")):
        return "dark"
    if any(k in text for k in ("white", "light", "studio", "daylight", "白", "浅")):
        return "light"
    if any(k in text for k in ("lime", "green", "orange", "blue", "red", "vivid", "color", "色块")):
        return "vivid"
    return "neutral"


def infer_ratio(item: dict[str, Any], w: int | None, h: int | None) -> str:
    r = item.get("ratio") or item.get("aspect_ratio")
    if isinstance(r, str) and r.strip():
        norm = r.strip().replace("x", ":").replace("/", ":")
        if norm in {"1:1", "9:16", "4:5", "16:9"}:
            return norm
    if w and h:
        ar = w / max(1, h)
        if ar < 0.72:
            return "9:16"
        if ar < 0.9:
            return "4:5"
        if ar > 1.35:
            return "16:9"
    return "1:1"


def validate_image_item(
    raw: dict[str, Any], idx: int, base_dir: Path, strict_gate: bool
) -> tuple[dict[str, Any] | None, str | None]:
    ident = str(raw.get("creative_id") or raw.get("id") or f"IMG_{idx:02d}")
    qa = str(raw.get("qa_status") or raw.get("status") or "").strip().lower()
    if qa not in PASSED_QA_STATES:
        return None, f"{ident}: qa_status={qa or 'missing'}"

    rel = raw.get("asset_path") or raw.get("output_path") or raw.get("path")
    src = resolve_safe_path(base_dir, rel)
    if not src:
        return None, f"{ident}: missing/invalid asset_path ({rel})"

    digest = file_sha256(src)
    declared_hash = raw.get("sha256")
    if declared_hash and declared_hash != digest:
        return None, f"{ident}: sha256 mismatch"

    if strict_gate:
        if raw.get("production_method") != "image_generation":
            return None, f"{ident}: production_method!=image_generation"
        g = raw.get("generation") or {}
        if g.get("complete_ad") is not True:
            return None, f"{ident}: generation.complete_ad!=true"
        if not g.get("tool") or g.get("output_sha256") != digest:
            return None, f"{ident}: missing generation.tool or output_sha256 mismatch"
        prompt_p = resolve_safe_path(base_dir, g.get("prompt_path"))
        if not prompt_p or not prompt_p.read_text(encoding="utf-8", errors="ignore").strip():
            return None, f"{ident}: missing/empty generation.prompt_path"
        rec_p = resolve_safe_path(base_dir, g.get("record_path"))
        if not rec_p:
            return None, f"{ident}: missing generation.record_path"
        try:
            rec = json.loads(rec_p.read_text(encoding="utf-8"))
        except Exception:
            return None, f"{ident}: invalid JSON in generation.record_path"
        if rec.get("tool") != g.get("tool") or rec.get("output_sha256") != digest:
            return None, f"{ident}: generation record mismatch"
        inputs = g.get("input_assets")
        if not isinstance(inputs, list) or not inputs:
            return None, f"{ident}: missing generation.input_assets"
        for inp in inputs:
            if not resolve_safe_path(base_dir, inp):
                return None, f"{ident}: missing input_asset ({inp})"

    w = raw.get("width")
    h = raw.get("height")
    ratio = infer_ratio(raw, w, h)
    return (
        {
            "id": ident,
            "media_type": "image",
            "category": str(raw.get("category") or raw.get("track") or raw.get("line") or "image_ad"),
            "ratio": ratio,
            "palette": infer_palette(raw),
            "frame_template": str(raw.get("layout_id") or raw.get("reference_id") or "static"),
            "title": str(raw.get("headline") or raw.get("title") or raw.get("angle") or f"AD {idx:02d}"),
            "tag": str(raw.get("track") or raw.get("category") or "Static Ad"),
            "source_file": src,
            "width": w,
            "height": h,
        },
        None,
    )


def validate_video_item(
    raw: dict[str, Any], idx: int, base_dir: Path, ffmpeg_bin: str | None, strict_gate: bool
) -> tuple[dict[str, Any] | None, str | None]:
    ident = str(raw.get("creative_id") or raw.get("id") or f"VID_{idx:02d}")
    vqa = str(raw.get("visual_review_status") or raw.get("qa_status") or raw.get("status") or "").strip().lower()
    aqa = str(raw.get("audio_review_status") or "").strip().lower()
    if vqa not in PASSED_QA_STATES:
        return None, f"{ident}: visual_review_status={vqa or 'missing'}"
    if aqa not in PASSED_QA_STATES:
        return None, f"{ident}: audio_review_status={aqa or 'missing'}"

    if raw.get("has_audio") is False:
        return None, f"{ident}: has_audio=false"
    dec_status = str(raw.get("ffmpeg_decode_status") or "").strip().lower()
    if dec_status in {"failed", "error", "corrupt"}:
        return None, f"{ident}: ffmpeg_decode_status={dec_status}"

    rel = raw.get("asset_path") or raw.get("output_path") or raw.get("path")
    src = resolve_safe_path(base_dir, rel)
    if not src:
        return None, f"{ident}: missing/invalid asset_path ({rel})"

    digest = file_sha256(src)
    declared_hash = raw.get("sha256")
    if declared_hash and declared_hash != digest:
        return None, f"{ident}: sha256 mismatch"

    if strict_gate:
        ok_dec, ok_aud, msg = probe_video_stream(src, ffmpeg_bin)
        if not ok_dec or not ok_aud:
            return None, f"{ident}: {msg}"
        if raw.get("production_method") == "ai_video_generation":
            if not raw.get("platform_model") or not raw.get("frame_template"):
                return None, f"{ident}: missing platform_model or frame_template"
            for req_key in ("anchor_image_path", "prompt_path", "raw_video_path", "qa_sheet_path"):
                if not resolve_safe_path(base_dir, raw.get(req_key)):
                    return None, f"{ident}: missing {req_key} ({raw.get(req_key)})"

    w = raw.get("width")
    h = raw.get("height")
    ratio = infer_ratio(raw, w, h)
    return (
        {
            "id": ident,
            "media_type": "video",
            "category": str(raw.get("category") or raw.get("production_method") or "ai_video"),
            "ratio": ratio,
            "palette": infer_palette(raw),
            "frame_template": str(raw.get("frame_template") or "video_clean"),
            "title": str(raw.get("title") or raw.get("hook") or raw.get("category") or f"VIDEO {idx:02d}"),
            "tag": str(raw.get("category") or raw.get("production_method") or "Ad Video"),
            "source_file": src,
            "width": w,
            "height": h,
        },
        None,
    )


def optimize_image(src: Path, dst: Path, max_w: int = 960, quality: int = 84) -> tuple[int, int]:
    from PIL import Image

    with Image.open(src) as im:
        im = im.convert("RGB")
        w, h = im.size
        if w > max_w:
            nh = max(1, round(h * max_w / w))
            im = im.resize((max_w, nh), Image.Resampling.LANCZOS)
            w, h = im.size
        dst.parent.mkdir(parents=True, exist_ok=True)
        im.save(dst, format="WEBP", quality=quality, method=6)
        return w, h


def optimize_video(src: Path, dst_mp4: Path, dst_poster: Path, ffmpeg_bin: str | None, copy_only: bool) -> None:
    dst_mp4.parent.mkdir(parents=True, exist_ok=True)
    if copy_only or not ffmpeg_bin:
        shutil.copy2(src, dst_mp4)
    else:
        subprocess.run(
            [
                ffmpeg_bin,
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(src),
                "-vf",
                "scale='min(720,iw)':-2:flags=lanczos,fps=30",
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                "26",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-ar",
                "48000",
                str(dst_mp4),
            ],
            check=True,
        )
    if ffmpeg_bin:
        subprocess.run(
            [
                ffmpeg_bin,
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(dst_mp4),
                "-frames:v",
                "1",
                "-c:v",
                "libwebp",
                "-quality",
                "82",
                str(dst_poster),
            ],
            check=True,
        )


def pair_cost(a: dict[str, Any] | None, b: dict[str, Any], weight: float = 1.0) -> float:
    if a is None:
        return 0.0
    cost = 0.0
    if a["media_type"] == b["media_type"]:
        cost += (18.0 if b["media_type"] == "video" else 1.2) * weight
    if a["category"] == b["category"]:
        cost += 12.0 * weight
    if a["palette"] == b["palette"]:
        cost += 10.0 * weight
    if (
        a["frame_template"] == b["frame_template"]
        and b["frame_template"] not in {"static", "video_clean", "null"}
    ):
        cost += 10.0 * weight
    return cost


def choose_grid_dims(items: list[dict[str, Any]]) -> tuple[int, int]:
    """Compute (cols, rows) so 9:16 cards (row_span=2) always fit cleanly in row pairs."""
    units = sum(2 if it["ratio"] == "9:16" else 1 for it in items)
    has_tall = any(it["ratio"] == "9:16" for it in items)
    if units <= 8:
        rows = 2 if has_tall else 1
        cols = max(2, math.ceil(units / rows))
        return cols, rows
    rows = 4
    if units <= 16:
        cols = 4
    elif units <= 24:
        cols = 6
    elif units <= 32:
        cols = 8
    else:
        cols = math.ceil(units / 4)
    return cols, rows


def solve_page_2d(page_items: list[dict[str, Any]], page_num: int) -> list[dict[str, Any]]:
    """
    Place items onto an explicit (rows x cols) 2D grid, minimizing left/right/top/bottom
    visual collisions and guaranteeing zero holes / zero row spillover.
    """
    if not page_items:
        return []
    cols, rows = choose_grid_dims(page_items)
    # Ensure enough slots if tall items exceed paired slots (row 0 or 2)
    tall_items = [x for x in page_items if x["ratio"] == "9:16"]
    short_items = [x for x in page_items if x["ratio"] != "9:16"]
    paired_row_starts = [r for r in range(0, rows, 2) if r + 1 < rows]
    max_tall_capacity = len(paired_row_starts) * cols
    while len(tall_items) > max_tall_capacity:
        cols += 1
        max_tall_capacity = len(paired_row_starts) * cols

    grid: list[list[dict[str, Any] | None]] = [[None for _ in range(cols)] for _ in range(rows)]
    pool = sorted(
        page_items,
        key=lambda x: (x["media_type"] != "video", x["palette"], x["category"], x["id"]),
    )
    placed: list[dict[str, Any]] = []

    # Target spacing for tall 9:16 cards across paired rows (0, 2)
    tall_remaining = len(tall_items)
    total_paired_slots = max(1, len(paired_row_starts) * cols)
    tall_stride = max(1, total_paired_slots // max(1, tall_remaining)) if tall_remaining else 999
    paired_slots_seen = 0

    for r in range(rows):
        for c in range(cols):
            if grid[r][c] is not None or not pool:
                continue
            can_tall = r in paired_row_starts and r + 1 < rows and grid[r + 1][c] is None
            rem_short = sum(1 for x in pool if x["ratio"] != "9:16")
            rem_tall = sum(1 for x in pool if x["ratio"] == "9:16")
            # Remaining paired start slots after this cell
            rem_paired_slots = sum(
                1
                for rr in paired_row_starts
                for cc in range(cols)
                if (rr > r or (rr == r and cc > c)) and grid[rr][cc] is None and grid[rr + 1][cc] is None
            )

            eligible = [x for x in pool if can_tall or x["ratio"] != "9:16"]
            if not eligible:
                continue

            rem_pal = Counter(x["palette"] for x in pool)
            rem_cat = Counter(x["category"] for x in pool)
            must_place_tall = can_tall and rem_tall > rem_paired_slots
            want_tall_here = can_tall and rem_tall > 0 and (paired_slots_seen % tall_stride == 0)

            best_item = eligible[0]
            best_score = float("inf")
            for idx, cand in enumerate(eligible):
                is_tall = cand["ratio"] == "9:16"
                if must_place_tall and not is_tall:
                    continue
                if not is_tall and rem_short == 0:
                    continue
                sc = 0.0
                # Direct 2D neighbors: Left, Top, plus Left-Lower if tall, and Right-Top diagonal
                sc += pair_cost(grid[r][c - 1] if c > 0 else None, cand, 1.0)
                sc += pair_cost(grid[r - 1][c] if r > 0 else None, cand, 1.0)
                if is_tall and c > 0:
                    sc += pair_cost(grid[r + 1][c - 1], cand, 0.9)
                if r > 0 and c > 0:
                    sc += pair_cost(grid[r - 1][c - 1], cand, 0.35)
                if r > 0 and c + 1 < cols:
                    sc += pair_cost(grid[r - 1][c + 1], cand, 0.25)

                # Balance tall cards across the grid rather than bunching or leaving zero gaps
                if want_tall_here and is_tall:
                    sc -= 4.0
                elif not want_tall_here and is_tall and not must_place_tall:
                    sc += 2.5

                # Scarcity balancing to avoid tail pileups
                sc -= 0.25 * rem_pal[cand["palette"]] + 0.20 * rem_cat[cand["category"]]
                sc += idx * 1e-4

                if sc < best_score:
                    best_score = sc
                    best_item = cand

            pool.remove(best_item)
            span = 2 if best_item["ratio"] == "9:16" and can_tall else 1
            grid[r][c] = best_item
            if span == 2:
                grid[r + 1][c] = best_item
            item_copy = dict(best_item)
            item_copy["page"] = page_num
            item_copy["grid_cols"] = cols
            item_copy["grid_rows"] = rows
            item_copy["grid_col"] = c + 1
            item_copy["grid_row"] = r + 1
            item_copy["col_span"] = 1
            item_copy["row_span"] = span
            placed.append(item_copy)

            if r in paired_row_starts:
                paired_slots_seen += 1

    # Expand trailing 1x1 card(s) on rows with trailing empty cells so the 2D grid has 0 holes
    for r in range(rows):
        empty_cols = [c for c in range(cols) if grid[r][c] is None]
        if not empty_cols:
            continue
        # Find the last 1x1 placed item on row r adjacent to the empty slot(s)
        for item_copy in reversed(placed):
            if item_copy["grid_row"] == r + 1 and item_copy["row_span"] == 1:
                c_end = item_copy["grid_col"] - 1 + item_copy["col_span"]
                if c_end < cols and grid[r][c_end] is None:
                    extra = 0
                    while c_end + extra < cols and grid[r][c_end + extra] is None:
                        grid[r][c_end + extra] = item_copy
                        extra += 1
                    item_copy["col_span"] += extra
                    if len([c for c in range(cols) if grid[r][c] is None]) == 0:
                        break

    return placed


def split_pages_balanced(items: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Split items evenly across Page 1 and Page 2 by cell units (1:1=1, 9:16=2)."""
    total_units = sum(2 if it["ratio"] == "9:16" else 1 for it in items)
    if total_units <= 16:
        return items, []
    tall = [x for x in items if x["ratio"] == "9:16"]
    short = [x for x in items if x["ratio"] != "9:16"]

    # Distribute tall cards evenly across Page 1 and Page 2
    p1_tall = tall[: math.ceil(len(tall) / 2)]
    p2_tall = tall[math.ceil(len(tall) / 2) :]
    p1_units_target = math.ceil(total_units / 2)
    p1_short_need = max(0, p1_units_target - 2 * len(p1_tall))
    p1_short = short[:p1_short_need]
    p2_short = short[p1_short_need:]
    return p1_tall + p1_short, p2_tall + p2_short


def discover_manifests(
    flywheel_root: Path | None, images_manifest: Path | None, video_plan: Path | None
) -> tuple[Path | None, Path | None]:
    if flywheel_root:
        if not images_manifest:
            for cand in (
                flywheel_root / "delivery" / "manifest.json",
                flywheel_root / "images" / "manifest.json",
                flywheel_root / "manifest.json",
            ):
                if cand.is_file():
                    images_manifest = cand
                    break
        if not video_plan:
            for cand in (
                flywheel_root / "video" / "media-plan.json",
                flywheel_root / "media-plan.json",
            ):
                if cand.is_file():
                    video_plan = cand
                    break
    return images_manifest, video_plan


def main() -> None:
    p = argparse.ArgumentParser(description="QA-gate, package & 2D-interleave flywheel outputs into immersive-bay.")
    p.add_argument("--images-manifest", type=Path, help="Path to flywheel delivery/manifest.json or images/manifest.json")
    p.add_argument("--video-plan", type=Path, help="Path to flywheel video/media-plan.json")
    p.add_argument("--flywheel-root", type=Path, help="Base directory for relative paths & auto-discovery")
    p.add_argument("--out-dir", type=Path, default=Path("assets/ad-creatives"), help="Destination asset folder")
    p.add_argument("--expected-images", type=int, default=48, help="Expected image masters (default 48)")
    p.add_argument("--expected-videos", type=int, default=4, help="Minimum expected videos (default 4)")
    p.add_argument("--copy-only", action="store_true", help="Copy files directly without transcoding")
    p.add_argument("--skip-generation-gate", action="store_true", help="Allow legacy/demo items lacking generation logs")
    args = p.parse_args()

    strict_gate = not args.skip_generation_gate
    ff = resolve_ffmpeg()
    images_manifest, video_plan = discover_manifests(args.flywheel_root, args.images_manifest, args.video_plan)

    items: list[dict[str, Any]] = []
    gaps: list[dict[str, Any]] = []

    # 1. Images branch
    if images_manifest and images_manifest.is_file():
        img_data = json.loads(images_manifest.read_text(encoding="utf-8"))
        rows = img_data.get("items", img_data) if isinstance(img_data, dict) else img_data
        exp_img = int(img_data.get("expected_count", args.expected_images)) if isinstance(img_data, dict) else args.expected_images
        base = args.flywheel_root or (images_manifest.parent.parent if images_manifest.parent.name in {"delivery", "images"} else images_manifest.parent)
        passed_img = 0
        rejected_img: list[str] = []
        for idx, r in enumerate(rows, 1):
            norm, err = validate_image_item(r, idx, base, strict_gate)
            if norm:
                items.append(norm)
                passed_img += 1
            elif err:
                rejected_img.append(err)

        if isinstance(img_data, dict) and img_data.get("gaps"):
            gaps.extend(img_data["gaps"])
        img_status = str(img_data.get("status", "")).lower() if isinstance(img_data, dict) else ""
        img_reason = img_data.get("reason") if isinstance(img_data, dict) else None
        img_sug = img_data.get("suggestion") if isinstance(img_data, dict) else None
        missing_img = max(len(rejected_img), exp_img - passed_img)
        if missing_img > 0 or img_status in {"blocked", "partial", "pending"} or img_reason:
            gaps.append({
                "branch": "image_generation",
                "missing_count": max(missing_img, 1 if img_status in {"blocked", "pending"} else 0),
                "reason": img_reason or (f"{len(rejected_img)} 张未通过 QA 门禁，另有 {max(0, exp_img - len(rows))} 张待生成" if rejected_img else f"距目标 {exp_img} 张尚缺 {missing_img} 张"),
                "suggestion": img_sug or "补齐剩余生图并执行 check_delivery.py 与像素审片后，重新运行 mix_ad_creatives.py 更新入站。",
                "rejected_details": rejected_img[:8],
            })
    else:
        gaps.append({
            "branch": "image_generation",
            "missing_count": args.expected_images,
            "reason": "未找到飞轮图片清单（delivery/manifest.json 或 images/manifest.json），静态广告分支尚未交接成品",
            "suggestion": "在并行飞轮分支生成静态广告并输出 delivery/manifest.json 后，重跑 mix_ad_creatives.py 入站。",
        })

    # 2. Video branch
    if video_plan and video_plan.is_file():
        vdata = json.loads(video_plan.read_text(encoding="utf-8"))
        vbranch = vdata.get("video_branch", {}) if isinstance(vdata, dict) else {}
        rows = vbranch.get("items", []) if isinstance(vbranch, dict) else []
        exp_vid = int(vbranch.get("expected_count", args.expected_videos)) if isinstance(vbranch, dict) else args.expected_videos
        base = args.flywheel_root or (video_plan.parent.parent if video_plan.parent.name == "video" else video_plan.parent)
        passed_vid = 0
        rejected_vid: list[str] = []
        for idx, r in enumerate(rows, 1):
            norm, err = validate_video_item(r, idx, base, ff, strict_gate)
            if norm:
                items.append(norm)
                passed_vid += 1
            elif err:
                rejected_vid.append(err)

        vstatus = str(vbranch.get("status", "")).lower() if isinstance(vbranch, dict) else ""
        vreason = vbranch.get("reason") if isinstance(vbranch, dict) else None
        vsug = vbranch.get("suggestion") if isinstance(vbranch, dict) else None
        missing_vid = max(len(rejected_vid), exp_vid - passed_vid)
        if missing_vid > 0 or vstatus in {"blocked", "blocked_video", "partial", "pending", "pending_inventory"} or vreason:
            gaps.append({
                "branch": "video_branch",
                "missing_count": max(missing_vid, 1 if vstatus in {"blocked", "blocked_video", "pending_inventory"} else 0),
                "reason": vreason or (f"{len(rejected_vid)} 条未通过音画/解码 QA 门禁，尚缺 {max(0, exp_vid - passed_vid)} 条" if rejected_vid else f"距目标 {exp_vid} 条视频尚缺 {missing_vid} 条"),
                "suggestion": vsug or "待浏览器 Google Flow 或剪辑工具恢复额度并补齐 ffmpeg + 九宫格 QA 后，重跑 mix_ad_creatives.py 入站。",
                "rejected_details": rejected_vid[:8],
            })
    else:
        gaps.append({
            "branch": "video_branch",
            "missing_count": args.expected_videos,
            "reason": "未找到飞轮视频清单（video/media-plan.json），AI 投广视频分支尚未交付",
            "suggestion": "在并行飞轮分支生成 4 类 AI 投广视频并完成 ffmpeg 解码与九宫格 QA 后，重跑 mix_ad_creatives.py 入站。",
        })

    if not items:
        raise SystemExit(
            "No QA-passed images or videos found. Gaps: " + json.dumps(gaps, ensure_ascii=False)
        )

    p1_raw, p2_raw = split_pages_balanced(items)
    p1_placed = solve_page_2d(p1_raw, page_num=1)
    p2_placed = solve_page_2d(p2_raw, page_num=2)
    ordered = p1_placed + p2_placed

    out_dir = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    exported: list[dict[str, Any]] = []
    for seq, it in enumerate(ordered, 1):
        src: Path = it["source_file"]
        safe_id = "".join(c if c.isalnum() or c in "-_" else "_" for c in it["id"])
        base_entry = {
            "seq": seq,
            "id": it["id"],
            "media_type": it["media_type"],
            "category": it["category"],
            "ratio": it["ratio"],
            "palette": it["palette"],
            "frame_template": it["frame_template"],
            "title": it["title"],
            "tag": it["tag"],
            "page": it["page"],
            "grid_cols": it["grid_cols"],
            "grid_rows": it["grid_rows"],
            "grid_col": it["grid_col"],
            "grid_row": it["grid_row"],
            "col_span": it.get("col_span", 1),
            "row_span": it["row_span"],
        }
        if it["media_type"] == "image":
            dst = out_dir / f"{seq:02d}_{safe_id}.webp"
            if args.copy_only:
                dst = out_dir / f"{seq:02d}_{safe_id}{src.suffix.lower()}"
                shutil.copy2(src, dst)
                w, h = it["width"], it["height"]
            else:
                w, h = optimize_image(src, dst)
            base_entry.update({
                "src": f"{out_dir.as_posix().rstrip('/')}/{dst.name}",
                "width": w,
                "height": h,
                "sha256": file_sha256(dst),
            })
        else:
            dst_mp4 = out_dir / f"{seq:02d}_{safe_id}.mp4"
            dst_poster = out_dir / f"{seq:02d}_{safe_id}_poster.webp"
            optimize_video(src, dst_mp4, dst_poster, ff, args.copy_only)
            base_entry.update({
                "src": f"{out_dir.as_posix().rstrip('/')}/{dst_mp4.name}",
                "poster": f"{out_dir.as_posix().rstrip('/')}/{dst_poster.name}" if dst_poster.is_file() else None,
                "width": it["width"],
                "height": it["height"],
                "sha256": file_sha256(dst_mp4),
            })
        exported.append(base_entry)

    payload = {
        "counts": {
            "total": len(exported),
            "images": sum(1 for x in exported if x["media_type"] == "image"),
            "videos": sum(1 for x in exported if x["media_type"] == "video"),
            "page_1": len(p1_placed),
            "page_2": len(p2_placed),
        },
        "gaps": gaps,
        "items": exported,
    }
    manifest_out = out_dir / "creatives.json"
    manifest_out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"manifest": manifest_out.as_posix(), **payload["counts"], "gaps": len(gaps)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
