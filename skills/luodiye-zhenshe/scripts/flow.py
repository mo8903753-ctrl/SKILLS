"""Portable production coordinator. The host runs workers. Only the director commits state."""
import creative
import argparse, json, shutil, hashlib, re, sys, subprocess
from pathlib import Path
from urllib.parse import urlsplit

HERE=Path(__file__).resolve().parent
PAGE=(HERE/'wix/build_wix.py').is_file()
STATE=Path('production.json')
BASE=('reference','product','physics','function','craft','rights')
WEB=('motion','mobile','narrative','conversion','performance','comparison')
def need(ok,why):
    if not ok: raise SystemExit(why)
def read(p):
    return json.loads(Path(p).read_text(encoding='utf8'))
def put(p,data):
    p=Path(p)
    tmp=p.with_suffix('.writing')
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    tmp.replace(p)
def sha(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1048576),b''):h.update(b)
    return h.hexdigest()
def footprint(folder):
    root=Path(folder)
    need(root.is_dir() and not root.is_symlink(),'缺少独立目录 '+folder)
    files={}
    for p in sorted(root.rglob('*')):
        need(not p.is_symlink(),'交接目录不能含外链文件')
        if p.is_file() and p.name!='.DS_Store': files[p.relative_to(root).as_posix()]=sha(p)
    need(files,'空目录 '+folder)
    return hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()
def local(p):
    f=Path(p)
    need(not f.is_absolute() and f.resolve().is_relative_to(Path.cwd()) and f.is_file() and f.stat().st_size,
         '缺少项目内证据 '+str(p))
    return f
def url(s):
    u=urlsplit(s)
    need(u.scheme in ('https','http') and u.hostname and not(u.username or u.password or u.query or u.fragment),'需脱敏公开页面地址')
    return u.hostname.lower().removeprefix('www.')
def filled(d,keys):
    for k in keys:
        need(isinstance(d.get(k),str) and d[k].strip() not in ('','-','待补','待定','pass','ok'),f'缺实质内容 {k}')
def setup(a):
    need(not STATE.exists(),'已有项目，禁止重置')
    routes=list('ABC') if a.kind=='pages' or a.triple else ['A']
    need(not a.single_product or a.kind=='pages','单产品官网只适用于 pages')
    template=HERE.parent/'templates'/('single-product' if a.single_product else 'starter')
    if a.kind=='pages':
        need(template.is_dir() and (a.single_product or PAGE),'缺少对应页面模板或构建工具')
    workers=0 if a.mode=='single' else max(0,a.slots)
    steps=['facts','sources','media','hardware','direction']
    if a.mode=='intensive':steps+=['challenge-1','challenge-2']
    for key in routes:
        dest=Path(key)
        need(not dest.exists(),'目标已存在 '+key)
    for key in routes:
        if a.kind=='pages':shutil.copytree(template,key)
        else:Path(key).mkdir()
    profile={'page_type':'single-product'} if a.single_product else {}
    entry='/index.html' if a.single_product else '/preview/index.html'
    put(STATE,dict(**profile,version=2,project=a.name,kind=a.kind,mode=a.mode,workers=workers,routes=routes,
        tasks=steps,choices={},history={k:[] for k in routes},revision=0))
    if a.single_product:
        profile['purchase']=dict(market='',target='',stage='')
    put('brief.json',dict(**profile,product=a.name,grade='',hardware='',channels=[],direct=[],cross=[],motion=[],
        shortfall='',sites=[],points=[],directions={k:dict(main='',style='',tests=[],preview=k+entry if a.kind=='pages' else '',
        scenes={}) for k in routes}))
    if a.single_product:print('单产品官网 · 独立预览 · 购买路径验收')
    print('单人分阶段复核' if not workers else f'宿主可用子任务并发 {workers}')
def brief(s):
    b=read('brief.json')
    need(s.get('page_type')==b.get('page_type'),'页面类型与初始化不符')
    need(s['project']==b['product'] and set(b['directions'])==set(s['routes']),'产品或方向变化')
    return b
