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
  has_audio != false, mandatory sha256 matching file, mandatory positive width/height
  (or dimensions), fps, duration_seconds (cross-checked with ffmpeg), ffmpeg zero-error
  decode + real audio stream present, and for ai_video_generation: platform_model,
  anchor_image_path, prompt_path, raw_video_path, frame_template, qa_sheet_path.
  Source edits (source_video_edit) are counted separately and never offset AI quota.
- Empty/blocked/404 deliverables still emit creatives.json with accurate gaps so the
  frontend clears any template demo cards and surfaces Page 1 gap notices.
- Missing manifests, blocked/empty branches, or QA failures all produce explicit
  gap entries with missing_count, reason, and suggestion.
- Deterministic 2D grid placement prevents adjacent horizontal & vertical
  collisions across Page 1 & Page 2 (zero holes, zero row spillover).
"""

from __future__ import annotations

import argparse
import hashlib
import importlib
import importlib.util
import json
import math
import os
import re
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path
from typing import Any


PASSED_QA_STATES = {
    "passed",
    "visually_reviewed",
    "visually_reviewed_figma_image_node_verified",
    "approved",
}


def _pip_install_pkg(pip_name: str) -> bool:
    in_venv = hasattr(sys, "real_prefix") or (hasattr(sys, "base_prefix") and sys.base_prefix != sys.prefix)
    cmd = (
        [sys.executable, "-m", "pip", "install", "--quiet", pip_name]
        if in_venv
        else [sys.executable, "-m", "pip", "install", "--quiet", "--user", pip_name]
    )
    if subprocess.run(cmd, capture_output=True, text=True).returncode == 0:
        importlib.invalidate_caches()
        return True
    return False


def ensure_pillow(auto_install: bool = True) -> None:
    if importlib.util.find_spec("PIL") is not None:
        return
    if auto_install and _pip_install_pkg("Pillow") and importlib.util.find_spec("PIL") is not None:
        return
    raise RuntimeError("Pillow (PIL) is required for image optimization; run `pip install Pillow`.")


def _ffmpeg_works(exe: str | None) -> bool:
    if not exe:
        return False
    try:
        res = subprocess.run([exe, "-version"], capture_output=True, text=True, timeout=10)
        return res.returncode == 0
    except Exception:
        return False


def resolve_ffmpeg(auto_install: bool = True) -> str | None:
    ff = shutil.which("ffmpeg")
    if _ffmpeg_works(ff):
        return ff
    if importlib.util.find_spec("imageio_ffmpeg") is None and auto_install:
        _pip_install_pkg("imageio-ffmpeg")
    try:
        import imageio_ffmpeg  # type: ignore

        exe = imageio_ffmpeg.get_ffmpeg_exe()
        return exe if _ffmpeg_works(exe) else None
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


def probe_video_stream(src: Path, ffmpeg_bin: str | None) -> tuple[bool, bool, str, dict[str, Any]]:
    """Verify full decode zero-error, audio stream presence, and parse stream metadata."""
    meta: dict[str, Any] = {}
    if not ffmpeg_bin:
        return False, False, "ffmpeg not found", meta
    info = subprocess.run([ffmpeg_bin, "-hide_banner", "-i", str(src)], capture_output=True, text=True)
    stderr = info.stderr or ""
    has_video = "Video:" in stderr
    has_audio = "Audio:" in stderr
    dur_m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", stderr)
    if dur_m:
        meta["duration_seconds"] = (
            int(dur_m.group(1)) * 3600 + int(dur_m.group(2)) * 60 + float(dur_m.group(3))
        )
    vid_line = ""
    for line in stderr.splitlines():
        if "Video:" in line:
            vid_line = line
            break
    if vid_line:
        dim_m = re.search(r"\b(\d{2,5})x(\d{2,5})\b", vid_line)
        if dim_m:
            meta["width"] = int(dim_m.group(1))
            meta["height"] = int(dim_m.group(2))
        fps_m = re.search(r"\b(\d+(?:\.\d+)?)\s+fps\b", vid_line)
        if fps_m:
            meta["fps"] = float(fps_m.group(1))
    if not has_video:
        return False, has_audio, "no video stream", meta
    if not has_audio:
        return False, False, "missing audio stream", meta
    dec = subprocess.run([ffmpeg_bin, "-v", "error", "-i", str(src), "-f", "null", "-"], capture_output=True, text=True)
    if dec.returncode != 0 or dec.stderr.strip():
        err = (dec.stderr.strip() or f"exit {dec.returncode}")[:180]
        return False, has_audio, f"decode error: {err}", meta
    return True, has_audio, "ok", meta


def parse_positive_int(val: Any) -> int | None:
    try:
        v = int(val)
        return v if v > 0 else None
    except (TypeError, ValueError):
        return None


def parse_positive_float(val: Any) -> float | None:
    try:
        v = float(val)
        return v if math.isfinite(v) and v > 0 else None
    except (TypeError, ValueError):
        return None


def parse_dimensions(raw: dict[str, Any]) -> tuple[int | None, int | None]:
    w = parse_positive_int(raw.get("width"))
    h = parse_positive_int(raw.get("height"))
    if w and h:
        return w, h
    for key in ("dimensions", "size", "resolution"):
        val = raw.get(key)
        if isinstance(val, str):
            m = re.match(r"^\s*(\d{2,5})\s*[xX×:/]\s*(\d{2,5})\s*$", val)
            if m:
                pw, ph = int(m.group(1)), int(m.group(2))
                if pw > 0 and ph > 0:
                    return pw, ph
    return None, None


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
            "master_id": str(raw.get("master_id") or "").strip() or None,
            "source_sha256": digest,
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
    declared_hash = raw.get("sha256") or raw.get("output_sha256")
    if strict_gate:
        if not isinstance(declared_hash, str) or not declared_hash.strip():
            return None, f"{ident}: missing sha256"
        if declared_hash.strip().lower() != digest.lower():
            return None, f"{ident}: sha256 mismatch"
    elif declared_hash and str(declared_hash).strip().lower() != digest.lower():
        return None, f"{ident}: sha256 mismatch"

    w, h = parse_dimensions(raw)
    fps_val = parse_positive_float(raw.get("fps"))
    dur_val = parse_positive_float(raw.get("duration_seconds") if raw.get("duration_seconds") is not None else raw.get("duration"))
    prod_method = str(raw.get("production_method") or "").strip().lower()

    if strict_gate:
        if not w or not h:
            return None, f"{ident}: missing/invalid dimensions (width/height)"
        if not fps_val:
            return None, f"{ident}: missing/invalid fps"
        if not dur_val:
            return None, f"{ident}: missing/invalid duration_seconds"
        if prod_method not in {"ai_video_generation", "source_video_edit"}:
            return None, f"{ident}: invalid/missing production_method ({prod_method or 'missing'})"
        ok_dec, ok_aud, msg, probe_meta = probe_video_stream(src, ffmpeg_bin)
        if not ok_dec or not ok_aud:
            return None, f"{ident}: {msg}"
        if probe_meta.get("width") and probe_meta.get("height"):
            if probe_meta["width"] != w or probe_meta["height"] != h:
                return None, f"{ident}: dimensions mismatch ({w}x{h} != {probe_meta['width']}x{probe_meta['height']})"
        if probe_meta.get("fps") and abs(probe_meta["fps"] - fps_val) > 0.5:
            return None, f"{ident}: fps mismatch ({fps_val} != {probe_meta['fps']})"
        if probe_meta.get("duration_seconds"):
            probe_dur = probe_meta["duration_seconds"]
            tol = 0.25 if probe_dur <= 30.0 else min(0.5, probe_dur * 0.02)
            if abs(probe_dur - dur_val) > tol:
                return None, f"{ident}: duration mismatch ({dur_val}s != {probe_dur:.2f}s, tol={tol:.2f}s)"
        if prod_method == "ai_video_generation":
            if not raw.get("platform_model") or not raw.get("frame_template"):
                return None, f"{ident}: missing platform_model or frame_template"
            for req_key in ("anchor_image_path", "prompt_path", "raw_video_path", "qa_sheet_path"):
                if not resolve_safe_path(base_dir, raw.get(req_key)):
                    return None, f"{ident}: missing {req_key} ({raw.get(req_key)})"
    elif not prod_method:
        prod_method = "ai_video_generation"

    ratio = infer_ratio(raw, w, h)
    return (
        {
            "id": ident,
            "master_id": str(raw.get("master_id") or "").strip() or None,
            "source_sha256": digest,
            "media_type": "video",
            "production_method": prod_method,
            "category": str(raw.get("category") or prod_method or "ai_video"),
            "ratio": ratio,
            "palette": infer_palette(raw),
            "frame_template": str(raw.get("frame_template") or "video_clean"),
            "title": str(raw.get("title") or raw.get("hook") or raw.get("category") or f"VIDEO {idx:02d}"),
            "tag": str(raw.get("category") or prod_method or "Ad Video"),
            "source_file": src,
            "width": w,
            "height": h,
        },
        None,
    )


def optimize_image(src: Path, dst: Path, max_w: int = 960, quality: int = 84, auto_install: bool = True) -> tuple[int, int]:
    ensure_pillow(auto_install=auto_install)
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
    if a is None or a is b:
        return 0.0
    cost = 0.0
    if a["media_type"] == b["media_type"]:
        cost += (200.0 if b["media_type"] == "video" else 1.2) * weight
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
    """Compute (cols, rows) tightly so 9:16 cards (row_span=2) fit row pairs with minimal slack."""
    units = sum(2 if it["ratio"] == "9:16" else 1 for it in items)
    tall_count = sum(1 for it in items if it["ratio"] == "9:16")
    if units <= 12:
        rows = 2 if (tall_count > 0 or units > 4) else 1
        cols = max(2 if rows == 2 else 1, math.ceil(units / rows))
    else:
        rows = 4
        cols = math.ceil(units / 4)
    paired = max(1, rows // 2)
    while tall_count > paired * cols:
        cols += 1
    return cols, rows


def cell_neighbors_4(grid: list[list[dict[str, Any] | None]], r: int, c: int, row_span: int = 1, col_span: int = 1) -> list[dict[str, Any]]:
    rows, cols = len(grid), len(grid[0])
    seen: list[dict[str, Any]] = []
    coords: set[tuple[int, int]] = set()
    for rr in range(r, r + row_span):
        for cc in range(c, c + col_span):
            for nr, nc in ((rr - 1, cc), (rr + 1, cc), (rr, cc - 1), (rr, cc + 1)):
                if not (r <= nr < r + row_span and c <= nc < c + col_span) and 0 <= nr < rows and 0 <= nc < cols:
                    coords.add((nr, nc))
    for nr, nc in coords:
        nb = grid[nr][nc]
        if nb is not None and all(nb is not x for x in seen):
            seen.append(nb)
    return seen


def cell_video_penalty(grid: list[list[dict[str, Any] | None]], r: int, c: int, row_span: int = 1) -> tuple[int, int, float]:
    """Return (4-neighbor video count, diagonal video count, -min_dist_to_any_video)."""
    rows, cols = len(grid), len(grid[0])
    adj4 = 0
    for nb in cell_neighbors_4(grid, r, c, row_span, 1):
        if nb["media_type"] == "video":
            adj4 += 1
    diag = 0
    for rr in range(r, r + row_span):
        for dr, dc in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            nr, nc = rr + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols:
                nb = grid[nr][nc]
                if nb is not None and nb["media_type"] == "video":
                    diag += 1
    min_d = 999.0
    for vr in range(rows):
        for vc in range(cols):
            cell = grid[vr][vc]
            if cell is not None and cell["media_type"] == "video":
                for rr in range(r, r + row_span):
                    d = abs(vr - rr) + abs(vc - c)
                    if d < min_d:
                        min_d = float(d)
    return adj4, diag, -min_d


def solve_page_2d(page_items: list[dict[str, Any]], page_num: int) -> list[dict[str, Any]]:
    """
    Place items onto an explicit (rows x cols) 2D grid, guaranteeing zero video-to-video
    4-neighbor adjacency (when feasible), zero empty holes, and low neighbor collisions.
    """
    if not page_items:
        return []
    cols, rows = choose_grid_dims(page_items)
    paired_row_starts = [r for r in range(0, rows, 2) if r + 1 < rows]

    tall_videos = sorted(
        [x for x in page_items if x["media_type"] == "video" and x["ratio"] == "9:16"],
        key=lambda x: (x["palette"], x["category"], x["id"]),
    )
    tall_images = sorted(
        [x for x in page_items if x["media_type"] != "video" and x["ratio"] == "9:16"],
        key=lambda x: (x["palette"], x["category"], x["id"]),
    )
    short_videos = sorted(
        [x for x in page_items if x["media_type"] == "video" and x["ratio"] != "9:16"],
        key=lambda x: (x["palette"], x["category"], x["id"]),
    )
    short_images = sorted(
        [x for x in page_items if x["media_type"] != "video" and x["ratio"] != "9:16"],
        key=lambda x: (x["palette"], x["category"], x["id"]),
    )

    grid: list[list[dict[str, Any] | None]] = [[None for _ in range(cols)] for _ in range(rows)]
    placed: list[dict[str, Any]] = []

    def place_at(item: dict[str, Any], r: int, c: int, col_span: int = 1, row_span: int = 1) -> dict[str, Any]:
        node = dict(item)
        node["page"] = page_num
        node["grid_cols"] = cols
        node["grid_rows"] = rows
        node["grid_col"] = c + 1
        node["grid_row"] = r + 1
        node["col_span"] = col_span
        node["row_span"] = row_span
        for rr in range(r, r + row_span):
            for cc in range(c, c + col_span):
                grid[rr][cc] = node
        placed.append(node)
        return node

    # 1. Place 9:16 tall videos first, balanced across row pairs and maximizing 2D distance
    for v_idx, tv in enumerate(tall_videos):
        candidates: list[tuple[tuple[Any, ...], int, int]] = []
        band_counts = {rb: sum(1 for c in range(cols) if grid[rb][c] is not None) for rb in paired_row_starts}
        for rb in paired_row_starts:
            for c in range(cols):
                if grid[rb][c] is None and grid[rb + 1][c] is None:
                    adj4, diag, neg_d = cell_video_penalty(grid, rb, c, row_span=2)
                    # Mild edge/interior balance so slots stay visually distributed
                    center_bias = abs(c - (cols - 1) / 2.0) * 0.01
                    key = (adj4, diag, band_counts[rb], neg_d, center_bias, rb, c)
                    candidates.append((key, rb, c))
        candidates.sort(key=lambda t: t[0])
        _, best_r, best_c = candidates[0]
        place_at(tv, best_r, best_c, col_span=1, row_span=2)

    # 2. Place 9:16 tall static images onto remaining paired slots (spread evenly)
    for ti in tall_images:
        candidates = []
        band_counts = {rb: sum(1 for c in range(cols) if grid[rb][c] is not None) for rb in paired_row_starts}
        for rb in paired_row_starts:
            for c in range(cols):
                if grid[rb][c] is None and grid[rb + 1][c] is None:
                    nbs = cell_neighbors_4(grid, rb, c, row_span=2, col_span=1)
                    nb_cost = sum(pair_cost(nb, ti, 1.0) for nb in nbs)
                    same_col_tall = sum(1 for rr in paired_row_starts if rr != rb and grid[rr][c] is not None and grid[rr][c]["row_span"] == 2)
                    candidates.append(((same_col_tall, band_counts[rb], nb_cost, rb, c), rb, c))
        candidates.sort(key=lambda t: t[0])
        _, best_r, best_c = candidates[0]
        place_at(ti, best_r, best_c, col_span=1, row_span=2)

    # 3. Reserve W = slack horizontal col_span=2 pairs BEFORE placing 1x1 videos so pairs exist cleanly
    total_cells = rows * cols
    needed_units = 2 * (len(tall_videos) + len(tall_images)) + len(short_videos) + len(short_images)
    slack = max(0, total_cells - needed_units)

    # 4. Place 1:1 / non-tall videos maximizing separation from all existing videos
    for sv in short_videos:
        candidates = []
        row_vid_counts = [sum(1 for c in range(cols) if grid[r][c] is not None and grid[r][c]["media_type"] == "video") for r in range(rows)]
        for r in range(rows):
            for c in range(cols):
                if grid[r][c] is None:
                    adj4, diag, neg_d = cell_video_penalty(grid, r, c, row_span=1)
                    nbs = cell_neighbors_4(grid, r, c, row_span=1, col_span=1)
                    nb_cost = sum(pair_cost(nb, sv, 1.0) for nb in nbs)
                    candidates.append(((adj4, diag, row_vid_counts[r], neg_d, nb_cost, r, c), r, c))
        candidates.sort(key=lambda t: t[0])
        _, best_r, best_c = candidates[0]
        place_at(sv, best_r, best_c, col_span=1, row_span=1)

    # 5. Place W horizontal 1x2 short-image wide slots across distinct rows to absorb any slack (zero holes!)
    rem_short_imgs = list(short_images)
    wide_rows_used: set[int] = set()
    for _ in range(min(slack, len(rem_short_imgs))):
        wide_cands: list[tuple[tuple[Any, ...], int, int]] = []
        for r in range(rows):
            for c in range(cols - 1):
                if grid[r][c] is None and grid[r][c + 1] is None:
                    row_used = 1 if r in wide_rows_used else 0
                    right_pref = 0 if c + 1 == cols - 1 else 1
                    wide_cands.append(((row_used, -r, right_pref, c), r, c))
        if not wide_cands:
            break
        wide_cands.sort(key=lambda t: t[0])
        _, wr, wc = wide_cands[0]
        wide_rows_used.add(wr)
        nbs = cell_neighbors_4(grid, wr, wc, row_span=1, col_span=2)
        best_img = min(rem_short_imgs, key=lambda cand: sum(pair_cost(nb, cand, 1.0) for nb in nbs))
        rem_short_imgs.remove(best_img)
        place_at(best_img, wr, wc, col_span=2, row_span=1)

    # 6. Fill all remaining 1x1 empty cells greedily by minimum 4-neighbor cost
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] is not None or not rem_short_imgs:
                continue
            nbs = cell_neighbors_4(grid, r, c, row_span=1, col_span=1)
            rem_pal = Counter(x["palette"] for x in rem_short_imgs)
            rem_cat = Counter(x["category"] for x in rem_short_imgs)
            best_img = min(
                rem_short_imgs,
                key=lambda cand: (
                    sum(pair_cost(nb, cand, 1.0) for nb in nbs)
                    - 0.25 * rem_pal[cand["palette"]]
                    - 0.20 * rem_cat[cand["category"]]
                ),
            )
            rem_short_imgs.remove(best_img)
            place_at(best_img, r, c, col_span=1, row_span=1)

    # 7. Pairwise swap polish on 1x1 short images to reduce residual category/palette collisions
    short_nodes = [n for n in placed if n["media_type"] != "video" and n["col_span"] == 1 and n["row_span"] == 1]

    def local_cost(node: dict[str, Any]) -> float:
        rr, cc = node["grid_row"] - 1, node["grid_col"] - 1
        return sum(pair_cost(nb, node, 1.0) for nb in cell_neighbors_4(grid, rr, cc, 1, 1))

    for _ in range(5):
        improved = False
        for i in range(len(short_nodes)):
            for j in range(i + 1, len(short_nodes)):
                a, b = short_nodes[i], short_nodes[j]
                ar, ac = a["grid_row"] - 1, a["grid_col"] - 1
                br, bc = b["grid_row"] - 1, b["grid_col"] - 1
                before = local_cost(a) + local_cost(b)
                grid[ar][ac], grid[br][bc] = b, a
                a["grid_row"], a["grid_col"], b["grid_row"], b["grid_col"] = br + 1, bc + 1, ar + 1, ac + 1
                after = local_cost(a) + local_cost(b)
                if after + 1e-6 < before:
                    improved = True
                else:
                    grid[ar][ac], grid[br][bc] = a, b
                    a["grid_row"], a["grid_col"], b["grid_row"], b["grid_col"] = ar + 1, ac + 1, br + 1, bc + 1
        if not improved:
            break

    # Safety: if any isolated edge cell still somehow remained empty, expand adjacent 1x1 neighbor
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] is None and c > 0:
                left = grid[r][c - 1]
                if left is not None and left["row_span"] == 1 and left["grid_col"] - 1 + left["col_span"] == c:
                    left["col_span"] += 1
                    grid[r][c] = left

    placed.sort(key=lambda x: (x["grid_row"], x["grid_col"]))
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


def resolve_web_prefix(out_dir: Path, site_root: Path | None, explicit_prefix: str | None) -> str:
    if explicit_prefix is not None:
        return explicit_prefix.strip("/")
    if site_root is not None:
        try:
            return out_dir.resolve().relative_to(site_root.resolve()).as_posix().strip("/")
        except ValueError:
            pass
    if not out_dir.is_absolute():
        return out_dir.as_posix().strip("/")
    parts = out_dir.parts
    if "assets" in parts:
        idx = len(parts) - 1 - parts[::-1].index("assets")
        return "/".join(parts[idx:]).strip("/")
    return out_dir.name


def main() -> None:
    p = argparse.ArgumentParser(description="QA-gate, package & 2D-interleave flywheel outputs into immersive-bay.")
    p.add_argument("--images-manifest", type=Path, help="Path to flywheel delivery/manifest.json or images/manifest.json")
    p.add_argument("--video-plan", type=Path, help="Path to flywheel video/media-plan.json")
    p.add_argument("--flywheel-root", type=Path, help="Base directory for relative paths & auto-discovery")
    p.add_argument("--out-dir", type=Path, default=Path("assets/ad-creatives"), help="Destination asset folder")
    p.add_argument("--site-root", type=Path, help="Proposal site root for computing web-relative asset URLs when --out-dir is absolute")
    p.add_argument("--web-prefix", type=str, help="Explicit web URL prefix for src/poster in creatives.json")
    p.add_argument("--expected-images", type=int, default=48, help="Expected image masters (default 48)")
    p.add_argument("--expected-videos", type=int, default=4, help="Minimum expected AI video masters (default 4; source edits counted separately)")
    p.add_argument("--copy-only", action="store_true", help="Copy files directly without transcoding")
    p.add_argument("--skip-generation-gate", action="store_true", help="Allow legacy/demo items lacking generation logs")
    p.add_argument("--fail-on-empty", action="store_true", help="Exit non-zero if 0 QA-passed items exist (still writes creatives.json with gaps)")
    p.add_argument("--no-auto-install", action="store_true", help="Disable automatic venv/user pip install of Pillow/imageio-ffmpeg when missing")
    args = p.parse_args()

    strict_gate = not args.skip_generation_gate
    auto_install = not (args.no_auto_install or os.environ.get("FLYWHEEL_NO_AUTO_INSTALL") == "1")
    images_manifest, video_plan = discover_manifests(args.flywheel_root, args.images_manifest, args.video_plan)

    img_data: Any = None
    if images_manifest and images_manifest.is_file():
        img_data = json.loads(images_manifest.read_text(encoding="utf-8"))
    vdata: Any = None
    vbranch: dict[str, Any] = {}
    vrows: list[Any] = []
    if video_plan and video_plan.is_file():
        vdata = json.loads(video_plan.read_text(encoding="utf-8"))
        vbranch = vdata.get("video_branch", {}) if isinstance(vdata, dict) else {}
        vrows = vbranch.get("items", []) if isinstance(vbranch, dict) else []

    # Pre-flight dependency checks BEFORE touching/deleting existing deliverables in out_dir
    if not args.copy_only and img_data:
        ensure_pillow(auto_install=auto_install)
    ff = resolve_ffmpeg(auto_install=auto_install)
    if vrows and (strict_gate or not args.copy_only) and not ff:
        print(
            "ERROR: ffmpeg / imageio-ffmpeg is unavailable while video_branch contains videos to verify/package; aborting before modifying out_dir.",
            file=sys.stderr,
        )
        raise SystemExit(2)

    items: list[dict[str, Any]] = []
    gaps: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    seen_master_ids: set[str] = set()
    seen_hashes: set[str] = set()

    def check_dedup(norm: dict[str, Any]) -> str | None:
        cid = norm["id"]
        mid = norm.get("master_id")
        h = norm.get("source_sha256")
        if cid in seen_ids:
            return f"{cid}: duplicate creative_id"
        if mid and mid in seen_master_ids:
            return f"{cid}: duplicate master_id ({mid})"
        if h and h in seen_hashes:
            return f"{cid}: duplicate asset file sha256 ({h[:12]})"
        seen_ids.add(cid)
        if mid:
            seen_master_ids.add(mid)
        if h:
            seen_hashes.add(h)
        return None

    # 1. Images branch
    if images_manifest and images_manifest.is_file():
        rows = img_data.get("items", img_data) if isinstance(img_data, dict) else img_data
        exp_img = int(img_data.get("expected_count", args.expected_images)) if isinstance(img_data, dict) else args.expected_images
        base = args.flywheel_root or (images_manifest.parent.parent if images_manifest.parent.name in {"delivery", "images"} else images_manifest.parent)
        passed_img = 0
        rejected_img: list[str] = []
        for idx, r in enumerate(rows, 1):
            norm, err = validate_image_item(r, idx, base, strict_gate)
            if norm:
                dup_err = check_dedup(norm) if strict_gate else None
                if dup_err:
                    rejected_img.append(dup_err)
                else:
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

    # 2. Video branch (AI master quota strictly separated from source_video_edit)
    passed_ai_vid = 0
    passed_source_vid = 0
    if video_plan and video_plan.is_file():
        rows = vrows
        exp_ai_vid = int(vbranch.get("expected_ai_count", vbranch.get("expected_count", args.expected_videos))) if isinstance(vbranch, dict) else args.expected_videos
        base = args.flywheel_root or (video_plan.parent.parent if video_plan.parent.name == "video" else video_plan.parent)
        rejected_vid: list[str] = []
        rejected_ai_vid: list[str] = []
        for idx, r in enumerate(rows, 1):
            norm, err = validate_video_item(r, idx, base, ff, strict_gate)
            if norm:
                dup_err = check_dedup(norm) if strict_gate else None
                if dup_err:
                    rejected_vid.append(dup_err)
                    if norm.get("production_method") == "ai_video_generation":
                        rejected_ai_vid.append(dup_err)
                else:
                    items.append(norm)
                    if norm.get("production_method") == "ai_video_generation":
                        passed_ai_vid += 1
                    else:
                        passed_source_vid += 1
            elif err:
                rejected_vid.append(err)
                pm = str(r.get("production_method") or "").strip().lower()
                if pm in {"", "ai_video_generation"}:
                    rejected_ai_vid.append(err)

        vstatus = str(vbranch.get("status", "")).lower() if isinstance(vbranch, dict) else ""
        vreason = vbranch.get("reason") if isinstance(vbranch, dict) else None
        vsug = vbranch.get("suggestion") if isinstance(vbranch, dict) else None
        missing_ai_vid = max(0, exp_ai_vid - passed_ai_vid)
        total_missing_vid = max(missing_ai_vid, len(rejected_vid))
        if total_missing_vid > 0 or vstatus in {"blocked", "blocked_video", "partial", "pending", "pending_inventory"} or vreason:
            auto_reason = (
                f"已通过 {passed_source_vid} 条源片剪辑（不抵扣 AI 配额），AI 视频仅 {passed_ai_vid}/{exp_ai_vid} 条（缺 {missing_ai_vid} 条）"
                if (passed_source_vid > 0 and missing_ai_vid > 0 and not rejected_vid)
                else (
                    f"{len(rejected_vid)} 条视频未通过 QA/清单门禁，AI 视频尚缺 {missing_ai_vid} 条"
                    if rejected_vid
                    else f"距目标 {exp_ai_vid} 条 AI 视频尚缺 {missing_ai_vid} 条"
                )
            )
            gaps.append({
                "branch": "video_branch",
                "missing_count": max(total_missing_vid, 1 if vstatus in {"blocked", "blocked_video", "pending_inventory"} else 0),
                "ai_expected": exp_ai_vid,
                "ai_passed": passed_ai_vid,
                "source_passed": passed_source_vid,
                "reason": vreason or auto_reason,
                "suggestion": vsug or "待浏览器 Google Flow 或剪辑工具补齐 4–8 条 AI 母版并通过 ffmpeg/尺寸/帧率/时长/SHA-256 QA 后，重跑 mix_ad_creatives.py 入站。",
                "rejected_details": rejected_vid[:8],
            })
    else:
        gaps.append({
            "branch": "video_branch",
            "missing_count": args.expected_videos,
            "ai_expected": args.expected_videos,
            "ai_passed": 0,
            "source_passed": 0,
            "reason": "未找到飞轮视频清单（video/media-plan.json），AI 投广视频分支尚未交付",
            "suggestion": "在并行飞轮分支生成 4 类 AI 投广视频并完成 ffmpeg 解码、九宫格与清单校验后，重跑 mix_ad_creatives.py 入站。",
        })

    out_dir = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    # Remove previous numbered outputs so stale assets never persist on empty/partial re-runs
    for old_f in out_dir.iterdir():
        if old_f.is_file() and re.match(r"^\d+_", old_f.name):
            old_f.unlink()

    if not items:
        payload = {
            "counts": {
                "total": 0,
                "images": 0,
                "videos": 0,
                "ai_videos": 0,
                "source_videos": 0,
                "page_1": 0,
                "page_2": 0,
            },
            "gaps": gaps,
            "items": [],
        }
        manifest_out = out_dir / "creatives.json"
        manifest_out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps({"manifest": manifest_out.as_posix(), **payload["counts"], "gaps": len(gaps)}, ensure_ascii=False))
        if args.fail_on_empty:
            raise SystemExit(2)
        return

    p1_raw, p2_raw = split_pages_balanced(items)
    p1_placed = solve_page_2d(p1_raw, page_num=1)
    p2_placed = solve_page_2d(p2_raw, page_num=2)
    ordered = p1_placed + p2_placed
    web_prefix = resolve_web_prefix(out_dir, args.site_root, args.web_prefix)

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
                w, h = optimize_image(src, dst, auto_install=auto_install)
            base_entry.update({
                "src": f"{web_prefix}/{dst.name}" if web_prefix else dst.name,
                "width": w,
                "height": h,
                "sha256": file_sha256(dst),
            })
        else:
            dst_mp4 = out_dir / f"{seq:02d}_{safe_id}.mp4"
            dst_poster = out_dir / f"{seq:02d}_{safe_id}_poster.webp"
            optimize_video(src, dst_mp4, dst_poster, ff, args.copy_only)
            base_entry.update({
                "src": f"{web_prefix}/{dst_mp4.name}" if web_prefix else dst_mp4.name,
                "poster": (f"{web_prefix}/{dst_poster.name}" if web_prefix else dst_poster.name) if dst_poster.is_file() else None,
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
            "ai_videos": passed_ai_vid,
            "source_videos": passed_source_vid,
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
