"""Local inventory and review gates. No network or browser access. Python 3.10+."""
import sys,hashlib,json,shutil,subprocess,re
from pathlib import Path
def check(test,msg):
    if not test:raise ValueError(msg)
def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1048576),b''):h.update(b)
    return h.hexdigest()
def inside(base,n):
    p=(base/n).resolve()
    check(p.is_relative_to(base) and p.is_file() and p.stat().st_size,n)
    return p
def picture(p):
    from PIL import Image
    with Image.open(p) as im:
        im.verify()
    with Image.open(p) as im:
        im.load()
        return im.size
def scan(root,out):
    ext='png webp jpg jpeg tiff tif heic avif gif svg mp4 mov mkv m4v webm glb gltf blend stp step obj fbx usdz psd ai pdf docx pptx xlsx md'.split()
    rows=[]
    for p in sorted(root.rglob('*')):
        rel=p.relative_to(root)
        if not p.is_file() or any(part.startswith('.') or part in {'node_modules','__MACOSX'} for part in rel.parts) or not p.resolve().is_relative_to(root):continue
        typ=p.suffix[1:].lower()
        if typ not in ext:continue
        row=dict(file=str(rel),size=p.stat().st_size,sha256=digest(p))
        try:
            if typ in ext[:9]:row['pixels']=picture(p)
            if typ in ['mp4','mov','mkv','m4v','webm']:
                if not shutil.which('ffprobe'):row['inspect']='ffprobe unavailable'
                else:row['video']=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height,r_frame_rate:format=duration','-of','json',str(p)],stderr=subprocess.DEVNULL))
        except Exception as err:row['inspect']=type(err).__name__
        rows.append(row)
    check(rows,'No assets')
    with out.open('x') as f:json.dump(rows,f,ensure_ascii=False,indent=2)
    print(len(rows),'assets,',len(set(r['sha256'] for r in rows)),'distinct,',sum('inspect' in r for r in rows),'need inspection')
def review(root,step):
    plan=json.loads(inside(root,'evidence.json').read_text())
    keys=plan['required']
    check(keys and len(set(keys))==len(keys),'required shots')
    shots=plan['shots']
    check(set(keys)==set(shots),'missing or unplanned shot')
    for key in keys:
        row=shots[key]
        for field in ['claim','source','reference','takeaway','action','identity']:
            check(isinstance(row.get(field),str) and row[field].strip() and row[field].strip().lower() not in ['todo','tbd','待定'],key+' '+field)
        check(row['reference'].startswith(('https://','http://','local:')),key+' reference')
        ref=inside(root,row['capture']);picture(ref)
        if step=='research':continue
        output=inside(root,row['output'])
        check(digest(output)!=digest(ref),key+' unmodified reference')
        check(row['kind'] in ['photo','video','generated','render','interactive','glb'],key+' provenance')
        check(row['checked'] is True and row['review'].strip(),key+' visual review')
        if row['kind'] in ['photo','generated','render']:picture(output)
        if row['kind']=='generated':check(row['prompt'].strip() and row['tool'].strip(),key+' prompt')
        if row['kind']=='glb':check(row['motion'].strip(),key+' animation evidence')
        if row['kind']=='glb' and row.get('audit'):
            a=json.loads(inside(root,row['audit']).read_text())
            check(a['sha256']==digest(output) and a['dimension_pass'] and (not a['review_intersections'] or row.get('contact_review')),key+' geometry')
    print(step,len(keys),'records checked. Inspect pixels and evidence separately.')
def verify(root,reviewed):
    brief=json.loads(inside(root,'brief.json').read_text())
    if reviewed:
        check(not brief.get('sample') and not any((p.name=='study.glb' or 'data-example="1"' in p.read_text(errors='ignore')) for p in reviewed.glob('*.html')),'demo')
        demo=Path(__file__).resolve().parents[1]/'assets/demo'
        forbidden={digest(p) for p in demo.iterdir() if p.is_file()}
        for f in reviewed.rglob('*'):
            if not f.is_file():continue
            check(not f.is_symlink() and f.resolve().is_relative_to(reviewed) and not f.name.startswith('.') and f.suffix.lower() in '.html .js .css .webp .jpg .jpeg .png .avif .mp4 .webm .glb .woff2 .txt .svg .ico'.split(),'review file '+f.name)
            check(digest(f) not in forbidden,'demo '+f.name)
            if f.suffix in ('.html','.css','.js'):
                s=f.read_text()
                check(not re.search(r'/Users/|/Volumes/|file:///|TONE / 01|study\.glb',s,re.I),'source residue '+f.name)
                if f.suffix=='.html':
                    for link in re.findall(r'(?:src|href|srcset|poster|data-model|data-src)="([^"]+)"',s):
                        if link.startswith(('https://','#','mailto:','tel:')):continue
                        inside(reviewed,link.split('#')[0].split('?')[0])
        check((reviewed/'index.html').exists(),'missing site')
        print('No known starter assets or broken local HTML file references detected. Manual brand and rights check still required.')
def compare(path):
    data=json.loads(path.read_text())
    check(data,'No measurements')
    for row in data:
        w,h=row['viewport'];a=row['target'];b=row['actual']
        check(len(a)==len(b)==6,'x y width height font progress')
        dif=[abs(x-y) for x,y in zip(a,b)]
        limit=row.get('limits',[w*.025,h*.025,w*.04,h*.04,max(2,a[4]*.06),.04])
        check(len(limit)==6 and all(d<=l for d,l in zip(dif,limit)),row['shot']+' outside tolerance '+str(dif))
    print(len(data),'landmark comparisons passed, not a visual verdict')
if __name__=='__main__':
    cmd=sys.argv[1];root=Path(sys.argv[2]).resolve()
    if cmd=='scan':scan(root,Path(sys.argv[3]))
    elif cmd in ['research','produce']:review(root,cmd)
    elif cmd=='site':verify(root,Path(sys.argv[3]).resolve())
    elif cmd=='compare':compare(root)
    else:raise SystemExit('scan | research | produce | site | compare')
