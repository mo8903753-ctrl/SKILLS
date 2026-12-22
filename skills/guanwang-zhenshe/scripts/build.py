"""Generate an editable, independent site from one asset directory. Never publish source material."""
import sys,shutil,json,re,html
from pathlib import Path
from urllib.parse import urlsplit
S=Path(__file__).resolve().parents[1]
src,out=map(lambda p:Path(p).resolve(),sys.argv[1:3])
d=json.loads((src/'brief.json').read_text())
mode=d['mode'] if len(sys.argv)<4 else sys.argv[3]
if mode not in ('film','step','gallery'):raise ValueError(mode)
if out.exists():raise SystemExit('Use a fresh output directory')
if out.is_relative_to(src) or out.is_relative_to(S):raise ValueError('Keep builds outside sources')
def e(v):return html.escape(str(v),quote=True)
assert re.fullmatch('#[0-9a-fA-F]{6}',d['accent'])
L={k:e(v) for k,v in d['labels'].items()}
A=d['scenes'];G=d['gallery'];V=d['variants'];C=d.get('chapters',[])
if len(A)!=6 or not V or len(G)<2 or (mode=='gallery' and len(C)!=12):raise ValueError('Check scenes / gallery / variants / chapters')
files={}
def asset(key,exts='webp jpg jpeg avif png'):
    if not isinstance(key,str) or not re.fullmatch(r'[\w.-]+',key) or key.split('.')[-1].lower() not in exts.split():raise ValueError(key)
    path=(src/key).resolve()
    if not path.is_relative_to(src) or not path.is_file() or not path.stat().st_size:raise ValueError(key)
    files[key]=path
    return 'm/'+key
def pic(k,alt='',cls='',eager=False):
    opt='fetchpriority="high"' if eager else 'decoding="async"'
    narrow=d.get('portrait',{}).get(k,k)
    image=f'<picture class="{cls}"><source media="(max-aspect-ratio:1/1)" srcset="{asset(narrow)}"><img {opt} alt="{e(alt)}" src="{asset(k)}"></picture>'
    if k in d.get('movies',{}):
        m=d['movies'][k]
        return f'<div class="movie {cls}">{image}<video playsinline muted loop preload="none" poster="{asset(k)}"><source media="(max-aspect-ratio:1/1)" src="{asset(m[-1],"mp4 webm")}"><source src="{asset(m[0],"mp4 webm")}"></video></div>'
    return image
def model():
    if not d.get('model'):return pic(A[1][2],A[1][0])
    return f'<div class="object" data-track="{e(json.dumps(d.get('track',{}),ensure_ascii=False))}">{pic(A[1][2],A[1][0])}<canvas tabindex="0" role="img" aria-label="{L["rotate"]}" data-turn="{float(d["drag"])}" data-model="{asset(d["model"],"glb")}"></canvas><small>{L["rotate"]}</small></div>'
def copy(pair,tag='h2'):
    return f'<div class="copy"><{tag}>{e(pair[0])}</{tag}><p>{e(pair[1])}</p></div>'
def facts(key):
    return ''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q,a in d[key])
def choice():
    opts=''
    for i,(name,img,*extra) in enumerate(V):
        url=extra[0] if extra else ''
        if url and (urlsplit(url).scheme!='https' or not urlsplit(url).hostname or urlsplit(url).username or not L.get('buy')):raise ValueError('Verify product URL and label')
        opts+=f'<button class="pick" data-src="{asset(img)}" data-url="{e(url)}" aria-pressed="{str(i==0).lower()}">{e(name)}</button>'
    return f'<div class="choose"><button class="zoom" aria-label="{L["details"]}"><img src="{asset(V[0][1])}" alt="{e(V[0][0])}"></button><div>{opts}<a class="buy" hidden>{L.get("buy","")}</a></div></div>'
def footer():
    return f'<footer><a href="#top">{L["back"]} ↑</a><span>{e(d["footer"])}</span></footer>'
def draw_home():
    slides=''
    for i,s in enumerate(A):
        image=model() if i==1 else pic(s[2],s[0],eager=i==0)
        slides+=f'<article class="shot s{i}">{image}{copy(s,"h1" if i==0 else "h2")}</article>'
    return f'<div class="passage"><div class="frame">{slides}<div class="sequence"></div></div></div><section class="selection" id="choose"><h2>{L["choose"]}</h2>{choice()}<a href="product.html">{L["details"]} →</a></section>'+footer()
