#!/usr/bin/env python3
"""Local-only Kickstarter review ledger. All generation happens in the host."""
import sys,os,json,zlib,sqlite3,re,copy,shutil,base64,tempfile,webbrowser
from pathlib import Path as P
from datetime import datetime
from PIL import Image,ImageDraw
sys.dont_write_bytecode=True
SKILL=P(__file__).resolve().parents[1]
sys.path.insert(0,str(SKILL/'scripts'))
from ks_visual_rules import require,visual,digest,validate,inspect,clean,SIZES
AR=P('完整生产档案'); MEDIA=AR/'images'; DB=AR/'history.sqlite'
KINDS=('kv','benefits','bento','people','function','render','spec','price','photo','other')
DEMOS=['kv','benefits','bento','people']
GUIDES=['kv','benefits','bento','function','spec','render','price']
def stamp():return datetime.now().astimezone().isoformat(timespec='seconds')
def encode(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def read(p):return json.loads(P(p).read_text(encoding='utf8'))
def relative(p,base):return (P(base)/p).resolve()
def path(f):
    require(isinstance(f,str) and re.fullmatch('[a-f0-9]{64}[.](png|webp|jpg|gif|avif|bmp|tiff)',f),'未知图像编号')
    p=MEDIA/f;require(not p.is_symlink(),'媒体不允许软链接')
    return p
def put(file):
    p=P(file);info=visual(p);f=info['sha']+'.'+info['ext'];target=path(f)
    if not target.exists():
        target.parent.mkdir(exist_ok=True,parents=True)
        with tempfile.NamedTemporaryFile(dir=MEDIA,delete=False) as tmp:
            with open(p,'rb') as src:shutil.copyfileobj(src,tmp)
        os.replace(tmp.name,target)
    require(digest(target)==info['sha'],'存档内容变化')
    return f
def valid(f):
    p=path(f);require(p.is_file() and digest(p)==p.stem,'缺图或文件已变动 '+f[:12]);return str(p.resolve())
def media(s,f,base='.'):
    if f in s['product']['views']:return s['product']['views'][f]
    if re.fullmatch('[a-f0-9]{64}[.][a-z]+',f) and path(f).exists():valid(f);return f
    return put(relative(f,base))
def filepaths(x):
    if isinstance(x,str) and re.fullmatch('[a-f0-9]{64}[.][a-z]{3,4}',x):yield x
    elif isinstance(x,dict):
        for v in x.values():yield from filepaths(v)
    elif isinstance(x,list):
        for v in x:yield from filepaths(v)
def atomic(p,data):
    p=P(p);p.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile('w',encoding='utf8',dir=p.parent,delete=False) as f:
        f.write(data);f.flush();os.fsync(f.fileno())
    os.replace(f.name,p)
def connect():
    require(DB.is_file(),'请先初始化项目')
    db=sqlite3.connect(DB,timeout=20);db.execute('PRAGMA synchronous=FULL');return db
def state(db,rev=None):
    if rev is None:r=db.execute('select rev,data from history order by rev desc limit 1').fetchone()
    else:r=db.execute('select rev,data from history where rev=?',(int(rev),)).fetchone()
    require(r,'版本不存在');return r[0],json.loads(zlib.decompress(r[1]))
def snapshot(db,s,action):
    value=clean(s)
    v=db.execute('insert into history(at,action,data) values(?,?,?)',(stamp(),action,zlib.compress(encode(value).encode(),3))).lastrowid
    db.commit()
    db.execute('begin immediate');latest,live=state(db)
    atomic(AR/'current.json',encode({'rev':latest,'project':live}));db.commit()
    return v
def newtask(key,block,ref,kind,**more):
    return dict(key=key,block=block,kind=kind,ref=ref,stage='first',parts=[dict(label='整图',history=[],accepted=None)],epoch=0,round=0,done=False,skip='',annotations=[],**more)
def project(spec,base):
    cfg=clean(spec);prod=cfg['product'];require(prod.get('name') and prod.get('views') and prod.get('locks'),'缺产品名、视角或外观档案')
    prod['views']={k:put(relative(f,base)) for k,f in prod['views'].items()}
    s=dict(product=prod,blocks=[],tasks={},gate='pilot',themes=[],style='',selections={},approved={},rankings={},similar=[],notes=[],confirm={},active=None,guide=[],review='')
    for row in cfg['blocks']:
        n=row['id'];require(re.fullmatch('[A-Za-z0-9_]+',n) and not any(b['id']==n for b in s['blocks']),'重复或非法板块编号')
        require(row['kind'] in KINDS and row['name'] and row['goal'] and len(row['refs'])==4,'每块须有用途、类型与四个参考')
        b={k:row.get(k,'') for k in ['id','name','kind','goal','note','group','origin','diversity']};b.update(pilot=bool(row.get('pilot')),routes=[]);s['blocks'].append(b)
        for ix,r in enumerate(row['refs']):
            key=n+'ABCD'[ix];ref=reference(s,r,base)
            require(key not in s['tasks'],'重复编号')
            b['routes'].append(key);s['tasks'][key]=newtask(key,n,ref,b['kind'])
        distinct_refs(s,b)
    require(s['blocks'],'没有板块')
    pilots=[b['kind'] for b in s['blocks'] if b['pilot']]
    require(sorted(pilots)==sorted(DEMOS),'完整生产需标记 KV、四大权益、Bento 和人像各一个试验板块')
    return s
def distinct_refs(s,block):
    files={s['tasks'][key]['ref']['file'] for key in block['routes']}
    require(len(block['routes'])==len(files)==4,'同一板块须有四张不同主图，不能重复计数 '+block['id'])
def reference(s,r,base):
    require(r.get('source') and r.get('why') and r.get('fit','same') in ('same','analogous'),'主图缺来源或任务匹配理由')
    require(not re.search('(?i)(token|sig|secret|key|auth|signature)=',r['source']),'只登记无凭据的公开来源')
    f=media(s,r['file'],base);require(f not in s['product']['views'].values(),'产品图不能冒充场景')
    return dict(file=f,**{k:r.get(k,'') for k in ['name','title','source','why','origin','index']})
def init(cfg):
    require(not DB.exists(),'目标已初始化，请续作')
    s=project(read(cfg),P(cfg).resolve().parent);db=sqlite3.connect(DB)
    db.execute('create table history(rev integer primary key autoincrement,at text,action text,data blob)')
    snapshot(db,s,'初始化');db.close()
    atomic(AR/'plan.json',encode({'product':s['product'],'blocks':s['blocks'],'refs':{k:t['ref'] for k,t in s['tasks'].items()}}))
def loadmap(src,cfg,target):
    raw=P(src).read_text(encoding='utf-8-sig').strip();require(raw.startswith(('window.MAP=','{')),'须为严格 JSON 或对照页数据')
    data=json.loads(raw.removeprefix('window.MAP=').rstrip(';'));opt=read(cfg)
    views=opt['product']['views'];opt['product']['views']={k:str(relative(f,P(cfg).resolve().parent)) for k,f in views.items()}
    opt['blocks']=[]
    for row in data['sections']:
        if row['n']=='T':continue
        n=row['n'];kind=opt['kinds'][n]
        r=dict(id=n,name=row['name'],kind=kind,goal=row['goal'],note=row.get('note',''),origin=row.get('origin',''),group=row.get('group',''),pilot=n in opt['pilot'],refs=[])
        for a in row['pics']:
            x=data['projects'][a['id']]
            r['refs'].append(dict(name=x['name'],file=str(relative(a['src'],P(src).resolve().parent)),source=x['url'],index=a['key'],origin=x.get('source','ks'),why=a['why'],title=a['title'],fit=a.get('fit','same')))
        opt['blocks'].append(r)
    atomic(target,encode(clean(opt)))
def getblock(s,n):return next(b for b in s['blocks'] if b['id']==n)
def allpass(s,k):
    t=s['tasks'][k];return t['done'] and not t['skip'] and all(p['accepted'] is not None for p in t['parts'])
def accepted(p):return p['history'][p['accepted']] if p['accepted'] is not None else None
def pending(p):return p['history'] and p['history'][-1]['status']=='review'
def eligible(s,k):
    if not allpass(s,k):return False
    return all(p['brief'].get('status','ready')=='ready' and not pending(p) for p in s['tasks'][k]['parts'])
def gate(s,t):
    if t['stage']=='first':
        b=getblock(s,t['block'])
        require(s['gate']=='bulk' or (s['gate']=='pilot' and b['pilot']),'尚未确认试验板块或首轮已结束')
        if s['gate']=='bulk' and not b['pilot']:
            for prior in s['blocks']:
                if prior==b:break
                if not prior['pilot']:require(prior['id'] in s['rankings'],'先逐块验收 '+prior['id'])
    elif t['stage']=='sample':require(s['gate']=='samples','样稿阶段未开启')
    elif t['stage']=='style':require(s['gate']=='style','尚未选定风格')
def editable(s,t):
    gate(s,t);require(not t['done'],'已归档，请开启独立修改轮')
def part(t,i):
    require(isinstance(i,int) and 1<=i<=len(t['parts']),'分图编号错误');return t['parts'][i-1]
def capacity(b,root='.',master=False,limit=5):
    people=b.get('people',[])
    count=b.get('visible_faces')
    problems=[]
    if type(count) is not int or count<0:problems.append('尚未核定可辨人物数量')
    if len(people)!=count:problems.append('真人资料缺失或角色数不符')
    if len({m.get('role') for m in people})!=len(people):problems.append('每名角色必须有独立位置')
    paths=[m.get('file','') for m in people]
    for f in set(paths):
        matches=[m for m in people if m.get('file')==f]
        if len(matches)>1:
            positions={str(m.get('person_at','')).strip() for m in matches}
            if '' in positions or len(positions)!=len(matches):problems.append('多人原照须用 person_at 分别指明不同人物')
        if not f or not ((MEDIA/f).is_file() or relative(f,root).is_file()):problems.append('人像原件缺失')
    if not b.get('views'):problems.append('缺本品视角')
    total=2+int(master)+len(set(paths))+max(0,(count or 0)-len(people))
    if total>limit:problems.append('输入超过上限。用真实多人原照逐人绑定，或在支持更多输入的工具中设置实际容量')
    return dict(people=count,assigned=len(people),essential=total,remaining=limit-total,issues=problems)
def bind(s,t,req,base):
    editable(s,t)
    require(t['stage'] in ('first','manual') and not any(p['history'] for p in t['parts']),'已有结果不能覆盖配置')
    rows=req['parts'];require(rows,'至少一张图')
    if t['kind']=='bento':require(len(rows)==1,'Bento 首轮整张生成')
    out=[]
    for b in rows:
        validate(b)
        require(b.get('status') in ('ready','temporary','inferred','placeholder'),'标注资料状态')
        require(b.get('scene') in ('photo','photo_ui','design','render'),'声明摄影或设计类型')
        require(len(b.get('people',[]))==b['visible_faces'],'每个可辨角色单独真人参考')
        for m in b.get('people',[]):
            require(m['source'] and m['role'] and m.get('ordinary_adult') is True,'模特需注明来源、角色和内部试样适用性');m['file']=media(s,m['file'],base)
        require(all(m['file']!=t['ref']['file'] and m['file'] not in s['product']['views'].values() for m in b.get('people',[])),'竞品及产品图不能充当真人身份照')
        b['views']=[media(s,f,base) for f in b.get('views',[])]
        require(b['views'] and b['views'][0] in s['product']['views'].values(),'指定本品主视角')
        b['extras']=[media(s,f,base) for f in b.get('extras',[])]
        check=capacity(b,master=bool(out),limit=s['product'].get('reference_limit',5));require(not check['issues'],' · '.join(check['issues']))
        frame=b.get('frame',0);require(type(frame) is int and 0<=frame<visual(path(t['ref']['file']))['frames'],'对应帧无效')
        if t['kind']=='bento':require(b.get('cells') and len(set(b['cells']))==len(b['cells']),'逐格命名')
        out.append(dict(label=b['label'],history=[],brief=b,accepted=None))
    t['parts']=out
def still(f,idx=0):
    src=valid(f)
    with Image.open(src) as im:
        if im.format in ('JPEG','PNG','WEBP') and not getattr(im,'is_animated',False):return f
        im.seek(idx)
        with tempfile.TemporaryDirectory() as folder:
            q=P(folder)/'input.png';im.convert('RGBA').save(q);return put(q)
def regions(regs):
    require(isinstance(regs,list) and len(regs)<=128,'标记数量异常')
    for r in regs:
        require(r.get('mode') in ('edit','protect') and r.get('shape') in ('rect','brush'),'标记类型错误')
        pts=r.get('points',[])
        require(len(pts)==2 if r['shape']=='rect' else 1<=len(pts)<=16000,'标记坐标错误')
        require(all(len(p)==2 and all(isinstance(x,(int,float)) and 0<=x<=1 for x in p) for p in pts),'坐标越界')
        require(0<r.get('size',.02)<=1,'笔宽错误')
def effective(regs,w,h):
    # Review mask only. It never touches generated content.
    regions(regs);mask=Image.new('L',(w,h),0 if any(r['mode']=='edit' for r in regs) else 255);draw=ImageDraw.Draw(mask)
    for r in sorted(regs,key=lambda r:r['mode']=='protect'):
        v=0 if r['mode']=='protect' else 255
        pts=[(min(w-1,int(x*w)),min(h-1,int(y*h))) for x,y in r['points']]
        if r['shape']=='rect':
            x,y=zip(*pts);draw.rectangle((min(x),min(y),max(x),max(y)),fill=v)
        else:
            d=max(1,round(r.get('size',.02)*w));draw.line(pts,fill=v,width=d,joint='curve')
            for x,y in [pts[0],pts[-1]]:draw.ellipse((x-d//2,y-d//2,x+d//2,y+d//2),fill=v)
    return mask
def used(p,t):
    return [a for a in p['history'] if a['round']==t['round'] and a['epoch']==t['epoch']]
def preflight(s,t,i,req):
    editable(s,t);p=part(t,i)
    require(not pending(p) and 'brief' in p,'先验收待审结果或绑定资料')
    require(p['accepted'] is None or t['stage']=='manual','本分图已通过')
    b=p['brief'];validate(b);limit=s['product'].get('reference_limit',5)
    base=t.get('base');refs=[];guide=t.get('master');last=used(p,t);cells=req.get('cells',[])
    if t['stage']=='first':
        distinct_refs(s,getblock(s,t['block']))
        if i>1:
            master=accepted(part(t,1));require(master,'先通过同套首张');guide=master['file']
        if cells:
            require(t['kind']=='bento' and set(cells)<=set(b['cells']) and last and req.get('repair') is not None,'Bento 需先整图再局改')
            for c in cells:require(sum(c in v['cells'] for v in last)<3,'该格已经修复三次')
        if t['kind']=='bento' and last and req.get('repair') is not None:
            require(cells,'Bento 局改应标记所有受影响格子')
        require(len(last)<4 or cells,'本方向常规次数已满')
    else:require(len(last)<4,'本轮已达四次')
    if req.get('repair') is not None:
        j=req['repair'];require(type(j) is int and 0<=j<len(p['history']),'局改底稿无效')
        a=p['history'][j];require(a in last and a['file'] and a.get('repairable'),'不可从漂移稿或其他轮次继续');base=a['file']
    if base:refs.append(base)
    if t['stage'] in ('first','manual'):
        refs.append(still(t['ref']['file'],b.get('frame',0)))
        if guide:refs.append(guide)
        refs.extend(m['file'] for m in b.get('people',[]))
        refs.extend(b['views'][:1])
        if t['stage']=='manual':
            extra=t['feedback'];rr=extra.get('regions',[])
            if rr:
                with Image.open(valid(base)) as im:
                    mask=effective(rr,*im.size)
                    require(mask.getbbox(),'修改范围全部在保护区内')
                    with tempfile.TemporaryDirectory() as folder:
                        q=P(folder)/'mask.png';mask.save(q);refs.append(put(q))
            refs.extend(extra.get('refs',[]));refs.extend(r['ref'] for r in rr if r.get('ref'))
        essential=list(dict.fromkeys(refs))
        if len(essential)>limit:
            require(base and req.get('local_only') and req.get('preserve_identity') and not req.get('face_change'),'需分开处理区域或减少可选参考')
            essential=list(dict.fromkeys([base,*b['views'][:1]]+[v for v in essential if v not in [guide,still(t['ref']['file'],b.get('frame',0)),*[m['file'] for m in b.get('people',[])]]]))
        require(len(essential)<=limit,'分开处理互不相关参考')
        refs=list(dict.fromkeys(essential+b['extras']+b['views'][1:]))[:limit]
    else:
        require(b['scene']!='photo','纯摄影禁止二次统一')
        refs.extend([guide] if guide else [])
        refs.extend(b['views'][:1])
    if last:require(req.get('change','').strip(),'重试须写明具体问题')
    inputs=list(dict.fromkeys(still(f) for f in refs))
    require(1<=len(inputs)<=limit,'参考数量不合适')
    return dict(key=t['key'],part=i,round=t['round'],epoch=t['epoch'],change=req.get('change','首轮'),cells=cells,inputs=inputs,ref=t['ref'],at=stamp())
def validate_review(p,t,r):
    a=p['history'][-1]
    require(a['status']=='review' and r['status'] in ('pass','fail'),'只能审核未定稿')
    require(r.get('note','').strip() and 0<=int(r['score'])<=100,'填写评分与原因')
    if r['status']=='pass':
        require(a.get('file'),'无图不能通过')
        inspect(p['brief'],r,a['width'])
        if t['stage'] in ('sample','style','manual'):
            require(r.get('unchanged') is True,'确认保护区域与未要求修改的内容未变')
            with Image.open(valid(t['base'])) as im:
                require(abs(im.width*a['height']-im.height*a['width'])<=max(im.width,im.height,a['width'],a['height']),'局改改变画幅')
        if t['stage']=='first' and t['kind']=='bento':
            require(set(r.get('cells_ok',[]))==set(p['brief']['cells']),'逐格验收未完成')
        p['accepted']=len(p['history'])-1
    a.update({k:r[k] for k in ['status','note','score','repairable','checks','readback','cells_ok','reviewed','parts_unchanged','detail_checked','unchanged'] if k in r})
    a['score']=int(a['score'])
    if t['stage']=='manual':t['recommendation']=a['note']
    if all(accepted(q) for q in t['parts']):t['done']=True
    elif t['stage']!='first' and len(used(p,t))>=4:t['done']=True
def newstyle(s,k,stage,base,guide,changes,source,idx,theme):
    require(k not in s['tasks'],'已有版本')
    src=s['tasks'][source];b=part(src,idx)['brief']
    require(b['scene']!='photo' and changes,'禁止修改纯实景')
    allowed={'背景色','重点色','字体','圆角','图标','排版','按钮','气泡','字幕','标注','UI'}
    if b['scene']=='photo_ui':allowed={'图标','按钮','气泡','字幕','标注','UI'}
    require(set(changes)<=allowed,'样式修改越界')
    t=newtask(k,src['block'],src['ref'],src['kind']);t.update(stage=stage,base=base,master=guide,source=source,target=idx,changes=changes,theme=theme)
    t['parts'][0]['brief']=copy.deepcopy(b);s['tasks'][k]=t
def best_failed(p):
    return max((a for a in p['history'] if a.get('file') and a['status']=='fail'),key=lambda a:a['score'],default=None)
def pick(t,p):
    return accepted(p) or best_failed(p)
def row_files(s,key):
    t=s['tasks'][key];files=[]
    for p in t['parts']:
        a=pick(t,p);files.append(a['file'] if a else None)
    return files
def default_score(s,k):
    t=s['tasks'][k];return (allpass(s,k),sum((pick(t,p) or {}).get('score',0) for p in t['parts'])/len(t['parts']))
def options(s,n):
    keys=getblock(s,n)['routes']
    if any(allpass(s,k) for k in keys):keys=[k for k in keys if allpass(s,k)]
    else:keys=[k for k in keys if any(row_files(s,k))]
    return sorted(keys,key=lambda k:default_score(s,k),reverse=True)
def lose_review(s,n):
    s['approved'].pop(n,None);s['confirm'].pop(n,None);s['review']=''
def rank(s,n,r):
    b=getblock(s,n);require(all(s['tasks'][k]['done'] for k in b['routes']),'尚未完成四个候选方向')
    require(r.get('reason','').strip() and r.get('rhythm','').strip(),'填写推荐原因和跨板块检查')
    ok=options(s,n);order=r.get('order') or ok
    require(sorted(order)==sorted(ok),'推荐须覆盖所有合格方向，无合格才可用失败稿')
    require(s['gate'] in ('pilot','bulk') and n not in s['rankings'],'不可覆盖已推荐的选择')
    s['rankings'][n]=dict(reason=r['reason'],rhythm=r['rhythm'],order=order)
    s['selections'][n]=(order+[order[0]])[:2] if order else [None,None]
    lose_review(s,n)
def resume(s):
    items=[];issues=[]
    for f in sorted(set(filepaths(s))):
        try:valid(f)
        except (OSError,ValueError):issues.append(f)
    if s['active']:items.append(dict(action='reconcile',**s['active']))
    for k,t in s['tasks'].items():
        if t['done']:continue
        if any(pending(p) for p in t['parts']):
            items.append(dict(action='review',key=k,part=next(i for i,p in enumerate(t['parts'],1) if pending(p))));continue
        try:gate(s,t)
        except ValueError:continue
        for i,p in enumerate(t['parts'],1):
            if accepted(p):continue
            hist=used(p,t)
            act='bind' if 'brief' not in p else 'generate'
            if len(hist)>=4:
                if t['stage']=='first':act='replace' if t['epoch']==0 else 'exhaust'
                if t['kind']=='bento' and t['stage']=='first' and any(sum(c in a['cells'] for a in hist)<3 for c in p['brief']['cells']):act='check_cells_or_'+act
            items.append(dict(key=k,part=i,action=act,attempts=len(hist)));break
    for b in s['blocks']:
        if all(s['tasks'][k]['done'] for k in b['routes']) and b['id'] not in s['rankings']:items.append(dict(action='rank',block=b['id'],order=options(s,b['id'])))
    return dict(stage=s['gate'],problems=issues,queue=items,marked=[x['id'] for x in s['notes'] if x.get('queue') and not x.get('started')],waiting_user=[k for k,t in s['tasks'].items() if t['stage']=='manual' and t['done'] and not t.get('decision')])
def confirmed(s):return all(b['id'] in s['rankings'] and (s['confirm'].get(b['id']) or not options(s,b['id'])) for b in s['blocks'])
def styles(s,req):
    require(not any(t['stage']=='manual' and not t.get('decision') for t in s['tasks'].values()),'先处理待确认的人工修改')
    require(s['gate']=='bulk' and confirmed(s) and s['review'],'须先确认两套选图和整页复核')
    brands=req['brand'];require(all(brands.get(k) for k in ('colors','font','direction')),'缺用户品牌约束')
    themes=req['themes'];require(len(themes)==len(set(themes))==3 and all(themes),'需三种不同风格')
    bases=req['bases'];require(set(bases)==set(GUIDES),'七类样稿不齐')
    for category in GUIDES:
        key,i=bases[category]
        t=s['tasks'][key]
        require(allpass(s,key) and key in s['selections'][t['block']] and t['kind']==category,'需要本类已选合格图 '+category)
        p=part(t,i)
        for j,theme in enumerate(themes,1):
            newstyle(s,'S'+str(j)+'-'+category,'sample',accepted(p)['file'],None,req['changes'][category],key,i,theme)
    s.update(brand=brands,themes=themes,gate='samples',bases=bases)
def unify(s,r):
    require(not any(t['stage']=='manual' and not t.get('decision') for t in s['tasks'].values()),'先处理待确认的人工修改')
    require(s['gate']=='samples' and r['theme'] in s['themes'],'等待用户选定风格')
    require(all(t['done'] for t in s['tasks'].values() if t['stage']=='sample'),'先完成 3 × 7 样稿')
    require(r.get('approved') is True and r.get('primary') and r.get('secondary'),'记录用户选择及两套局部风格')
    s.update(style=r['theme'],styles=[r['primary'],r['secondary']],gate='style',review='',approved={})
    j=s['themes'].index(r['theme'])+1
    for n,keys in s['selections'].items():
        for side,key in enumerate(keys):
            if not key or not allpass(s,key) or side and key==keys[0]:continue
            src=s['tasks'][key]
            for i,p in enumerate(src['parts'],1):
                if p['brief']['scene']=='photo':continue
                rule=r['rules'].get(key+'-'+str(i),r['rules'].get(src['kind']))
                require(rule,'缺风格配置 '+key)
                g='S'+str(j)+'-'+rule['guide']
                require(allpass(s,g),'样稿未通过 '+g)
                out='U'+str(side+1)+'-'+key+'-'+str(i)
                newstyle(s,out,'style',accepted(p)['file'],row_files(s,g)[0],rule['changes'],key,i,s['style'])
                s['tasks'][out]['side']=side
def display(s,n,side):
    keys=s['selections'].get(n,[None,None]);key=keys[side]
    if not key:return []
    if keys[0]==key:side=0
    t=s['tasks'][key];result=[]
    for i,p in enumerate(t['parts'],1):
        dst='U'+str(side+1)+'-'+key+'-'+str(i)
        actual=dst if dst in s['tasks'] and allpass(s,dst) else key
        target=s['tasks'][actual];pos=1 if actual!=key else i
        fp=pick(target,part(target,pos))
        result.append(dict(key=actual,part=pos,file=fp['file'] if fp else None,qualified=eligible(s,actual) and eligible(s,key),fallback=dst in s['tasks'] and actual!=dst))
    return result
def user_edit(s,op,r):
    n=r.get('block')
    if op=='select':
        require(n in s['rankings'] and s['gate'] in ('pilot','bulk'),'先推荐，风格已冻结时请恢复冻结前版本')
        avail=options(s,n);pair=r['pair']
        require(len(pair)==2 and set(pair)<=set(avail) and (pair[0]!=pair[1] or len(avail)==1),'有两套合格稿时不能重复选或选失败稿')
        s['selections'][n]=pair;lose_review(s,n)
    elif op=='pilot':
        require(s['gate']=='pilot' and all(b['id'] in s['rankings'] for b in s['blocks'] if b['pilot']),'试验板块未全部复核')
        s['gate']='bulk'
    elif op in ('confirm','approve'):
        final=op=='approve'
        require(s['gate']==('style' if final else 'bulk'),'当前阶段不适用')
        if final:require(s['review'] and all(t['done'] for t in s['tasks'].values() if t['stage']=='style'),'请先完成风格和整页复核')
        changed=0
        for k in ([n] if n else s['rankings']):
            require(k in s['rankings'],'未推荐此块')
            if not final:s['confirm'][k]=True;changed+=1;continue
            rows=[display(s,k,x) for x in (0,1)]
            if all(group and all(v['qualified'] for v in group) for group in rows):s['approved'][k]=rows;changed+=1
        require(changed,'无可确认项，失败或占位不可交付')
    elif op=='feedback':
        t=s['tasks'][r['key']];p=part(t,r['part']);f=r['file']
        require(any(a['file']==f for a in p['history']),'请选择实际生成版本')
        note=clean({x:r[x] for x in ('key','part','file','note','regions','refs','queue')})
        require(note['note'].strip() or note['regions'] or note['refs'],'缺少意见或标记')
        regions(note['regions'])
        for x in note['refs']+[a['ref'] for a in note['regions'] if a.get('ref')]:valid(x)
        note.update(id=len(s['notes'])+1,at=stamp());s['notes'].append(note)
    elif op=='decide':
        t=s['tasks'][r['key']];require(t['stage']=='manual' and t['done'] and not t.get('decision'),'不是待选人工版本')
        if r['accept']:
            require(allpass(s,t['key']),'失败稿不能替换')
            q=s['tasks'][t['source']];p=part(q,t['target']);old=pick(q,p)
            require(old and old['file']==t['base'],'原版本已发生变化，请重新比较')
            a=copy.deepcopy(accepted(t['parts'][0]));a.update(manual=t['key'],round=t['round'])
            p['history'].append(a);p['accepted']=len(p['history'])-1
            p['brief']=copy.deepcopy(t['parts'][0]['brief'])
            if q['stage']=='first':
                require(s['gate'] in ('bulk','pilot') or (s['gate']=='style' and p['brief']['scene']=='photo'),'已冻结首轮，请改最终图或回退至首轮')
                if q['block'] in s['rankings']:
                    opts=options(s,q['block']);prev=s['selections'][q['block']]
                    ordered=list(dict.fromkeys([v for v in prev if v in opts]+opts))
                    if ordered:s['selections'][q['block']]=(ordered+[ordered[0]])[:2]
                lose_review(s,q['block'])
            elif q['stage']=='style':lose_review(s,q['block'])
            else:require(s['gate']=='samples','母版已锁定')
        t['decision']='accepted' if r['accept'] else 'kept'
    else:raise ValueError('未知操作')
def change(s,op,r,base='.'):
    require(isinstance(r,dict),'需 JSON 对象');r=clean(r);k=r.get('key');i=r.get('part',1);t=s['tasks'].get(k)
    require(not s['active'] or op in ('finish','release'),'先核对已占用任务，禁止重复调用')
    if op=='readiness':
        require(s['gate']=='pilot' and all(not p['history'] for x in s['tasks'].values() for p in x['parts']),'只更新未生成的计划提示')
        require(all(k in [b['id'] for b in s['blocks'] if b['pilot']] and isinstance(x,str) for k,x in r['notes'].items()),'提示应对应试验板块')
        s['product']['preflight']=r['notes']
    elif op=='bind':
        require(t['stage']=='first','人工修订通过 manual 登记')
        bind(s,t,r,base)
    elif op=='start':
        require(not resume(s)['problems'],'归档缺图或文件已变化')
        active=preflight(s,t,i,r);s['active']=active
        return dict(**active,referenced_image_paths=[valid(f) for f in active['inputs']],brief=part(t,i)['brief'],feedback=t.get('feedback'),theme=t.get('theme'),changes=t.get('changes'))
    elif op in ('finish','release'):
        a=s['active'];require(a and (a['key'],a['part'])==(k,i),'与在途图不匹配')
        if op=='release':require(r.get('not_called') is True and r.get('reason'),'仅用于确认尚未调用')
        else:
            require(r.get('tool')=='image_gen' and r.get('mixed') is False,'只接受实际生图')
            fp=r.get('file');f=put(relative(fp,base)) if fp else None
            require(f or r.get('error'),'无图请记录原因')
            a.update(file=f,tool='image_gen',status='review' if f else 'error',note='' if f else r['error'])
            if f:
                info=visual(path(f));a.update(width=info['width'],height=info['height'])
            p=part(t,i);p['history'].append(a)
            if not f and len(used(p,t))>=4 and t['stage']!='first':t['done']=True
        s['active']=None
    elif op=='qa':
        p=part(t,i);a=p['history'][-1]
        if r.get('status')=='pass':
            f=a['file'];valid(f)
            require(f not in a['inputs'] and f not in s['product']['views'].values() and f not in {v['ref']['file'] for v in s['tasks'].values()},'输入原图不能算作成图')
            require(not any(y.get('file')==f and y['status']=='pass' for z in s['tasks'].values() for x in z['parts'] for y in x['history']),'不能重复计图')
        validate_review(p,t,r)
    elif op in ('replace','exhaust','skip'):
        editable(s,t);require(t['stage']=='first' and r.get('reason','').strip(),'需要具体原因')
        require(not any(pending(p) for p in t['parts']),'先审待定稿')
        p=part(t,i)
        if op=='skip':
            require(r.get('type') in ['core','evidence','missing'],'仅证据、关键资料或来源缺失可暂停')
            t.update(done=True,skip=r['reason'])
        else:
            require(len(used(p,t))>=4 and not accepted(p),'未到重试上限')
            if op=='exhaust':
                require(t['epoch']==1 or r.get('searched'),'先扩搜并更换一次主参考');t.update(done=True,exhausted=r['reason'])
            else:
                require(t['epoch']==0,'已更换一次')
                ref=reference(s,r['ref'],base);require(ref['file']!=t['ref']['file'],'请换新图')
                t.update(epoch=1,ref=ref,replacement=r['reason'])
                distinct_refs(s,getblock(s,t['block']))
                for x in t['parts']:x['accepted']=None
                old=t['parts'];t['parts']=[]
                bind(s,t,r,base);require(len(old)==len(t['parts']),'保留原套分图数')
                for x,y in zip(t['parts'],old):x['history']=y['history']
    elif op=='resume-block':
        require(t.get('skip') and s['gate'] in ('pilot','bulk'),'仅可恢复跳过的首轮')
        t.update(done=False,skip='');s['rankings'].pop(t['block'],None);s['selections'].pop(t['block'],None);lose_review(s,t['block'])
    elif op=='rank':rank(s,r['block'],r)
    elif op=='screen':
        require(r.get('reason') and all(x in s['tasks'] for x in r['similar']),'列出同类问题')
        s['similar'].append(dict(reason=r['reason'],similar=r['similar'],at=stamp()))
    elif op=='manual':
        require(r.get('instruction')=='开始重生','等待明确指令')
        require(all(isinstance(x,int) and 0<x<=len(s['notes']) for x in r['ids']),'反馈编号不存在')
        for ix in r['ids']:
            note=s['notes'][ix-1];require(note['queue'] and not note.get('started'),'未标记或已开始')
            src=s['tasks'][note['key']];p=part(src,note['part']);key='M'+str(ix)
            require(pick(src,p)['file']==note['file'],'请先恢复要修改的版本')
            require(not any(task['stage']=='manual' and task['source']==src['key'] and task['target']==note['part'] and not task.get('decision') for task in s['tasks'].values()),'同一图上轮未决定，先收尾再改')
            require(src['stage']!='manual','请从当前已选版本发起')
            if src['stage']=='first' and s['gate'] not in ('bulk','pilot'):
                require(s['gate']=='style' and p['brief']['scene']=='photo','该阶段仅可改已统一的版本或纯摄影')
            if src['stage']=='sample':require(s['gate']=='samples','样稿已冻结')
            tm=newtask(key,src['block'],src['ref'],src['kind']);tm.update(stage='manual',base=note['file'],feedback=note,source=src['key'],target=note['part'],round=ix)
            tm['parts'][0]['brief']=copy.deepcopy(p['brief'])
            if str(ix) in r.get('briefs',{}):
                tmp=newtask(key,src['block'],src['ref'],src['kind'])
                # A revision can replace temporary copy only with explicitly reviewed new facts.
                tmp['stage']='manual'
                revised=r['briefs'][str(ix)]
                require(r.get('verified_changes'),'填写变更依据')
                bind(s,tmp,{'parts':[revised]},base)
                tm['parts']=tmp['parts'];tm['verification']=r['verified_changes']
            note['started']=key;s['tasks'][key]=tm
    elif op=='page':
        require(r.get('review') and all(b['id'] in s['rankings'] for b in s['blocks']),'先完成逐块选图与整页复核')
        if s['gate']=='style':require(all(t['done'] for t in s['tasks'].values() if t['stage']=='style'),'还有风格任务未完成')
        s['review']=r['review']
    elif op=='samples':styles(s,r)
    elif op=='unify':unify(s,r)
    else:user_edit(s,op,r)
def mutate(op,r,base='.',expected=None):
    db=connect()
    try:
        db.execute('begin immediate');rev,s=state(db)
        require(expected is None or expected==rev,'工作台已有更新，请刷新后再试')
        if op=='restore':
            require(not s['active'],'先核对在途任务')
            s=state(db,r['version'])[1]
            require(not s['active'],'不能恢复到模型调用中间，请选相邻版本')
            for f in set(filepaths(s)):valid(f)
            result=None
        else:result=change(s,op,r,base)
        version=snapshot(db,s,op+' '+str(r.get('key') or r.get('block') or r.get('version') or ''))
        return dict(rev=version,result=result)
    finally:db.close()
def report():
    db=connect();v,s=state(db)
    h=db.execute('select rev,at,action from history order by rev desc').fetchall();db.close()
    preview={n:[display(s,n,0),display(s,n,1)] for n in s['selections']}
    return dict(rev=v,project=s,preview=preview,history=h)
def export():
    db=connect();v,s=state(db)
    require(not any(t['stage']=='manual' and not t.get('decision') for t in s['tasks'].values()),'先确认人工修改')
    require(s['gate']=='style' and s['review'] and s['approved'] and not s['active'],'先完成统一、复核及用户确认')
    require(not resume(s)['problems'],'归档有缺失')
    done=[];waiting=[];write=[]
    for b in s['blocks']:
        n=b['id'];rows=[display(s,n,x) for x in (0,1)]
        if n not in s['approved']:
            waiting.append(n);continue
        require(rows==s['approved'][n] and all(side and all(a['qualified'] for a in side) for side in rows),'选稿已变化，需重新确认')
        for side,dirname in enumerate(['最终上架素材','次选备用素材']):
            for j,a in enumerate(rows[side],1):
                file=a['file'];valid(file);target=P(dirname)/('v%04d'%v)/(n+'-%02d'%j+path(file).suffix)
                write.append((file,target))
        done.append(n)
    for f,to in write:
        to.parent.mkdir(parents=True,exist_ok=True)
        if not to.exists():shutil.copyfile(path(f),to)
        require(digest(to)==path(f).stem,'导出校验失败')
    data=dict(rev=v,exported=done,omitted=waiting,internal=True,files=[str(b) for a,b in write])
    atomic(AR/f'export-{v}.json',encode(data));db.close();return data
def serve(port,open_page=False):
    from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
    from urllib.parse import urlparse
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def reply(self,value,code=200,typ='application/json'):
            b=value if isinstance(value,bytes) else encode(value).encode()
            self.send_response(code);self.send_header('Content-Type',typ)
            self.send_header('Cache-Control','no-store' if typ=='application/json' else 'no-cache')
            self.send_header('X-Content-Type-Options','nosniff');self.send_header('Content-Length',str(len(b)))
            self.send_header("Content-Security-Policy","default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
            self.end_headers();self.wfile.write(b)
        def handle_request(self,post):
            require(self.headers.get('Host')==addr,'仅限本机')
            u=urlparse(self.path).path
            if not post:
                if u=='/api':return self.reply(report())
                if u in ['/','/app.js','/app.css']:
                    f,m={'/':('index.html','text/html'),'/app.js':('app.js','text/javascript'),'/app.css':('app.css','text/css')}[u]
                    return self.reply((SKILL/'assets'/f).read_bytes(),typ=m+'; charset=utf-8')
                if u.startswith('/img/'):
                    p=path(u[5:]);return self.reply(p.read_bytes(),typ='image/'+('jpeg' if p.suffix=='.jpg' else p.suffix[1:]))
                return self.reply({},404)
            require(self.headers.get('Origin')=='http://'+addr and self.headers.get('Content-Type')=='application/json','仅接受本工作台提交')
            size=int(self.headers['Content-Length']);require(0<size<32*1024*1024,'请求过大')
            r=json.loads(self.rfile.read(size))
            require(u=='/api' and r.get('op') in ('pilot','confirm','select','feedback','approve','restore','decide','upload'),'此操作只可由项目操作者执行')
            if r['op']=='upload':
                with tempfile.TemporaryDirectory() as td:
                    f=P(td)/'ref';f.write_bytes(base64.b64decode(r['data'],validate=True))
                    im=visual(f);require(im['ext'] in ['png','jpg','webp','avif','gif'],'请上传图片')
                    v=put(f)
                return self.reply({'file':v})
            return self.reply(mutate(r['op'],r,expected=int(r['rev'])))
        def process(self,post):
            try:self.handle_request(post)
            except (ValueError,KeyError,IndexError,TypeError,StopIteration,OSError,sqlite3.Error) as e:self.reply({'error':str(e) or '参数不正确'},400)
        def do_GET(self):self.process(False)
        def do_POST(self):self.process(True)
    srv=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    addr='127.0.0.1:'+str(srv.server_port)
    print('http://'+addr,flush=True)
    if open_page:webbrowser.open('http://'+addr)
    try:srv.serve_forever()
    except KeyboardInterrupt:pass
    finally:srv.server_close()
def cli(args):
    if not args or args[0] in ('--help','-h','help'):
        return 'map MAP SETTINGS PLAN | init PLAN | check | next | state | history | preview | serve [PORT] [--open] | export | readiness/capacity/bind/start/finish/release/qa/skip/replace/exhaust/rank/pilot/select/confirm/page/samples/unify/feedback/manual/decide/approve/restore JSON或-。完整协议见 references/workbench.md'
    op,*rest=args
    if op=='init':init(rest[0]);return '已建档'
    if op=='map':loadmap(*rest);return '已展开四套计划'
    require(DB.exists(),'请在项目根目录运行 init')
    if op=='serve':return serve(int(rest[0]) if rest and rest[0].isdigit() else 0,'--open' in rest)
    if op=='sync':
        db=connect();db.execute('begin immediate');v,s=state(db);atomic(AR/'current.json',encode({'rev':v,'project':s}));db.close()
        return v
    if op=='export':return export()
    if op=='preview':
        html=(SKILL/'assets/index.html').read_text()
        css=(SKILL/'assets/app.css').read_text()
        js=(SKILL/'assets/app.js').read_text()
        payload=encode(report()).replace('<',r'\u003c')
        html=html.replace('<link href="/app.css" rel="stylesheet">','<style>'+css+'</style>')
        html=html.replace('<script src="/app.js"></script>','<script>window.SNAPSHOT='+payload+'</script><script>'+js+'</script>')
        atomic('工作台预览.html',html)
        return '已生成只读预览，启动本机服务可编辑。' 
    if op in ('next','check','state','history'):
        if op=='history':return report()['history']
        db=connect();v,s=state(db);db.close()
        if op=='state':return report()
        data=resume(s)
        if op=='check':
            require(json.loads((AR/'current.json').read_text())==dict(rev=v,project=s),'快照与数据库版本不同，核实后运行 sync')

            require(not data['problems'],'缺图或哈希变化')
            for f in set(filepaths(s)):
                with Image.open(valid(f)) as im:im.load()
            return dict(files=len(set(filepaths(s))),rev=v,gate=s['gate'],pending=len(data['queue']),active=bool(s['active']))
        return data
    if not rest or rest[0]=='-':r=json.load(sys.stdin);base=P.cwd()
    else:r=read(rest[0]);base=P(rest[0]).resolve().parent
    if op=='capacity':
        db=connect();_,s=state(db);db.close()
        parts=r.get('parts') or [p.get('brief',{}) for p in s['tasks'][r['key']]['parts']]
        return [capacity(b,base,i>0,s['product'].get('reference_limit',5)) for i,b in enumerate(parts)]
    return mutate(op,r,base)
if __name__=='__main__':
    try:print(encode(cli(sys.argv[1:])))
    except (ValueError,KeyError,IndexError,TypeError,AssertionError,StopIteration,OSError,sqlite3.Error) as e:sys.exit('未执行 '+str(e))
