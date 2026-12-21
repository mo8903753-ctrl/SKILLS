from pathlib import Path
import json
import re
import zipfile

import os

BASE = Path(os.environ.get("META_WORKSPACE") or os.environ.get("ADS_WORKSPACE") or os.getcwd()).resolve()
ZIP_PATH = Path(os.environ["LOCAL_ASSET_ZIP"])
OUT_DIR = Path(os.environ.get("LOCAL_ASSET_OUT_DIR", str(BASE / "outputs" / "local_asset_source_safe")))

INVALID = re.compile(r'[<>:"/\\|?*]+')


def safe_part(part: str) -> str:
    part = INVALID.sub("_", part).strip().strip(".")
    return part or "_"


def safe_rel(name: str) -> Path | None:
    parts = [p for p in Path(name).parts if p not in {"", ".", "__MACOSX"} and not p.startswith("._")]
    if not parts or any(p == ".." for p in parts):
        return None
    if parts[-1] in {".DS_Store"}:
        return None
    return Path(*[safe_part(p) for p in parts])


if OUT_DIR.exists():
    import shutil

    shutil.rmtree(OUT_DIR)
OUT_DIR.mkdir(parents=True, exist_ok=True)

written = []
skipped = 0
with zipfile.ZipFile(ZIP_PATH) as zf:
    for info in zf.infolist():
        rel = safe_rel(info.filename)
        if rel is None:
            skipped += 1
            continue
        target = OUT_DIR / rel
        if info.is_dir():
            target.mkdir(parents=True, exist_ok=True)
            continue
        if target.exists() and target.is_dir():
            skipped += 1
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        with zf.open(info) as src, target.open("wb") as dst:
            dst.write(src.read())
        written.append(str(target))

manifest = {
    "zip": str(ZIP_PATH),
    "out_dir": str(OUT_DIR),
    "written_count": len(written),
    "skipped_count": skipped,
    "files": written,
}
(OUT_DIR / "_manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({k: manifest[k] for k in ["out_dir", "written_count", "skipped_count"]}, ensure_ascii=False, indent=2))