def plan(s,b,verified=None):
    if verified is None:creative.verify(s,b)
    full=s['kind']=='pages'
    if s.get('page_type')=='single-product':
        filled(b['purchase'],['market','target','stage'])
        need(b['purchase']['stage'] in ('prototype','connected'),'标明选购原型或已连接的购买入口')
    need(b['grade'] in list('SABCD'),'先完成素材分级')
    filled(b,['hardware'])
    need(b['channels'] and b['points'],'缺渠道研究或卖点')
    domains=set()
    for name,n in [('direct',8),('cross',6)]:
        for value in b[name]:
            domain=url(value)
            need(domain not in domains,'重复品牌域名')
            domains.add(domain)
        if len(b[name])<n:filled(b,['shortfall'])
    if full:
        need(b['motion'],'缺交互专项参考')
        for x in b['motion']:url(x)
    ids=[]
    for p in b['points']:
        filled(p,['id','claim','evidence','action','result'])
        need(re.fullmatch('[A-Za-z0-9]+',p['id']) and p['id'] not in ids,'卖点 ID 错误')
        ids.append(p['id'])
        need(p['action']!=p['result'],'动作与结果必须分开')
    sites={}
    for x in b['sites']:
        url(x['url'])
        filled(x,['why','risk'])
        for file in x.get('media',[]):local(file)
        if full:need(x.get('media'),'缺参考站总览或动效预览')
        sites[x['url']]=x
    if full:need(len(sites)>=6 or b['shortfall'].strip(),'工作台需 6–10 个实看候选站')
    mains=set()
    for k,d in b['directions'].items():
        filled(d,['style'])
        if full:
            domain=url(d['main'])
            need(domain not in mains and d['main'] in sites,'主站需来自候选且相互独立')
            mains.add(domain)
            need(3<=len(set(d['tests']))<=5,'每个方向 3–5 个独立交互样板')
            for test in d['tests']:
                need(local(test).suffix.lower() in ('.html','.htm'),'交互样板需真实可运行页面')
        need(set(ids)==set(d['scenes']),'方向未覆盖所有卖点 '+k)
        for scene in d['scenes'].values():
            if re.search('生图|image_generation|生成图片|AI图',scene.get('method',''),re.I):
                filled(scene,['generated'])
            if scene.get('generated'):local(scene['generated'])
            filled(scene,['source','method','start','action','end','mobile','transition'])
            for f in scene.get('media',[]):local(f)
    return ids
def signature(s,k):
    b=brief(s)
    route=s['selected'] if k=='final' else k
    b['directions']={k:b['directions'][route]}
    sig=[footprint(k),hashlib.sha256(json.dumps(b,sort_keys=True).encode()).hexdigest()]
    if s['kind']=='pages':sig.extend([s.get('research'),s.get('produce')])
    return sig
def check(s,k):
    hist=s['history'][k]
    need(hist and hist[-1]['pass'] and not hist[-1].get('superseded') and hist[-1]['signature']==signature(s,k),'尚未过审或已经改变 '+k)
    for name,digest in hist[-1]['proofs'].items():
        need(sha(local(name))==digest,'验收证据已变更 '+name)
def status(s,k):
    h=s['history'][k]
    if h and h[-1]['pass'] and not h[-1].get('superseded') and signature(s,k)==h[-1]['signature']:return 'verify'
    failed=[r for r in h if not r['pass']]
    if len(failed)>=3 and (not h[-1]['pass']):return 'stop'
    if len(h)>=2 and all(not r['pass'] and not r['progress'] for r in h[-2:]):return 'replace'
    return 'revise' if h else 'create'
def review_product(entry,report,proofs,purchase,route):
    need('data-site-demo' not in entry.read_text(encoding='utf8').lower(),'先替换官网演示内容')
    audit=local(report['purchase_audit'])
    data=read(audit)
    need(data['route']==route,'购买记录与验收方向不符')
    need(data['purchase']==purchase,'购买信息不符')
    samples=data['samples']
    need(any(0<x['width']<=430 for x in samples) and any(x['width']>=1024 for x in samples),
         '需手机和桌面实测')
    for x in samples:
        need(x['demo'] is False and x['errors']==[] and x['height']>0,'官网脚本检查未通过')
    for device in ('desktop','mobile'):
        filled(data[device],['bar','hero','middle','end'])
    proofs[report['purchase_audit']]=sha(audit)

