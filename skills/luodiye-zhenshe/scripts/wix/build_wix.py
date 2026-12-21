"""Build local fixtures by default. --production requires explicit target and a complete media map."""
import argparse,html,json,hashlib,re,subprocess
from pathlib import Path
from datetime import datetime
from urllib.parse import urlparse

def require(test,message):
    if not test:
        raise SystemExit(message)

def https(url):
    u=urlparse(url)
    return u.scheme=='https' and u.hostname and not u.username and not u.password

def build(root,prod,check=False):
    if prod and (root.parent/'production.json').is_file() and root.name in ('A','B','C','final'):
        import sys
        subprocess.run([sys.executable, '-B', Path(__file__).resolve().parents[1]/'flow.py',
                        'produce-check'], cwd=root.parent, check=True)
    folder=root/('release' if prod else 'preview')
    if not check: folder.mkdir(exist_ok=True)
    if prod and not check:
        (folder/'plan.json').unlink(missing_ok=True)
    cfg=json.loads((root/'project.json').read_text())
    target=cfg['target']
    forms=target['forms']
    scenes=cfg['scenes']
    offer=cfg['offer']
    tag=cfg['tag']
    require(re.fullmatch(r'[a-z][a-z0-9]*-[a-z0-9-]+',tag),'Invalid tag')
    require(len(forms)==len(set(forms))==3 and all(re.fullmatch(r'[\w-]+',f) for f in forms),'Need three distinct form component IDs')
    require([s['slot'] for s in scenes if 'slot' in s]==[0,1,2] and scenes[0].get('slot')==0 and scenes[-1].get('slot')==2,'Check CTA order')
    require(''.join(dict.fromkeys(s['part'] for s in scenes))=='abcd' and sorted(s['part'] for s in scenes)==[s['part'] for s in scenes],'Need ordered parts a/b/c/d')
    require(scenes[0]['id']=='hero' and len(set(s['id'] for s in scenes))==len(scenes),'Check hero and scene IDs')
    require(offer['signup'].strip() and offer['button'].strip(),'Missing signup terms')
    if offer.get('end'): require(offer.get('launch'),'End requires launch')
    times=[]
    for key in ('launch','end'):
        if offer.get(key):
            dt=datetime.fromisoformat(offer[key].replace('Z','+00:00'))
            require(dt.tzinfo and https(offer['liveUrl' if key=='launch' else 'endedUrl']),'Date needs timezone and destination')
            times.append(dt)
    require(len(times)<2 or times[0]<times[1],'Invalid date order')
    rhythm=cfg.get('motionPlan')
    if rhythm is not None:
        pins=[s['id'] for s in scenes if s.get('motion')]
        require(pins and rhythm.get('pins')==pins and str(rhythm.get('reason') or '').strip(),
                'Mixed motion requires a documented reason and ordered pin IDs')
        require(set(rhythm.get('still',{}))=={s['id'] for s in scenes if not s.get('motion') and 'slot' not in s}
                and all(isinstance(v,str) and v.strip() for v in rhythm['still'].values()),
                'Account for each non-pinned feature')
    keys=set()
    for s in scenes:
        if s.get('motion'):
            require(s['motion'] in ('zoom','reveal','slide','iris','diagonal','window','scan','focus') and s.get('file'),'Unknown motion or missing media')
        require(s['title'].strip(),s['id']+' needs headline')
        if s.get('file'):
            require(s.get('alt'),'Missing alt for '+s['id'])
            if s['file'].lower().endswith(('.mp4','.webm')): require(s.get('poster'),'Video needs poster')
        keys.update(s[k] for k in ('file','poster') if s.get(k))
        keys.update(s.get('extraAssets',[]))
    require(keys,'No media')
    hashes={}
    for k in sorted(keys):
        p=(root/'assets'/k).resolve()
        require(p.is_relative_to((root/'assets').resolve()) and p.is_file() and p.stat().st_size,'Missing or invalid asset '+k)
        hashes[k]=hashlib.sha256(p.read_bytes()).hexdigest()
    if not check: (root/'media-map.template.json').write_text(json.dumps({k:{'sha256':v,'url':''} for k,v in hashes.items()},indent=2))
    urls={k:'../assets/'+k for k in hashes}
    if prod:
        require(cfg.get('demo') is False and not tag.startswith('demo-') and 'study.svg' not in keys,'Remove demo content')
        require(all(target.get(k) for k in ['site','page','table','popup']) and len(set(target['components']))==len(target['components'])==4 and all(target['components']),'Incomplete target')
        require(not set(forms).intersection(target['components']), 'Form and section IDs overlap')
        require([s['part'] for s in scenes if 'slot' in s]==['a','b','d'],'Expected CTA parts a/b/d')
        require(rhythm or sum(bool(s.get('motion')) for s in scenes)>=6,'Need six working pins')
        effects={s['motion'] for s in scenes if s.get('motion')}
        effects.update(s['accent'] for s in scenes if s.get('motion') and s.get('accent') in ('underline','tracking'))
        require(rhythm or len(effects)>=8,'Check motion variety')
        require(len(scenes)>=6 and cfg.get('reviewed') is True,'Review facts, visuals and media before release')
        mapping=json.loads((root/'media-map.production.json').read_text())
        for k,h in hashes.items():
            v=mapping.get(k,{})
            require(v.get('sha256')==h and https(v.get('url','')),'Missing/stale URL for '+k)
            urls[k]=v['url']
    # Never embed private evidence, editor settings or site identifiers.
    client={'tag':tag, 'scenes':[{k:s[k] for k in ('id','part','title','copy','slot','file','alt','motion','accent','poster') if k in s} for s in scenes],
            'offer':{k:offer.get(k,'') for k in ('signup','launch','end','liveUrl','endedUrl')}}
    client['target']={'forms':forms}
    js='(()=>{\n'
    for name,value in [('cfg',client),('urls',urls),('css',(root/'theme.css').read_text())]:
        js+='const '+name+'='+json.dumps(value)+';\n'
    js+=(root/'element.js').read_text()+'\n})();\n'
    subprocess.run(['node','--check','-'],input=js,text=True,check=True)
    if not check: (folder/(tag+'.js')).write_text(js)
    if prod:
        plan=dict(target=target,tag=tag,file=tag+'.js',sha256=hashlib.sha256(js.encode()).hexdigest(),media=len(keys))
        if check:
            require(plan==json.loads((folder/'plan.json').read_text()),'Release stale; rebuild and review')
            return
        (folder/'plan.json').write_text(json.dumps(plan,indent=2))
        return
    cadence=' data-planned-pins="'+str(len(rhythm['pins']))+'"' if rhythm else ''
    def host(part):
        controls=''
        for s in scenes:
            if 'slot' in s and part in ('all',s['part']):
                controls+=f"""<form id="{forms[s['slot']]}" data-mock onsubmit="event.preventDefault()"><input aria-label="Email" type="email" required placeholder="Email"><button>{html.escape(offer['button'])}</button></form>"""
        return f'<div class="host"><{tag} part="{part}"></{tag}>{controls}</div>'
    for page in ('index','host','host-split'):
        content=''.join(host(p) for p in 'abcd') if page=='host-split' else host('all')
        width='100%' if page=='index' else 'min(980px,100%)'
        (folder/(page+'.html')).write_text(f"""<!doctype html><html lang="{html.escape(cfg['lang'])}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(cfg['name'])} · Local preview</title>
<style>body{{margin:0}}.host{{width:{width};margin:auto;position:relative}}form{{position:absolute;left:0;top:0;z-index:5;display:flex;background:white;border-radius:40px;height:60px;padding:6px;box-sizing:border-box}}[hidden]{{display:none}}input,button{{font:16px sans-serif;border:none;background:transparent;padding:0 14px;border-radius:28px}}input{{flex:1;min-width:0}}button{{background:#d5450d;color:white}}</style>
<body{cadence} data-demo="{str(cfg['demo']).lower()}">{content}<script src="{tag}.js"></script></body></html>""")
    print('Local only:',folder,len(keys),'assets')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('project',type=Path)
    parser.add_argument('--production',action='store_true')
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    build(args.project.resolve(),args.production or args.check,args.check)
