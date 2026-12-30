#!/usr/bin/env python3
"""Materialize a clean project. Never modify the installed Edition source."""
import sys,shutil,json,re,argparse,subprocess,hashlib
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from plan import plan
from bind import scenario
from bind_cases import bind
from media import verify, strings
ROOT=Path(__file__).resolve().parents[1]
T=ROOT/'assets/edition'
MODES=['dtc','existing','ks','igg','makuake','green']
def dump(f,d):
    f.write_text(json.dumps(d,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
def read(f):return json.loads(f.read_text(encoding='utf-8'))
def need(ok,msg):
    if not ok:raise ValueError(msg)
def write(f,s):f.write_text(s,encoding='utf-8')
def examples(mode,videos):
    jp=mode in MODES[4:];cf=mode not in MODES[:2]
    market='日本' if jp else '美国'
    b=dict(mode=mode,product='LAB',category='数码',market=market,aov=200)
    if mode=='existing':b.update(baseline=400000)
    def img(i):return 'assets/photo/feature'+str(i%4)+'.webp'
    titles=['首发前准备','用户体验','场景展示','功能对比']
    op=['meta','ads','tiktok','youtube','affiliate','seo','geo','pr','edm','social','community']
    names=['Meta Ads','Google Ads','TikTok Ads','YouTube','Affiliate','SEO','GEO','PR','EDM','Instagram','Community']
    zh=['社交广告','搜索广告','短视频','达人评测','联盟营销','搜索优化','AI 搜索','媒体公关','邮件运营','品牌社媒','社区运营']
    if cf:
        names[4]=['Kickstarter','Indiegogo','Makuake','GREEN FUNDING'][MODES.index(mode)-2];zh[4]='平台预约'
        if jp:
            names[10]='线下体验';zh[10]='线下展示';names[8]='LINE';zh[8]='好友触达'
    dims=[1.2,10/11,.8,1.5,1,103/116,100/95,92/110,126/87,1,109/96]
    if cf:
        op[4]={'ks':'kickstarter','igg':'indiegogo','makuake':'makuake','green':'green'}[mode]
        dims[4]=1 if mode=='ks' else 1.25
        if jp:
            op[8]='line';dims[8]=1
            op[10]='event';dims[10]=1.25
        else:
            op[10]='crowd';dims[10]=1.25;names[10]='Backers';zh[10]='众筹社区'
    operations=[dict(art=a,name=names[i],short=names[i].split()[0][:6],tag=zh[i][:2],topic=zh[i],caption=zh[i],ratio=dims[i],intro='用真实产品演示回应使用疑问。',steps=['先确认核心人群。','按场景准备展示素材。','核对引荐链接与订单来源。']) for i,a in enumerate(op)]
    wall=[]
    for i in range(48):
        v=i>=48-videos
        wall.append(dict(id=f'ad{i:02d}',group='film' if v else ['offer','feature','scene','detail'][i%4],photo=f'assets/photo/ad{i:02d}.webp',film=f'assets/film/spot{i-48+videos}.mp4' if v else None,position='50% 50%',color='#101114',title=f'校准图 {i+1}',note='仅供内部技术验证',source='DEMO'))
    rewards=(['超早鸟','早鸟','平台限定','双套'] if jp else ['Launch Special','Secret Reward','Super Early Bird','Early Bird','Late Pledge'] if cf else ['首发','日常','组合'])
    tiers=[dict(name=x,price=200,weight=65 if i==0 else 35/(len(rewards)-1),caption='DEMO',tentative=True,note='测试档位') for i,x in enumerate(rewards)]
    blocks={k:dict(title=t,rows=[[a,'说明不同用户如何使用产品。','测试','0'+str(i+1)] for i,a in enumerate(['场景','动作','结果'])]) for k,t in zip(['product','audience','formats','benchmark','matrix','brief','company','decision'],['产品定位','核心受众','渠道安排','投放基准','创作者合作','品牌方配合','公司介绍','启动建议'])}
    phases=['筹备','预热','上线','收尾'] if cf else ['筹备','首发','验证','扩量']
    content=dict(market=market,asOf='DEMO',creators=[dict(name=f'DEMO {j+1}',title='演示',image=img(j),avatar=img(j+1),url='https://example.org/video/'+str(j),subscribers='—',views='—',likes='—',published='2026-01-01',angle='演示功能使用') for j in range(6)],
        blocks=blocks,features=[dict(title=t,body='测试镜头与展示顺序。',photo=img(i))for i,t in enumerate(titles)],
        operations=operations,wall=wall,competitors=[dict(name='DEMO '+str(i),price=150+20*i,terms='测试参考',label='校准',url='https://example.org/item/'+str(i))for i in range(6)],
        rewards=tiers,priceNote='校准用价格。',captions=['同类对照','替代选择','整体价格位置'],
        sources=[dict(title='校准来源',url='https://example.org/',date='2026-01-01',note='仅供排版验证。')],
        research=[dict(title='市场与机会',body='校准数据不代表真实市场。')],
        regionNote='聚焦首发市场。',regions=[dict(name=market,iso=392 if jp else 840,longitude=138 if jp else -98,latitude=36 if jp else 38,pct=100)],
        audiences=[[f'测试人群 {i+1}','分组校验'] for i in range(6)],follow=[[s,[['回访','回答已提交的问题。'] for _ in range(3)]] for s in ['首次接触','再次触达']],
        tasks=[[s+' · '+v for v in ['准备','启动','复核']] for s in phases],stageActions={k:['测试阶段 '+str(i+1) for i in range(7)] for k in ['test','pre','live','launch']},
        monthlyActions=['复核执行数据。']*6,uses={},notes={},weekCopy={},chapterCopy=[['从目标出发\n拆解渠道','比较目标订单、资源分配与节奏。'],['获客与转化\n素材与触达','根据人群选择场景。'],['执行节奏\n合作与交付','按周核对各阶段进度。']])
    return b,content

def validate_input(d,demo):
    need(len(d['operations'])==11,'展墙需11个展位，替换为对应业务渠道')
    need(len(d['features'])==4 and len(d['wall'])==48,'需4个卖点视角与48位素材')
    need(5<=len(d['competitors'])<=8 and 6<=len(d['creators'])<=12,'竞品5–8，创作者6–12')
    need(len(d['audiences'])==6 and len(d['tasks'])==4,'六组受众、四个排期阶段')
    need(len(d['rewards']) in range(1,6),'母版支持1–5档')
    for k in ['product','audience','formats','benchmark','matrix','brief','company','decision']:
        need(len(d['blocks'][k]['rows'])==3 and all(len(r)==4 for r in d['blocks'][k]['rows']),k+' 需要三行四列')
    need(len(d['chapterCopy'])==3 and len(d['monthlyActions'])==6 and len(d['stageActions']['launch'])>=6,'检查章节、月度和上线动作数量')
    need(d['research'] and d['sources'] and d['asOf'],'研究与来源不可空')
    for r in d['competitors']+d['creators']+d['sources']:
        need(re.match(r'^https://[^\s"<>]+$',r['url']),'须提供真实 HTTPS 来源')
    for r in d['operations']:
        need(re.fullmatch('[a-z0-9-]+',r['art']) and len(r['steps'])>0,'展画标识或动作缺失')
        need(not re.search(r'[$¥￥€£]|美元|日元|金额|单价|预算|费用|账单|CPA|ROAS',json.dumps(r,ensure_ascii=False),re.I),'画廊禁止金额')
    need(len(set(r['art'] for r in d['operations']))==11,'11个展位须使用不同展画')
    for row in d.get('reviewMix',{}).values():
        need(len(row)==3 and sum(row)>0 and all(type(n)==int and n>=0 for n in row),'达人矩阵需三组人数')
    if not demo:
        text='\n'.join(strings(d))
        need(not re.search(r'(?i)example\.(com|org|net)|\bDEMO\b|校准图|占位图|测试人群|待填|样板品牌|盈亏|保本|毛利|利润|物料成本|产品成本|\bBOM\b|成本估算|成本核算',text),'客户版禁止示例、成本与利润内容')
        need(len(set(c['url'] for c in d['competitors']))==len(d['competitors']),'竞品不能重复')
        need(len(set(c['url'] for c in d['creators']))==len(d['creators']),'创作者链接不可重复')
        need(sum(bool(str(v).strip()) for v in d['notes'].values())>=10,'请按主题填写真实讲稿，勿使用默认校准文字')
    def safe(o):
        if isinstance(o,dict):
            for k,v in o.items():safe(k);safe(v)
        if isinstance(o,list):
            for v in o:safe(v)
        if isinstance(o,str):
            need(not re.search(r'["<>`]|(?:^|/)\.\./|/Users/|javascript:|\x00',o,re.I),'内容仅接受纯文本、中文引号与安全地址')
    safe(d)

def generate(brief,c,site):
    b=brief;mode=b['mode'];cf=mode not in MODES[:2];jp=mode in MODES[4:]
    market=c['market'];b=dict(b);b.setdefault('market',market)
    title=market+('众筹方案' if cf else '独立站方案')
    allowed=set(examples(mode,0)[1])|{'demo','secondProduct','poses','attribution','coverCode','reviewMix','handoff','legacy'}
    d={k:deepcopy(v) for k,v in c.items() if k in allowed}
    private_names={'private','internal','secret','token','apikey','password','api_key','credentials','debug','private_notes'}
    def redact(o):
        if isinstance(o,dict):
            for k in list(o):
                if k.lower() in private_names: del o[k]
                else:redact(o[k])
        elif isinstance(o,list):
            for v in o:redact(v)
    redact(d)
    d.update(product=b['product'],category=b.get('category',''),mode=mode,heading=title,goalLabel='筹款目标' if cf else '半年销售目标',coverCode='CF' if cf else 'DTC',crowd=cf,isJP=jp,period='众筹期' if cf else 'M1–6',attribution=c.get('attribution','按有效支持记录去重，每单只归一个来源。' if cf else '按实付单号去重。专属码及专属链接优先，其次按末次有效引荐归因。'),currency='USD')
    links=[['operations','budget','expenses','orders','milestones','funnel','deposit'],['formats','wall','spend','markets','audiences','benchmark'],['weeks','gantt','creators','company','case-list','platform','decision']]
    d['chapters']=[None,None,None]+[[a[0],a[1],'feature'+str(i),links[i]] for i,a in enumerate(c['chapterCopy'])]
    opts=b.get('variants') or ([dict(value=n,label=str(n)+' 天',model={'days':n})for n in [b.get('days',45),30 if b.get('days',45)==45 else 45]] if cf and not jp else [dict(value=60 if jp else 1,label='')])
    d['variable']=b.get('variable','众筹周期' if cf and not jp else '方案选项')
    d['variants']=[];private=[]
    for opt in opts:
        args={**b,**opt.get('model',{})}
        need(args['mode']==mode and args['product']==b['product'],'方案不可跨项目或市场')
        if 'rewards' in opt:args['rewards']=opt['rewards']
        result=plan(args)
        private.append(result)
        scenes=[scenario(args,d,opt,s) for s in result['scenarios']]
        d['variants'].append(dict(value=opt['value'],label=opt['label'],scenarios=scenes,period=(str(scenes[0]['launch']['days'])+' 天众筹') if cf else '六个月运营'))
    need(len(set(v['value'] for v in d['variants']))==len(opts) and all(type(v['value'])==int and v['value']>0 for v in d['variants']),'变量值需为互异正整数')
    goals=lambda v:[p['target'] for p in v['scenarios']]
    need(all(goals(v)==goals(d['variants'][0]) for v in d['variants']),'各变量需共用目标档')
    return d,private

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['schema','demo','create'])
    parser.add_argument('directory',type=Path)
    parser.add_argument('--mode',choices=MODES,default='dtc')
    parser.add_argument('--input',type=Path)
    parser.add_argument('--videos',type=int,choices=(0,4),default=0)
    parser.add_argument('--build',action='store_true')
    a=parser.parse_args();dest=a.directory.resolve()
    need(not dest.exists(),'只在新目录生成，已有项目请先创建新版本并审查差异')
    need(ROOT not in dest.parents,'项目不可放进技能包')
    demo=a.action=='demo'
    if a.action=='create':
        need(a.input is not None,'指定 --input 输入目录')
        base=a.input.resolve()
        b=read(base/'brief.json');c=read(base/'content.json')
    else:
        b,c=examples(a.mode,a.videos)
    if a.action=='schema':
        c['notes']={k:'' for k in 'cover overview product product-stage fitting audience comparison pricing targets operations budget expenses orders milestones rhythm funnel conversion deposit reach gallery previews formats capture reserve notify review sales remind creative album wall spend allocation markets audiences remarketing benchmark execution weeks launch shipment gantt weekly network matrix creators company case-list platform relations press creator-proof field pepcom brief legacy decision end'.split()}
        dest.mkdir(parents=True);dump(dest/'brief.json',b);dump(dest/'content.json',c);return
    c['demo']=demo
    if not demo:
        allowed=set(examples(b['mode'],0)[1])|{'demo','secondProduct','poses','attribution','coverCode','reviewMix','handoff','legacy'}
        need(not set(c)-allowed,'content.json 存在非展示字段，请移至内部底稿')
    validate_input(c,demo)
    dest.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=dest.parent) as tmp:
        tmp=Path(tmp);site=tmp/'site'
        shutil.copytree(T,site)
        if demo:
            from fixtures import assets
            base=tmp/'input';assets(base/'assets',videos=a.videos)
        if not demo:
            need((base/'assets').is_dir() and not (base/'assets').is_symlink(),'缺少 assets')
            need(not any(p.is_symlink() for p in (base/'assets').rglob('*')),'请用普通本地文件')
        for folder in ('photo','media','film','model','static'):
            target=site/'assets'/folder;target.mkdir(exist_ok=True)
            src=base/'assets'/folder
            project_files={v for v in strings(c) if v.startswith('assets/')}
            project_files.update('assets/static/exhibit-'+w['art']+'.svg' for w in c['operations'])
            for p in src.iterdir() if src.exists() else []:
                if folder in ('media','static') and 'assets/'+folder+'/'+p.name not in project_files:continue
                if folder=='static':need(p.name.startswith('exhibit-') and p.suffix=='.svg','只接受展画 SVG')
                need(p.is_file() and not p.name.startswith('.') and p.suffix.lower() in {'.webp','.png','.jpg','.jpeg','.mp4','.glb','.svg'},'仅复制正式素材')
                need(not (target/p.name).exists() or folder=='static' and p.name.startswith('exhibit-'),'禁止覆盖母版文件')
                if p.suffix.lower()=='.svg':
                    need(not re.search(r'<script|<foreignObject|\bon\w+\s*=|(?:href|src)\s*=\s*["\x27](?!#)|javascript:|@import',p.read_text(encoding='utf-8'),re.I),'展画只接受无外链、无脚本的本地矢量图')
                shutil.copyfile(p,target/p.name)
        for i,key in enumerate(['daylight','indoor','poppy','forest','walk','gathering','senior','work']):
            destimg=site/'assets/photo'/(key+'.webp')
            if not destimg.exists():shutil.copyfile(site/'assets/photo'/f'feature{i%4}.webp',destimg)
        data,private=generate(b,c,site)
        data['supportPhotos']=['assets/photo/'+name+'.webp' for name in ['daylight','indoor','poppy','forest','walk','gathering','senior','work']]
        validate_input(data,demo)
        bind(site,b)
        if not demo:
            for art in data['operations']:
                poster=site/'assets/static'/('exhibit-'+art['art']+'.svg')
                need(poster.exists() and not re.search(r'[$¥€£￥]|美元|预算|费用|账单',poster.read_text(encoding='utf-8')),'展画缺失或含金额')
        write(site/'src/data.js','export const data='+json.dumps(data,ensure_ascii=False,allow_nan=False)+'\n')
        if demo:write(site/'DEMO-DO-NOT-PUBLISH','QA only')
        verify(site)
        if a.build:
            for command in (['npm','ci','--no-audit','--no-fund'],[sys.executable,'tools/fonts.py'],['npm','run','build'],['npm','run','verify'],['npm','run','static']):
                subprocess.run(command,cwd=site,check=True)
        dest.mkdir()
        site.rename(dest/'site')
        dump(dest/'internal-plan.json',private)
    print('DEMO ONLY' if demo else 'DRAFT — 须通过视觉、数据和来源验收',dest.name)
if __name__=='__main__':
    try:main()
    except (KeyError,ValueError,TypeError,ArithmeticError) as e:raise SystemExit('输入校验失败 '+str(e))