def review(s,k,r):
    need(k in s['history'] and (('selected' in s)==(k=='final')),'验收阶段不符')
    full=s['kind']=='pages'
    b=brief(s)
    direction=s['selected'] if k=='final' else k
    verified=creative.verify(s,b)
    ids=plan(s,b,verified)
    state=status(s,k)
    need(state!='stop','已到返工上限，保留最佳版本和未解决问题')
    filled(r,['maker','note'])
    h=s['history'][k]
    if h and not h[-1]['pass']:
        need(footprint(k)!=h[-1]['signature'][0],'未修改产物，禁止重复登记返工')
    if state=='replace':need(r['maker']!=h[-1]['maker'],'需更换制作人或另开独立制作上下文')
    roles=['visual','product']+(['motion','conversion'] if full else [])
    filled(r['reviewers'],roles)
    if s['workers']:
        need(r['maker'] not in r['reviewers'].values(),'制作人不能自审')
    else:need(set(r['reviewers'].values())=={'self-check'},'单人模式须如实声明自查')
    keys=BASE+(WEB if full else ())
    if s.get('page_type')=='single-product':
        keys+=('sticky','no_signup','purchase_path','footer')
    need(all(type(r['checks'].get(x)) is bool for x in keys) and type(r['progress']) is bool,'缺布尔验收项')
    need(isinstance(r['blockers'],list) and all(isinstance(x,str) and x.strip() for x in r['blockers']),'缺陷需逐条描述')
    passed=all(r['checks'][x] for x in keys) and not r['blockers']
    proofs={}
    seen=set()
    if passed:
        if k=='final':
            need(footprint('selected-original')==s['baseline'],'原版不能修改')
            need(all(r['locks'].get(x) is True for x in ('language','structure','order')),'精修不能替换风格、结构或顺序')
        need(set(r['proof'])==set(ids),'逐卖点提供证据')
        if full:
            creative.audit(s,b,k,r,proofs,verified)
        for pid,row in r['proof'].items():
            filled(row,['visible'])
            scene=b['directions'][direction]['scenes'][pid]
            if scene.get('generated'):
                # Check the complete pool and original-image ledger using only the bundled recorder.
                folder=local(scene['generated']).parent
                need(folder.resolve()!=Path.cwd(),'图库须单独建目录')
                selection=read(folder/'landing-plan.json')
                need(selection['product']==b['product'] and selection.get('profile')=='portfolio','生成计划或型号不符')
                jobs=read(folder/'jobs.json')
                need(row.get('winner') in jobs,'未绑定候选')
                job=jobs[row['winner']]
                need(not job.get('paused') and job['point']==pid and
                     (job['route']==direction or k=='final'),'方向、卖点或入选任务不符')
                if folder not in seen:
                    result=subprocess.run([sys.executable,HERE/'studio.py','check'],cwd=folder,capture_output=True)
                    need(result.returncode==0,'图库仍有缺口或文件异常，运行 studio.py check')
                    seen.add(folder)
                    for label in ('ledger.json','jobs.json','landing-plan.json','refs.json'):
                        f=folder/label
                        proofs[str(f)]=sha(f)
            for field in (['desktop','mobile','motion','compare'] if full else ['pair']):
                path=row[field]
                if full and field=='motion' and scene.get('motionRef'):
                    proofs[path]=sha(local(path))
                    continue
                need(local(path).suffix.lower() in ('.html','.webp','.png','.jpg','.jpeg','.mp4','.webm','.mov','.gif','.avif','.pdf'),'需要可视复核证据')
                proofs[path]=sha(local(path))
            if full:need(row['desktop']!=row['mobile'],'桌面与手机需分别复测')
        if full:
            entry=local(b['directions'][direction]['preview'] if k!='final' else r['preview'])
            need(entry.resolve().is_relative_to(Path(k).resolve()) and entry.suffix=='.html','预览必须位于方向目录内')
            if s.get('page_type')=='single-product':
                review_product(entry,r,proofs,b['purchase'],k)
            else:
                need(not (Path(k)/'project.json').exists() or read(Path(k)/'project.json').get('demo') is False,'演示模板不能过审')
    else:need(r['blockers'],'退回需写具体缺陷')
    h.append(dict(**r,proofs=proofs,signature=signature(s,k),**{'pass':passed}))
    print(status(s,k))
