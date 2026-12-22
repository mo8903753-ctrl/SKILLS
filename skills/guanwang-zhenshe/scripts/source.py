"""Select, verify and copy a complete reference. No old project or build tools required."""
import argparse, hashlib, json, shutil, sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sources=root/'assets'/'sources'
index=json.loads((sources/'index.json').read_text(encoding='utf8'))
def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()
def verify(name,base):
    checks=index[name]['files']
    for rel,value in checks.items():
        p=base/rel
        if not p.is_file() or p.is_symlink() or not p.resolve().is_relative_to(base.resolve()) or digest(p)!=value:
            raise SystemExit('Missing or changed reference: '+name+'/'+rel)
    print(name,len(checks),'files verified')
def release(base):
    if not base.is_dir() or not (base/'index.html').is_file():raise SystemExit('Missing index.html')
    fixtures={h for info in index.values() for key,h in info['files'].items()
              if Path(key).suffix in {'.webp','.mp4','.png','.svg','.glb','.html'} or key=='vendor/gallery.js'}
    needles=[b'destination.html',b'Local interaction study',b'Interaction study',b'Follow the light across the surface',b'Inspect the selected composition',b'Visual study. Use the controls',b'Watch the object turn as the light moves',b'Select this view to inspect the sample',b'External destination removed']
    bad=[]
    for p in sorted(base.rglob('*')):
        if p.is_symlink():bad.append(p);continue
        if not p.is_file():continue
        if digest(p) in fixtures or (p.suffix in ('.js','.html','.css','.json') and any(n in p.read_bytes() for n in needles)):bad.append(p)
    if bad:
        print('Replace test assets, copy or destinations:',len(bad),file=sys.stderr)
        for p in bad[:16]:print(p.relative_to(base),file=sys.stderr)
        raise SystemExit(1)
    print('No known fixtures detected. Review remaining copy, bundles, outgoing links and media manually.')
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('action',choices=['list','verify','copy','check-site'])
    ap.add_argument('args',nargs='*')
    o=ap.parse_args()
    if o.action=='list':
        for k,v in index.items():print(k,', '.join(v['entries']))
    elif o.action=='verify':
        for name in o.args or list(index):
            if name not in index:ap.error('Unknown source '+name)
            verify(name,sources/name)
    elif o.action=='copy':
        if len(o.args)!=2 or o.args[0] not in index:ap.error('copy NAME NEW_DIRECTORY')
        name,path=o.args;dest=Path(path).resolve()
        if dest.exists() or dest.is_relative_to(root):ap.error('Use a new directory outside the skill')
        verify(name,sources/name)
        for rel in index[name]['files']:
            p=dest/rel;p.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(sources/name/rel,p)
        verify(name,dest)
    else:
        if len(o.args)!=1:ap.error('check-site SITE_DIRECTORY')
        release(Path(o.args[0]).resolve())
