#!/usr/bin/env python3
"""Offline, read-only installation check. Never reads secrets or account data."""
import sys,hashlib,shutil,subprocess,json,importlib.util
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def main():
    print('Superproposal', (root/'VERSION').read_text().strip())
    failed=[]
    def report(ok,key,required=True):
        print(('OK' if ok else 'MISSING' if required else 'OPTIONAL')+' '+key)
        if required and not ok:failed.append(key)
    report(sys.version_info>=(3,10),'Python >=3.10')
    for lib in ['PIL','fontTools','brotli']:report(importlib.util.find_spec(lib) is not None,lib)
    node=shutil.which('node')
    report(node and int(subprocess.check_output([node,'-p','process.versions.node.split(".")[0]'],text=True))>=22,'Node.js >=22')
    for cmd in ('npm','git','gh','vercel','blender','ego-browser'):
        report(bool(shutil.which(cmd)) or (cmd=='blender' and Path('/Applications/Blender.app/Contents/MacOS/Blender').is_file()),cmd,cmd in ('npm','git'))
    report(shutil.which('ffmpeg') or importlib.util.find_spec('imageio_ffmpeg'),'video decoder',False)
    for f in ['SKILL.md','assets/edition/src/report.js','assets/edition/src/art/gallery-camera.js','assets/edition/package-lock.json','references/copy.md','assets/library/catalog.json','assets/patterns/crowdfunding/src/chapters/cover.js']:
        report((root/f).is_file(),f)
    index=root/'manifest.json'
    if index.exists():
        errors=[]
        for f,h in json.loads(index.read_text()).items():
            file=root/f
            if not file.is_file() or file.is_symlink() or hashlib.sha256(file.read_bytes()).hexdigest()!=h:errors.append(f)
        report(not errors,'installed file integrity')
        if errors:print('Changed or missing:',*errors[:8])
    return int(bool(failed))
if __name__=='__main__':sys.exit(main())