def choose(s,k):
    need(s['kind']=='pages' and 'selected' not in s and k in s['routes'],'选择无效')
    for x in s['routes']:check(s,x)
    need(len({footprint(x) for x in s['routes']})==len(s['routes']),'重复初稿')
    need(not Path('selected-original').exists() and not Path('final').exists(),'禁止覆盖原稿')
    shutil.copytree(k,'selected-original')
    shutil.copytree(k,'final')
    s.update(selected=k,baseline=footprint('selected-original'))
    s['history']['final']=[]
def board(s):
    b=brief(s)
    for d in b['directions'].values():
        if not Path(d.get('preview','')).is_file():d['preview']=''
    data=json.dumps(dict(state=s,brief=b,base=sha(Path('brief.json'))),ensure_ascii=False).replace('<',r'\u003c')
    Path('desk.html').write_text((HERE/'desk.html').read_text(encoding='utf8').replace('/*DATA*/null',data),encoding='utf8')
def feedback(s,f):
    b=brief(s)
    need(f['project']==s['project'] and f['revision']==s['revision'] and f['base']==sha(Path('brief.json')),'批注版本过期')
    ids=[p['id'] for p in b['points']]
    need(sorted(f['order'])==sorted(ids),'卖点集合变化')
    need('selected' not in s or f['order']==ids,'已选定方案，保留结构')
    need(isinstance(f.get('notes'),dict),'缺少批注数据')
    for v in f['notes'].values():
        need(v.get('decision') in ['自动','采用','否决','锁定'] and isinstance(v.get('comment'),str),'批注格式错误')
    s['choices']=f
    if f['order']!=ids:
        b['points'].sort(key=lambda p:f['order'].index(p['id']))
        put('brief.json',b)
        s.pop('research',None)
        s.pop('produce',None)
    for k in s['routes'] if 'selected' not in s else ['final']:
        h=s['history'][k]
        if h and h[-1]['pass']:h[-1]['superseded']=True
def packet(s,k,planned=None):
    b=brief(s) if planned is None else dict(planned)
    need(k in s['history'],'无对应任务')
    if planned is None:plan(s,b)
    route=s['selected'] if k=='final' else k
    d=b.pop('directions')[route]
    if k=='final':
        d['preview']=d['preview'].replace(route+'/','final/',1)
    choices=s['choices'].get('notes',{})
    notes={key:v for key,v in choices.items() if key.startswith(route+'/') or key.startswith('site/')}
    rules='Keep product, order and protected areas. Do not inspect sibling drafts.'
    if s.get('page_type')=='single-product':
        rules+=' Single-product site: sticky navigation, purchase actions at bar/hero/middle/end, brand footer, no signup. Follow references/single-product.md.'
    put('packet-'+k+'.json',dict(shared=b,direction=d,route=k,feedback=notes,
        action=status(s,k),constraints=rules))
