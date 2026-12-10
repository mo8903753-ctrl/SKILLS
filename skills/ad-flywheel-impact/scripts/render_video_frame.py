#!/usr/bin/env python3
"""
Reusable parameterized outer-frame renderer and AI-video compositor for
ad-flywheel-impact.

Supports 3 canonical replicated archetypes (no hardcoded brand/product assets):
  - A_1x1  (1080x1080): top logo + divider + 2-line headline, rounded video window, 4 feature icons
  - B_9x16 (1080x1920): top 2-line headline, 3:4 full-width video, bottom bar + right product breakout
  - C_9x16 (1080x1920): full-bleed top video + floating logo, bottom tint bar + left breakout + pill + badge

Outputs:
  - Transparent outer-frame overlay PNG
  - Composited MP4 (H.264 yuv420p, 30fps, +faststart, AAC 48kHz -16 LUFS)
  - Optional 1.15x paced MP4
  - 3x3 QA contact sheet JPG + ffmpeg zero-error decode verification
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

_SCRIPTS_DIR = Path(__file__).resolve().parent
if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))

from ensure_video_tools import ensure_ffmpeg, ensure_video_tools  # noqa: E402

Image = ImageDraw = ImageFilter = ImageFont = None  # populated after CLI parse via bootstrap_runtime()
_NO_AUTO_INSTALL = os.environ.get("FLYWHEEL_NO_AUTO_INSTALL") == "1"


def bootstrap_runtime(no_auto_install: bool | None = None) -> None:
    global Image, ImageDraw, ImageFilter, ImageFont, _NO_AUTO_INSTALL
    if no_auto_install is not None:
        _NO_AUTO_INSTALL = no_auto_install or (os.environ.get("FLYWHEEL_NO_AUTO_INSTALL") == "1")
    if Image is not None:
        return
    report = ensure_video_tools(auto_install=not _NO_AUTO_INSTALL)
    if not report["ok"]:
        raise RuntimeError(f"Missing required local video tools: {', '.join(report['missing_required'])}")
    from PIL import Image as _Image, ImageDraw as _ImageDraw, ImageFilter as _ImageFilter, ImageFont as _ImageFont

    Image, ImageDraw, ImageFilter, ImageFont = _Image, _ImageDraw, _ImageFilter, _ImageFont


SKILL_DIR = Path(__file__).resolve().parents[1]
PLATFORM_LOGOS_DIR = SKILL_DIR.parent / "crowdfunding-ad-video" / "assets" / "platform_logos"


def resolve_ffmpeg() -> str:
    ff, _ = ensure_ffmpeg(auto_install=not _NO_AUTO_INSTALL)
    if ff:
        return ff
    raise RuntimeError("ffmpeg binary not found (neither on PATH nor imageio_ffmpeg)")


def hex_rgba(val: str | list[int] | tuple[int, ...], alpha: int = 255) -> tuple[int, int, int, int]:
    if isinstance(val, (list, tuple)):
        if len(val) == 4:
            return tuple(int(x) for x in val)  # type: ignore[return-value]
        return (int(val[0]), int(val[1]), int(val[2]), alpha)
    s = str(val).strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) == 8:
        return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), int(s[6:8], 16))
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), alpha)


def load_font(size: int, bold: bool = True, font_path: str | None = None) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        font_path,
        "/System/Library/Fonts/Avenir Next.ttc",
        "/System/Library/Fonts/HelveticaNeue.ttc",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for p in candidates:
        if not p or not Path(p).is_file():
            continue
        try:
            idx = 0 if ("Avenir Next" in p and bold) else (1 if ("HelveticaNeue" in p and bold) else (7 if "Avenir Next" in p else 0))
            return ImageFont.truetype(p, size, index=idx)
        except Exception:
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()


def paste_fit(canvas: Image.Image, img_path: Path, box: tuple[int, int, int, int], align: str = "center") -> None:
    if not img_path.is_file():
        return
    bx0, by0, bx1, by1 = box
    bw, bh = bx1 - bx0, by1 - by0
    with Image.open(img_path).convert("RGBA") as im:
        sc = min(bw / im.width, bh / im.height)
        nw, nh = max(1, round(im.width * sc)), max(1, round(im.height * sc))
        resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
        ox = bx0 + (0 if align == "left" else (bw - nw if align == "right" else (bw - nw) // 2))
        oy = by0 + (bh - nh if align == "bottom" else (bh - nh) // 2)
        canvas.alpha_composite(resized, (ox, oy))


def draw_fallback_icon(draw: ImageDraw.ImageDraw, cx: int, cy: int, idx: int, color: tuple[int, int, int, int]) -> None:
    r = 26
    w = 4
    if idx % 4 == 0:
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), outline=color, width=w)
        draw.line((cx - 10, cy + 2, cx - 2, cy + 10, cx + 12, cy - 10), fill=color, width=w)
    elif idx % 4 == 1:
        draw.rounded_rectangle((cx - r, cy - 20, cx + r, cy + 20), radius=8, outline=color, width=w)
        draw.line((cx - 12, cy, cx + 12, cy), fill=color, width=w)
        draw.line((cx, cy - 10, cx, cy + 10), fill=color, width=w)
    elif idx % 4 == 2:
        draw.polygon([(cx, cy - r), (cx + r, cy + 6), (cx + 12, cy + r), (cx - 12, cy + r), (cx - r, cy + 6)], outline=color, width=w)
    else:
        draw.arc((cx - r, cy - r, cx + r, cy + r), start=200, end=340, fill=color, width=w)
        draw.rounded_rectangle((cx - 16, cy - 8, cx + 16, cy + 22), radius=8, outline=color, width=w)


def draw_platform_lockup(
    canvas: Image.Image,
    draw: ImageDraw.ImageDraw,
    prefix: str,
    platform: str,
    pos: tuple[int, int],
    ink: tuple[int, int, int, int],
    accent: tuple[int, int, int, int],
    anchor: str = "la",
    font_size: int = 24,
) -> None:
    f_pre = load_font(font_size, bold=True)
    logo_file = PLATFORM_LOGOS_DIR / f"{platform.lower()}.png"
    x, y = pos
    if logo_file.is_file():
        with Image.open(logo_file).convert("RGBA") as pl:
            th = int(font_size * 1.05)
            tw = max(1, round(pl.width * th / pl.height))
            pl_res = pl.resize((tw, th), Image.Resampling.LANCZOS)
            pre_txt = f"{prefix.strip()} " if prefix.strip() else ""
            pw = draw.textbbox((0, 0), pre_txt, font=f_pre)[2] if pre_txt else 0
            total_w = pw + tw
            sx = x - total_w // 2 if anchor == "ma" else x
            if pre_txt:
                draw.text((sx, y), pre_txt, font=f_pre, fill=ink, anchor="la")
            canvas.alpha_composite(pl_res, (sx + pw, y + 1))
    else:
        full = f"{prefix.strip()} {platform.upper()}".strip()
        draw.text((x, y), full, font=f_pre, fill=accent, anchor=anchor)


def render_frame_overlay(cfg: dict[str, Any], base_dir: Path, out_png: Path) -> tuple[int, int, tuple[int, int, int, int], int]:
    """Render transparent outer frame PNG and return (canvas_w, canvas_h, video_box, caption_y)."""
    arch = cfg["archetype"]
    pal = cfg.get("palette", {})
    copy = cfg.get("copy", {})
    brand = cfg.get("brand", {})
    logo_rel = brand.get("logo_path")
    cutout_rel = cfg.get("product_cutout_path")

    bg = hex_rgba(pal.get("bg", "#EEE9E6"))
    ink = hex_rgba(pal.get("ink", "#222422"))
    accent = hex_rgba(pal.get("accent", "#D46C2A"))
    card_bg = hex_rgba(pal.get("card_bg", "#FAF6F0"))
    pill_bg = hex_rgba(pal.get("pill_bg", "#FFFFFF"))
    pill_fg = hex_rgba(pal.get("pill_fg", pal.get("accent", "#009448")))
    strip_bg = hex_rgba(pal.get("strip_bg", "#DDF5DE"), alpha=238)
    badge_bg = hex_rgba(pal.get("badge_bg", "#F07A26"))
    badge_fg = hex_rgba(pal.get("badge_fg", "#141614"))
    line_col = hex_rgba(pal.get("divider", "#9A8E82"))

    if arch == "A_1x1":
        W, H = 1080, 1080
        im = Image.new("RGBA", (W, H), bg)
        mask = Image.new("L", (W, H), 255)
        ImageDraw.Draw(mask).rounded_rectangle((28, 248, 1052, 866), radius=34, fill=0)
        im.putalpha(mask)
        d = ImageDraw.Draw(im)

        if logo_rel and (base_dir / logo_rel).is_file():
            paste_fit(im, base_dir / logo_rel, (44, 62, 268, 184), align="center")
        else:
            d.text((156, 123), brand.get("name", "BRAND"), font=load_font(42), fill=ink, anchor="mm")

        d.line((290, 46, 290, 202), fill=line_col, width=3)
        d.text((334, 68), copy.get("headline_1", "Headline Line 1"), font=load_font(48), fill=ink, anchor="la")
        d.text((334, 130), copy.get("headline_2", "Headline Line 2."), font=load_font(48), fill=accent, anchor="la")

        features = copy.get("features", ["Feature 1", "Feature 2", "Feature 3", "Feature 4"])[:4]
        for i, feat in enumerate(features):
            cx = 135 + i * 270
            icon_rel = feat.get("icon_path") if isinstance(feat, dict) else None
            label = feat.get("label", "") if isinstance(feat, dict) else str(feat)
            if icon_rel and (base_dir / icon_rel).is_file():
                paste_fit(im, base_dir / icon_rel, (cx - 34, 892, cx + 34, 960))
            else:
                draw_fallback_icon(d, cx, 926, i, accent)
            d.text((cx, 992), label, font=load_font(22), fill=ink, anchor="ma", align="center")

        out_png.parent.mkdir(parents=True, exist_ok=True)
        im.save(out_png)
        return W, H, (25, 246, 1030, 624), 785

    if arch == "B_9x16":
        W, H = 1080, 1920
        im = Image.new("RGBA", (W, H), bg)
        mask = Image.new("L", (W, H), 255)
        ImageDraw.Draw(mask).rectangle((0, 237, W, 1680), fill=0)
        im.putalpha(mask)
        d = ImageDraw.Draw(im)

        d.text((540, 64), copy.get("headline_1", "Main Hook Headline."), font=load_font(58), fill=ink, anchor="ma")
        d.text((540, 144), copy.get("headline_2", "Core Benefit Subhead."), font=load_font(42), fill=accent, anchor="ma")

        if logo_rel and (base_dir / logo_rel).is_file():
            paste_fit(im, base_dir / logo_rel, (42, 1698, 308, 1776), align="left")
        else:
            d.text((42, 1712), brand.get("name", "BRAND"), font=load_font(40), fill=ink, anchor="la")

        d.text((42, 1796), copy.get("action_line", "Reserve Now"), font=load_font(28), fill=ink, anchor="la")
        draw_platform_lockup(
            im,
            d,
            copy.get("platform_prefix", "on"),
            cfg.get("platform", "kickstarter"),
            (42, 1844),
            ink,
            accent,
            anchor="la",
            font_size=24,
        )

        # Center Offer Ticket
        d.rounded_rectangle((352, 1694, 730, 1906), radius=24, fill=card_bg, outline=line_col, width=2)
        d.rounded_rectangle((382, 1708, 700, 1756), radius=24, fill=ink)
        d.text((541, 1732), copy.get("stage_badge", "LAUNCHING SOON"), font=load_font(22), fill=(255, 255, 255, 255), anchor="mm")
        d.text((541, 1832), copy.get("discount", "40% OFF"), font=load_font(54), fill=accent, anchor="mm")

        if cutout_rel and (base_dir / cutout_rel).is_file():
            paste_fit(im, base_dir / cutout_rel, (760, 1525, 1054, 1914), align="bottom")

        out_png.parent.mkdir(parents=True, exist_ok=True)
        im.save(out_png)
        return W, H, (0, 235, 1080, 1448), 1480

    if arch == "C_9x16":
        W, H = 1080, 1920
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)

        # Top-left floating brand logo
        if logo_rel and (base_dir / logo_rel).is_file():
            paste_fit(im, base_dir / logo_rel, (34, 34, 340, 112), align="left")
        else:
            d.rounded_rectangle((34, 34, 300, 102), radius=14, fill=(255, 255, 255, 210))
            d.text((167, 68), brand.get("name", "BRAND"), font=load_font(34), fill=ink, anchor="mm")

        # Bottom translucent strip
        d.rectangle((0, 1682, W, H), fill=strip_bg)

        # Right-bottom circular discount badge straddling strip border
        d.ellipse((784, 1492, 1034, 1742), fill=(255, 255, 255, 248), outline=badge_bg, width=8)
        d.text((909, 1574), copy.get("stage_badge", "UP TO"), font=load_font(26), fill=badge_bg, anchor="mm")
        d.text((909, 1642), copy.get("discount", "50% OFF"), font=load_font(44), fill=badge_fg, anchor="mm")

        # Right-center 2-line headline + pill highlight + platform lockup
        d.text((642, 1708), copy.get("headline_1", "Benefit Line 1,"), font=load_font(42), fill=ink, anchor="ma")
        d.rounded_rectangle((370, 1766, 916, 1842), radius=22, fill=pill_bg)
        d.text((643, 1804), copy.get("headline_2", "Pill Highlight Line 2."), font=load_font(38), fill=pill_fg, anchor="mm")
        draw_platform_lockup(
            im,
            d,
            copy.get("platform_prefix", "Launching Soon on"),
            cfg.get("platform", "kickstarter"),
            (643, 1864),
            ink,
            pill_fg,
            anchor="ma",
            font_size=24,
        )

        # Left product breakout rising into video area
        if cutout_rel and (base_dir / cutout_rel).is_file():
            paste_fit(im, base_dir / cutout_rel, (18, 1320, 348, 1916), align="bottom")

        out_png.parent.mkdir(parents=True, exist_ok=True)
        im.save(out_png)
        return W, H, (0, 0, 1080, 1920), 1280

    raise ValueError(f"Unsupported archetype: {arch}")


def render_caption_png(text: str, w: int, center_y: int, out_path: Path) -> None:
    im = Image.new("RGBA", (w, 220), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    f = load_font(42)
    lines = text.split("\n")
    y = 20
    for ln in lines:
        bbox = d.textbbox((0, 0), ln, font=f, stroke_width=4)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        x0 = (w - tw) // 2 - 20
        x1 = (w + tw) // 2 + 20
        d.rounded_rectangle((x0, y - 6, x1, y + th + 14), radius=14, fill=(11, 13, 12, 195))
        d.text((w // 2, y), ln, font=f, fill=(255, 255, 255, 255), anchor="ma")
        y += th + 24
    out_path.parent.mkdir(parents=True, exist_ok=True)
    im.save(out_path)


def build_qa_sheet(video_path: Path, out_sheet: Path, ff: str) -> None:
    info = subprocess.run([ff, "-hide_banner", "-i", str(video_path)], capture_output=True, text=True)
    dur = 2.0
    for ln in info.stderr.splitlines():
        if "Duration:" in ln:
            t = ln.split("Duration:")[1].split(",")[0].strip()
            h, m, s = t.split(":")
            dur = max(0.5, int(h) * 3600 + int(m) * 60 + float(s))
            break
    step = max(0.05, (dur - 0.15) / 8.0)
    times = [min(dur - 0.04, 0.02 + i * step) for i in range(9)]
    tmp_dir = out_sheet.parent / f"_tmp_{out_sheet.stem}"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    frames = []
    for i, ts in enumerate(times):
        fp = tmp_dir / f"f{i}.jpg"
        subprocess.run([ff, "-y", "-loglevel", "error", "-ss", f"{ts:.3f}", "-i", str(video_path), "-frames:v", "1", "-q:v", "2", str(fp)], check=True)
        frames.append((ts, Image.open(fp).convert("RGB")))
    w, h = frames[0][1].size
    tw = 320
    th = max(1, round(h * tw / w))
    sheet = Image.new("RGB", (3 * tw, 3 * (th + 26)), (18, 20, 24))
    dr = ImageDraw.Draw(sheet)
    f = load_font(16)
    for i, (ts, im) in enumerate(frames):
        r, c = divmod(i, 3)
        sheet.paste(im.resize((tw, th), Image.Resampling.LANCZOS), (c * tw, r * (th + 26) + 26))
        dr.text((c * tw + 8, r * (th + 26) + 4), f"t={ts:.2f}s", font=f, fill=(240, 244, 248))
    sheet.save(out_sheet, quality=88)
    shutil.rmtree(tmp_dir, ignore_errors=True)


def composite_video(cfg: dict[str, Any], base_dir: Path, out_dir: Path) -> dict[str, Any]:
    ff = resolve_ffmpeg()
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = cfg.get("id", cfg["archetype"])
    frame_png = out_dir / f"{stem}_frame.png"
    W, H, (vx, vy, vw, vh), cap_y = render_frame_overlay(cfg, base_dir, frame_png)

    src_vid = base_dir / cfg["video_path"]
    if not src_vid.is_file():
        raise FileNotFoundError(f"Missing video_path: {src_vid}")

    speed = float(cfg.get("speed", 1.0))
    pal = cfg.get("palette", {})
    bg_hex = str(pal.get("bg", "#0E1117")).lstrip("#")[:6]
    captions = cfg.get("captions", [])

    ff_inputs = ["-i", str(src_vid), "-i", str(frame_png)]
    cap_entries = []
    tmp_caps = out_dir / f"_caps_{stem}"
    for i, c in enumerate(captions):
        cp = tmp_caps / f"cap_{i}.png"
        render_caption_png(c["text"], W, cap_y, cp)
        ff_inputs += ["-i", str(cp)]
        cap_entries.append((float(c["start"]) / speed, float(c["end"]) / speed))

    pts_expr = f"setpts=PTS/{speed:.4f}," if speed != 1.0 else ""
    atempo_expr = f"atempo={speed:.4f}," if speed != 1.0 else ""

    filters = [
        f"[0:v]{pts_expr}scale={vw}:{vh}:force_original_aspect_ratio=increase:flags=lanczos,crop={vw}:{vh},fps=30,setsar=1[vfit]",
        f"color=c=0x{bg_hex}:s={W}x{H}:r=30[bg]",
        f"[bg][vfit]overlay={vx}:{vy}:shortest=1[vbg]",
        "[vbg][1:v]overlay=0:0[vbase]",
        f"[0:a]{atempo_expr}aresample=48000,loudnorm=I=-16:TP=-1.5:LRA=11[aout]",
    ]
    prev = "vbase"
    for idx, (t0, t1) in enumerate(cap_entries):
        inp = idx + 2
        nxt = f"vc{idx}"
        filters.append(f"[{prev}][{inp}:v]overlay=0:{max(0, cap_y - 110)}:enable='between(t,{t0:.3f},{t1:.3f})'[{nxt}]")
        prev = nxt

    suffix = f"_{speed:g}x" if speed != 1.0 else ""
    out_mp4 = out_dir / f"{stem}{suffix}.mp4"
    subprocess.run(
        [
            ff,
            "-y",
            "-loglevel",
            "error",
            *ff_inputs,
            "-filter_complex",
            ";".join(filters),
            "-map",
            f"[{prev}]",
            "-map",
            "[aout]",
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            "-ar",
            "48000",
            "-ac",
            "2",
            str(out_mp4),
        ],
        check=True,
    )
    shutil.rmtree(tmp_caps, ignore_errors=True)

    # Zero-error decode check + 3x3 QA contact sheet
    dec = subprocess.run([ff, "-v", "error", "-i", str(out_mp4), "-f", "null", "-"], capture_output=True, text=True)
    if dec.returncode != 0 or dec.stderr.strip():
        raise RuntimeError(f"Decode verification failed on {out_mp4}: {dec.stderr}")
    qa_sheet = out_dir / f"{stem}_qa_sheet.jpg"
    build_qa_sheet(out_mp4, qa_sheet, ff)

    return {
        "frame_png": str(frame_png),
        "video_mp4": str(out_mp4),
        "qa_sheet": str(qa_sheet),
        "decode_errors": 0,
    }


def main() -> None:
    p = argparse.ArgumentParser(description="Render parameterized ad video outer frame + composited MP4 + QA sheet.")
    p.add_argument("config", type=Path, help="Path to JSON config")
    p.add_argument("--out-dir", type=Path, default=Path("out"), help="Output directory")
    p.add_argument("--no-auto-install", action="store_true", help="Disable automatic venv/user pip install of Pillow/imageio-ffmpeg when missing")
    args = p.parse_args()
    bootstrap_runtime(no_auto_install=args.no_auto_install)
    cfg = json.loads(args.config.read_text(encoding="utf-8"))
    res = composite_video(cfg, args.config.resolve().parent, args.out_dir)
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
