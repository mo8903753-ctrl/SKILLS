"""V2 read-only inventory. Cache by relative path and content, keep video timecodes."""
import hashlib, json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps

src = Path(os.getenv("KS_RAW", "raw")).resolve(strict=True)
out = Path(os.getenv("KS_THUMBS", "work/thumbs")).resolve()
if not src.is_dir() or out.is_relative_to(src):
    sys.exit("Choose a source directory and a separate output outside it")
out.mkdir(parents=True, exist_ok=True)
meta = out / "meta.json"
old = {r['path']: r for r in json.loads(meta.read_text()) if isinstance(r, dict)} if meta.exists() else {}
videos = {'.mp4','.mov','.webm','.m4v','.avi','.mkv','.mts','.mxf'}
ff = shutil.which('ffmpeg')
if not ff:
    try:
        import imageio_ffmpeg
        ff = imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        pass

def run(args):
    return subprocess.run([ff,'-hide_banner','-nostdin',*args], capture_output=True, timeout=120)

def process(p):
    path = p.relative_to(src).as_posix()
    row = dict(path=path, status='error', frames=[])
    try:
        if p.is_symlink() or not p.is_file() or p.name in ('.DS_Store','Thumbs.db') or p.name.startswith('._'):
            return dict(row, status='excluded', reason='link, non-file or system metadata')
        h = hashlib.sha256()
        with p.open('rb') as f:
            for b in iter(lambda:f.read(1024*1024), b''):
                h.update(b)
        row.update(sha256=h.hexdigest(), bytes=p.stat().st_size)
        prev = old.get(path, {})
        if (prev.get('status')=='ok' and prev.get('sha256')==row['sha256']
                and prev.get('frames') and all((out / t['file']).is_file() for t in prev['frames'])):
            return prev
        prefix = hashlib.sha256((path+'\0'+h.hexdigest()).encode()).hexdigest()[:24]
        if p.suffix.lower() in videos:
            if not ff:
                raise ValueError('Install ffmpeg or imageio-ffmpeg')
            import re
            info = run(['-i',str(p)]).stderr.decode(errors='replace')
            m = re.search(r'Duration: (\d+):(\d+):([\d.]+)',info)
            if not m:
                raise ValueError('Unknown duration, review manually')
            a,b,c = map(float,m.groups())
            duration = 3600*a+60*b+c
            row.update(kind='video', seconds=duration)
            for i,fraction in enumerate((0,.33,.66,.9)):
                t = round(duration*fraction,3)
                name = f'{prefix}-{i}.jpg'
                r = run(['-y','-ss',str(t),'-i',str(p),'-frames:v','1','-vf',
                         'scale=1200:1200:force_original_aspect_ratio=decrease',str(out/name)])
                if r.returncode or not (out/name).is_file():
                    if duration<1 and i>=2 and row['frames']:
                        row.setdefault('warnings',[]).append(f'No frame at {t}s; review short clip')
                        continue
                    raise ValueError(f'No frame at {t}s')
                with Image.open(out/name) as im:
                    im.verify()
                row['frames'].append(dict(file=name, time=t))
        else:
            name = prefix + '.jpg'
            with Image.open(p) as im:
                row.update(kind='image', size=im.size, animated=getattr(im,'is_animated',False))
                im.draft('RGB',(1400,1400))
                thumb = ImageOps.exif_transpose(im).convert('RGB')
                thumb.thumbnail((1200,1200),Image.Resampling.LANCZOS)
                thumb.save(out/name,quality=86)
            row['frames'].append(dict(file=name))
        row['status']='ok'
    except Exception as e:
        row['reason']=str(e)
    return row

def fail(e):
    raise e
paths=[]
for root,dirs,files in os.walk(src, onerror=fail):
    paths.extend(Path(root)/n for n in files+ [n for n in dirs if (Path(root)/n).is_symlink()])
with ThreadPoolExecutor(max_workers=4) as pool:
    rows=list(pool.map(process, sorted(paths)))
tmp = meta.with_suffix('.tmp')
tmp.write_text(json.dumps(rows,ensure_ascii=False,indent=2))
tmp.replace(meta)
stats={s:sum(r['status']==s for r in rows) for s in ('ok','error','excluded')}
print('total',len(rows),stats)
sys.exit(1 if stats['error'] or not stats['ok'] else 0)