def dispatch(s):
    """Emit work orders, not claims that the host launched workers."""
    b=brief(s)
    tasks=[]
    if not b['points'] or not b['channels'] or not b['hardware']:
        tasks=[('facts','facts.json'),('sources','research.md'),('media','inventory.json'),('hardware','model-plan.json')]
    elif s['kind']=='pages' and not s.get('research'):
        tasks=[('competitors','direct/'),('feature-references','points/'),('motion-study','motion/'),('art-direction','storyboards/')]
    elif s['kind']=='pages' and not s.get('produce'):
        creative.confirm_research(s,b)
        tasks=[('produce-'+k,'studies/'+k+'/') for k in s['routes']]
    else:
        plan(s,b)
        for k in (['final'] if 'selected' in s else s['routes']):
            action=status(s,k)
            if action=='verify':
                check(s,k)
                continue
            if action=='stop':continue
            packet(s,k,b)
            if s['mode']=='intensive' and action=='create':
                tasks.extend((f'challenge-{k}-{j}',f'studies/{k}-{j}') for j in (1,2))
            tasks.append((action+'-'+k,k+'/'))
    slots=max(1,s['workers'])
    orders=[dict(batch=1+i//slots,role=r,output=f,execution='host' if s['workers'] else 'sequential') for i,(r,f) in enumerate(tasks)]
    put('orders.json',orders)
    print('待派发',len(orders),'项。空列表仍须检查 status 和 ready。')

def main():
    p=argparse.ArgumentParser()
    sub=p.add_subparsers(dest='cmd',required=True)
    init=sub.add_parser('init')
    init.add_argument('kind',choices=['assets','pages'])
    init.add_argument('name')
    init.add_argument('--mode',choices=['auto','intensive','single'],default='auto')
    init.add_argument('--slots',type=int,default=0,help='available worker slots excluding director')
    init.add_argument('--single-product',action='store_true',help='单产品官网，默认仍为众筹预热')
    init.add_argument('--triple',action='store_true')
    for name in ['research','produce','produce-check','board','plan','ready','status','finish','dispatch']:sub.add_parser(name)
    for name in ['packet','review','choose']:
        q=sub.add_parser(name)
        q.add_argument('route')
        if name=='review':q.add_argument('report')
        if name=='choose':q.add_argument('--user-selected',required=True,action='store_true')
    sub.add_parser('feedback').add_argument('file')
    a=p.parse_args()
    if a.cmd=='init':
        need(not Path('brief.json').exists(),'已有项目简报')
        setup(a)
        board(read(STATE))
        return
    s=read(STATE)
    if a.cmd in ('research','produce'):
        b=brief(s)
        creative.verify(s,b,a.cmd)
        s['revision']+=1
        put(STATE,s)
        board(s)
        print('逐卖点参考与分镜已核对，开始独立素材制作' if a.cmd=='research' else '三稿素材已核对，完成样板后执行 plan')
    elif a.cmd=='produce-check':
        need(s['kind']=='pages','缺少页面项目')
        creative.verify(s,brief(s))
    elif a.cmd=='dispatch':dispatch(s)
    elif a.cmd=='plan':print('已覆盖',*plan(s,brief(s)))
    elif a.cmd=='packet':packet(s,a.route)
    elif a.cmd=='status':
        if s['kind']=='pages':
            if not s.get('research'):print('下一步 research')
            elif not s.get('produce'):
                creative.confirm_research(s,brief(s))
                print('下一步 produce')
            else:creative.verify(s,brief(s))
        print({k:status(s,k) for k in s['history']})
    elif a.cmd in ['ready','finish']:
        creative.verify(s,brief(s))
        if a.cmd=='finish' and s['kind']=='pages':
            need('selected' in s and footprint('selected-original')==s['baseline'],'缺用户选版或备份变更')
            check(s,'final')
        else:
            for k in s['routes']:check(s,k)
            if s['kind']=='pages':need(len({footprint(x) for x in s['routes']})==len(s['routes']),'重复初稿')
        print('记录与文件校验通过，视觉判断以评审原始证据为准')
    elif a.cmd in ('review','choose','feedback'):
        if a.cmd=='review':review(s,a.route,read(a.report))
        if a.cmd=='choose':
            creative.verify(s,brief(s))
            choose(s,a.route)
        if a.cmd=='feedback':feedback(s,read(a.file))
        s['revision']+=1
        put(STATE,s)
    if a.cmd in ('board','review','feedback','choose'):board(s)
if __name__=='__main__':
    try:main()
    except (ValueError,KeyError,TypeError,OSError,ImportError,AttributeError,IndexError) as e:sys.exit('检查项目输入 '+str(e))
