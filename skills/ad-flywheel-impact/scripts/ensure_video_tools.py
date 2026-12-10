#!/usr/bin/env python3
"""
Portable bootstrapper for local video/frame/QA tooling used by ad-flywheel-impact
and crowdfunding-proposal-site.

Automatically checks and (unless --no-auto-install / auto_install=False) installs
user-space Python dependencies needed for frame compositing, audio loudness
normalization, ffmpeg zero-error decode verification, and 3x3 QA contact sheets:
  - Pillow (PIL): PNG frame rendering & 3x3 QA contact sheet assembly
  - imageio-ffmpeg: self-contained cross-platform ffmpeg binary (fallback when system ffmpeg is absent)
  - edge-tts (optional, installed with --with-tts): lightweight voiceover synthesis when needed

Usage:
  python3 scripts/ensure_video_tools.py
  python3 scripts/ensure_video_tools.py --with-tts --json
  python3 scripts/ensure_video_tools.py --check
"""

from __future__ import annotations

import argparse
import importlib
import importlib.util
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any


CORE_PACKAGES = {
    "PIL": "Pillow",
    "imageio_ffmpeg": "imageio-ffmpeg",
}

OPTIONAL_PACKAGES = {
    "edge_tts": "edge-tts",
}


def _in_venv() -> bool:
    return (
        hasattr(sys, "real_prefix")
        or (hasattr(sys, "base_prefix") and sys.base_prefix != sys.prefix)
    )


def _pip_install(pip_names: list[str]) -> tuple[bool, str]:
    if not pip_names:
        return True, "already installed"
    if _in_venv():
        cmd = [sys.executable, "-m", "pip", "install", "--quiet", *pip_names]
        scope = "venv"
    else:
        cmd = [sys.executable, "-m", "pip", "install", "--quiet", "--user", *pip_names]
        scope = "user"
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode == 0:
        importlib.invalidate_caches()
        return True, f"installed ({scope}): {', '.join(pip_names)}"
    last_err = (res.stderr or res.stdout or f"exit {res.returncode}").strip()
    hint = " Use a Python virtualenv if your system Python restricts --user installs." if not _in_venv() else ""
    return False, f"pip install failed ({', '.join(pip_names)}): {last_err[:200]}{hint}"


def ensure_module(import_name: str, pip_name: str, auto_install: bool = True) -> dict[str, Any]:
    installed = importlib.util.find_spec(import_name) is not None
    action = "present"
    if not installed and auto_install:
        ok, msg = _pip_install([pip_name])
        action = msg
        installed = ok and (importlib.util.find_spec(import_name) is not None)
    return {
        "module": import_name,
        "package": pip_name,
        "available": installed,
        "action": action if installed or not auto_install else f"missing ({action})",
    }


def _ffmpeg_works(exe: str | None) -> bool:
    if not exe:
        return False
    try:
        res = subprocess.run([exe, "-version"], capture_output=True, text=True, timeout=10)
        return res.returncode == 0
    except Exception:
        return False


def ensure_ffmpeg(auto_install: bool = True) -> tuple[str | None, str]:
    sys_ff = shutil.which("ffmpeg")
    if _ffmpeg_works(sys_ff):
        return sys_ff, "system_path"
    if importlib.util.find_spec("imageio_ffmpeg") is None and auto_install:
        _pip_install(["imageio-ffmpeg"])
    if importlib.util.find_spec("imageio_ffmpeg") is not None:
        try:
            imageio_ffmpeg = importlib.import_module("imageio_ffmpeg")
            exe = imageio_ffmpeg.get_ffmpeg_exe()
            if exe and Path(exe).is_file() and _ffmpeg_works(exe):
                return exe, "imageio_ffmpeg"
        except Exception:
            pass
    return None, "missing"


def find_system_font() -> str | None:
    candidates = [
        "/System/Library/Fonts/Avenir Next.ttc",
        "/System/Library/Fonts/HelveticaNeue.ttc",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for p in candidates:
        if Path(p).is_file():
            return p
    return None


def ensure_video_tools(
    auto_install: bool = True,
    with_tts: bool = False,
    require_pillow: bool = True,
    require_ffmpeg: bool = True,
) -> dict[str, Any]:
    """Ensure local video compositing & QA tools are installed; raise RuntimeError on missing required tools."""
    results: dict[str, Any] = {
        "python": sys.executable,
        "auto_install": auto_install,
        "packages": {},
        "ffmpeg": {"available": False, "path": None, "source": "missing"},
        "font_path": find_system_font(),
    }

    if require_pillow:
        results["packages"]["Pillow"] = ensure_module("PIL", "Pillow", auto_install=auto_install)

    ff_path, ff_src = ensure_ffmpeg(auto_install=auto_install if require_ffmpeg else False)
    results["ffmpeg"] = {"available": bool(ff_path), "path": ff_path, "source": ff_src}

    if with_tts:
        results["packages"]["edge-tts"] = ensure_module("edge_tts", "edge-tts", auto_install=auto_install)

    missing_required: list[str] = []
    if require_pillow and not results["packages"].get("Pillow", {}).get("available"):
        missing_required.append("Pillow (pip install Pillow)")
    if require_ffmpeg and not results["ffmpeg"]["available"]:
        missing_required.append("ffmpeg / imageio-ffmpeg (pip install imageio-ffmpeg)")

    results["ok"] = len(missing_required) == 0
    results["missing_required"] = missing_required
    return results


def main() -> None:
    ap = argparse.ArgumentParser(description="Check & auto-install local video production/QA tools.")
    ap.add_argument("--check", action="store_true", help="Check only without auto-installing missing tools")
    ap.add_argument("--no-auto-install", action="store_true", help="Alias for --check")
    ap.add_argument("--with-tts", action="store_true", help="Also ensure edge-tts for optional voiceover generation")
    ap.add_argument("--json", action="store_true", help="Print JSON summary")
    args = ap.parse_args()

    auto_install = not (args.check or args.no_auto_install or os.environ.get("FLYWHEEL_NO_AUTO_INSTALL") == "1")
    report = ensure_video_tools(auto_install=auto_install, with_tts=args.with_tts)
    if args.json or True:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    if not report["ok"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