def draw_detail():
    belt=''.join(f'<section class="panel">{pic(s[2],s[0])}{copy(s)}</section>' for s in A[2:])
    return f"""<div class="reel"><div class="frame">
    <section class="opening">{pic(A[0][2],A[0][0],eager=True)}<h1>{e(d["title"])}</h1></section>
    <section class="statement"><h2>{e(A[1][0])}<span class="dot"></span></h2></section>
    <div class="strip">{belt}</div>
    <section class="finale">{model()}{copy(A[5])}</section></div></div>
    <section class="story">{pic(A[4][2])}{copy(A[4])}</section>
    <section class="selection" id="choose"><h2>{L["choose"]}</h2>{choice()}</section>
    <section class="info" id="specs"><h2>{L["more"]}</h2>{facts("specs")}</section>
    <section class="info" id="faq"><h2>{L["faq"]}</h2>{facts("faq")}</section>"""+footer()
ids="home material compare color craft profile art ideas included specs choose support".split()
def gallery():
    sections=''
    for i,(id,c) in enumerate(zip(ids,C)):
        visual=''
        heading=copy(c,'h1' if i==0 else 'h2')
        if i==0:
            visual=pic(A[0][2],eager=True)+''.join(f'<div class="fold {k}" aria-hidden="true">{heading}</div>' for k in ['left','right'])
        elif i==1:visual='<div class="ribbon">'+''.join(pic(s[2]) for s in A[2:])+'</div>'
        elif i==2:visual=f'<div class="split">{pic(G[0])}{pic(G[1],"","over")}<input type="range" min="0" max="100" value="50" aria-label="{L["compare"]}"></div>'
        elif i==4:visual=model()
        elif i==6:visual='<div class="wall"><div>'+''.join(pic(k) for k in G)+'</div></div>'
        elif i==7:visual='<div class="fan">'+''.join(pic(k) for k in G[:3])+'</div>'
        elif i==9:visual='<div class="rows" data-lenis-prevent>'+facts('specs')+'</div>'
        elif i==10:visual=choice()
        elif i==11:visual='<div class="rows" data-lenis-prevent>'+facts('faq')+'</div>'
        else:visual=pic(A[{3:3,5:5,8:2}[i]][2])
        sections+=f'<section class="chapter" id="{id}">{heading}{visual}</section>'
    return f'<div class="exhibition"><div class="stage">{sections}</div></div>'+footer()
def page(kind,content):
    target='product.html' if kind=='home' else '#choose'
    links=[('index.html',L['home'])]
    if mode=='gallery':links.extend(('#'+k,e(C[i][0])) for i,k in enumerate(ids[1:],1))
    else:links.extend([('product.html',L['details']),('product.html#specs',L['more']),('product.html#faq',L['faq'])])
    nav=''.join(f'<a href="{t}">{label}</a>' for t,label in links)
    pause=f'<button class="pause" aria-label="{L["video"]}">Ⅱ</button>' if d.get('movies') else ''
    return f"""<!doctype html><html lang="{e(d["lang"])}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>{e(d["brand"])} · {e(d["title"])}</title><link rel="stylesheet" href="site.css">
<body id="top" class="{kind} {mode}" style="--accent:{d["accent"]}" data-example="{int(bool(d.get("sample")))}">
<header><a href="index.html">{e(d["brand"])}</a>{pause}<button class="nav">{L["menu"]}</button><a href="{target}">{L["details" if kind=="home" else "choose"]} ↗</a></header>
<dialog class="menu" data-lenis-prevent><button aria-label="{L["close"]}">×</button><nav>{nav}</nav></dialog>
<main>{content}</main>
<dialog class="viewer" data-lenis-prevent><button aria-label="{L["close"]}">×</button><img alt=""></dialog>
<script src="studio.js" defer></script><script src="lenis.min.js" defer></script><script src="model.js" defer></script><script src="site.js" defer></script></body></html>"""
pages={'index.html':page('poster',gallery())} if mode=='gallery' else {'index.html':page('home',draw_home()),'product.html':page('detail',draw_detail())}
shutil.copytree(S/'assets/runtime',out)
(out/'m').mkdir()
for k,p in files.items():shutil.copyfile(p,out/'m'/k)
for k,v in pages.items():(out/k).write_text(v,encoding='utf-8')
print(mode,len(files),'assets',*pages)
