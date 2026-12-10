#!/usr/bin/env python3
"""
Merge, optimize, and interleave ad-flywheel-impact outputs (images + AI/source videos)
into a crowdfunding-proposal-site project's assets/ad-creatives/ directory.

Features:
- Copies real compressed assets (never symlinks) so GitHub + Vercel builds never break.
- Compresses images to lightweight WebP and videos to 720p faststart MP4 + poster WebP.
- Applies multi-dimensional anti-adjacency interleaving so neighboring tiles never look alike.
- Splits full batch cleanly across 2 viewport pages (Page 1 & Page 2) with balanced 1:1 / 9:16 cells.
- Preserves partial-delivery gap records (reason + next-step suggestion) when a flywheel branch hits limits.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import shutil
import subprocess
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


def normalize_image_item(raw: dict[str, Any], idx: int, base_dir: Path) -> dict[str, Any] | None:
    qa = raw.get("qa_status") or raw.get("status") or "pending"
    if str(qa).lower() not in PASSED_QA_STATES:
        return None
    rel = raw.get("asset_path") or raw.get("output_path") or raw.get("path")
    if not rel:
        return None
    src = (base_dir / rel).resolve() if not Path(rel).is_absolute() else Path(rel).resolve()
    if not src.is_file():
        return None
    w = raw.get("width")
    h = raw.get("height")
    ratio = infer_ratio(raw, w, h)
    return {
        "id": raw.get("creative_id") or raw.get("id") or f"IMG_{idx:02d}",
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
    }


def normalize_video_item(raw: dict[str, Any], idx: int, base_dir: Path) -> dict[str, Any] | None:
    vqa = str(raw.get("visual_review_status") or raw.get("qa_status") or raw.get("status") or "pending").lower()
    aqa = str(raw.get("audio_review_status") or "passed").lower()
    if vqa not in PASSED_QA_STATES or aqa not in PASSED_QA_STATES:
        return None
    rel = raw.get("asset_path") or raw.get("output_path") or raw.get("path")
    if not rel:
        return None
    src = (base_dir / rel).resolve() if not Path(rel).is_absolute() else Path(rel).resolve()
    if not src.is_file():
        return None
    w = raw.get("width")
    h = raw.get("height")
    ratio = infer_ratio(raw, w, h)
    return {
        "id": raw.get("creative_id") or raw.get("id") or f"VID_{idx:02d}",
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
    }


def optimize_image(src: Path, dst: Path, max_w: int = 960, quality: int = 84) -> tuple[int, int]:
    from PIL import Image  # lazy import so pure JSON/dry-run works without PIL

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
        cmd = [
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
        ]
        subprocess.run(cmd, check=True)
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


def transition_cost(prev_items: list[dict[str, Any]], cand: dict[str, Any]) -> float:
    """Lower cost = visually more distinct from immediate neighbors."""
    if not prev_items:
        return 0.0
    cost = 0.0
    last = prev_items[-1]
    if cand["media_type"] == last["media_type"]:
        cost += 6.0 if cand["media_type"] == "video" else 1.5
    if cand["category"] == last["category"]:
        cost += 5.0
    if cand["palette"] == last["palette"]:
        cost += 4.0
    if cand["frame_template"] == last["frame_template"] and cand["frame_template"] not in {"static", "video_clean"}:
        cost += 4.5
    if cand["ratio"] == last["ratio"] and cand["ratio"] == "9:16":
        cost += 3.5
    if len(prev_items) >= 2:
        prev2 = prev_items[-2]
        if cand["category"] == prev2["category"]:
            cost += 1.5
        if cand["palette"] == prev2["palette"]:
            cost += 1.0
        if cand["media_type"] == "video" and prev2["media_type"] == "video":
            cost += 2.0
    return cost


def interleave_items(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Deterministic greedy anti-adjacency interleaving across images and videos."""
    if len(items) <= 2:
        return list(items)
    from collections import Counter

    pool = sorted(items, key=lambda x: (x["media_type"] != "video", x["palette"], x["category"], x["id"]))
    ordered: list[dict[str, Any]] = []
    first_idx = 0
    for i, it in enumerate(pool):
        if it["media_type"] == "image":
            first_idx = i
            break
    ordered.append(pool.pop(first_idx))

    while pool:
        rem_pal = Counter(x["palette"] for x in pool)
        rem_cat = Counter(x["category"] for x in pool)
        best_idx = 0
        best_score = (float("inf"), 0)
        video_ratio_target = sum(1 for x in ordered if x["media_type"] == "video") / max(1, len(ordered))
        for i, cand in enumerate(pool):
            want_video_bonus = -0.8 if (cand["media_type"] == "video" and video_ratio_target < 0.16) else 0.0
            # Slightly prefer items from larger remaining buckets so tail never piles up one palette/category
            balance_bonus = -0.22 * rem_pal[cand["palette"]] - 0.18 * rem_cat[cand["category"]]
            score = (transition_cost(ordered, cand) + want_video_bonus + balance_bonus, i)
            if score < best_score:
                best_score = score
                best_idx = i
        ordered.append(pool.pop(best_idx))
    return ordered


def assign_pages(items: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Balance total cell units (1:1=1 unit, 9:16=2 units) evenly across Page 1 and Page 2."""
    total_units = sum(2 if it["ratio"] == "9:16" else 1 for it in items)
    target = total_units / 2.0
    p1: list[dict[str, Any]] = []
    p2: list[dict[str, Any]] = []
    u1 = 0
    for it in items:
        u = 2 if it["ratio"] == "9:16" else 1
        if u1 + u <= math.ceil(target) and len(p2) == 0:
            p1.append(it)
            u1 += u
        else:
            p2.append(it)

    # Prevent row-span-2 items from sitting in the very last slot of a page without creating adjacency conflicts
    for page_list in (p1, p2):
        if len(page_list) >= 6 and page_list[-1]["ratio"] == "9:16":
            tail = len(page_list) - 1
            best_j = None
            best_c = float("inf")
            for j in range(1, len(page_list) - 2):
                if page_list[j]["ratio"] == "9:16":
                    continue
                c = (
                    transition_cost([page_list[j - 1]], page_list[tail])
                    + transition_cost([page_list[tail]], page_list[j + 1])
                    + transition_cost([page_list[tail - 1]], page_list[j])
                )
                if c < best_c:
                    best_c = c
                    best_j = j
            if best_j is not None:
                page_list[tail], page_list[best_j] = page_list[best_j], page_list[tail]
    return p1, p2


def main() -> None:
    p = argparse.ArgumentParser(description="Package & interleave ad-flywheel-impact outputs into immersive-bay.")
    p.add_argument("--images-manifest", type=Path, help="Path to flywheel images/manifest.json")
    p.add_argument("--video-plan", type=Path, help="Path to flywheel video/media-plan.json")
    p.add_argument("--flywheel-root", type=Path, help="Base directory for relative paths in manifests")
    p.add_argument("--out-dir", type=Path, default=Path("assets/ad-creatives"), help="Destination asset folder")
    p.add_argument("--copy-only", action="store_true", help="Copy files directly without transcoding")
    args = p.parse_args()

    items: list[dict[str, Any]] = []
    gaps: list[dict[str, Any]] = []

    if args.images_manifest and args.images_manifest.is_file():
        img_data = json.loads(args.images_manifest.read_text(encoding="utf-8"))
        rows = img_data.get("items", img_data) if isinstance(img_data, dict) else img_data
        base = args.flywheel_root or args.images_manifest.parent.parent
        skipped = 0
        for idx, r in enumerate(rows, 1):
            norm = normalize_image_item(r, idx, base)
            if norm:
                items.append(norm)
            else:
                skipped += 1
        if isinstance(img_data, dict) and img_data.get("gaps"):
            gaps.extend(img_data["gaps"])
        if skipped:
            gaps.append({
                "branch": "image_generation",
                "missing_count": skipped,
                "reason": "未通过 QA 或文件缺失的静态图片已自动跳过，未放入提案站",
                "suggestion": "补齐剩余母版并复检后，重新运行 mix_ad_creatives.py 增量覆盖即可。",
            })

    if args.video_plan and args.video_plan.is_file():
        vdata = json.loads(args.video_plan.read_text(encoding="utf-8"))
        vbranch = vdata.get("video_branch", {}) if isinstance(vdata, dict) else {}
        rows = vbranch.get("items", []) if isinstance(vbranch, dict) else []
        base = args.flywheel_root or args.video_plan.parent.parent
        skipped = 0
        for idx, r in enumerate(rows, 1):
            norm = normalize_video_item(r, idx, base)
            if norm:
                items.append(norm)
            else:
                skipped += 1
        if isinstance(vbranch, dict) and vbranch.get("reason") and vbranch.get("status") not in {"completed", "passed"}:
            gaps.append({
                "branch": "video_branch",
                "missing_count": skipped,
                "reason": str(vbranch["reason"]),
                "suggestion": "待浏览器/剪辑工具额度恢复后补跑缺口视频，复检通过后重跑 mix_ad_creatives.py。",
            })
        elif skipped:
            gaps.append({
                "branch": "video_branch",
                "missing_count": skipped,
                "reason": "部分视频未完成视觉/音频 QA，已跳过入站",
                "suggestion": "完成 ffmpeg 解码与九宫格抽帧 QA 后再重新混排入站。",
            })

    if not items:
        raise SystemExit("No QA-passed images or videos found in provided manifests.")

    ordered = interleave_items(items)
    ff = resolve_ffmpeg()
    out_dir = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    exported: list[dict[str, Any]] = []
    for seq, it in enumerate(ordered, 1):
        src: Path = it["source_file"]
        safe_id = "".join(c if c.isalnum() or c in "-_" else "_" for c in it["id"])
        if it["media_type"] == "image":
            dst = out_dir / f"{seq:02d}_{safe_id}.webp"
            if args.copy_only:
                dst = out_dir / f"{seq:02d}_{safe_id}{src.suffix.lower()}"
                shutil.copy2(src, dst)
                w, h = it["width"], it["height"]
            else:
                w, h = optimize_image(src, dst)
            exported.append({
                "seq": seq,
                "id": it["id"],
                "media_type": "image",
                "category": it["category"],
                "ratio": it["ratio"],
                "palette": it["palette"],
                "frame_template": it["frame_template"],
                "title": it["title"],
                "tag": it["tag"],
                "src": f"{out_dir.as_posix().rstrip('/')}/{dst.name}",
                "width": w,
                "height": h,
                "sha256": file_sha256(dst),
            })
        else:
            dst_mp4 = out_dir / f"{seq:02d}_{safe_id}.mp4"
            dst_poster = out_dir / f"{seq:02d}_{safe_id}_poster.webp"
            optimize_video(src, dst_mp4, dst_poster, ff, args.copy_only)
            exported.append({
                "seq": seq,
                "id": it["id"],
                "media_type": "video",
                "category": it["category"],
                "ratio": it["ratio"],
                "palette": it["palette"],
                "frame_template": it["frame_template"],
                "title": it["title"],
                "tag": it["tag"],
                "src": f"{out_dir.as_posix().rstrip('/')}/{dst_mp4.name}",
                "poster": f"{out_dir.as_posix().rstrip('/')}/{dst_poster.name}" if dst_poster.is_file() else None,
                "width": it["width"],
                "height": it["height"],
                "sha256": file_sha256(dst_mp4),
            })

    p1, p2 = assign_pages(exported)
    for item in p1:
        item["page"] = 1
    for item in p2:
        item["page"] = 2
    exported = p1 + p2
    for new_seq, item in enumerate(exported, 1):
        item["seq"] = new_seq

    payload = {
        "counts": {
            "total": len(exported),
            "images": sum(1 for x in exported if x["media_type"] == "image"),
            "videos": sum(1 for x in exported if x["media_type"] == "video"),
            "page_1": len(p1),
            "page_2": len(p2),
        },
        "gaps": gaps,
        "items": exported,
    }
    manifest_out = out_dir / "creatives.json"
    manifest_out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"manifest": manifest_out.as_posix(), **payload["counts"], "gaps": len(gaps)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
