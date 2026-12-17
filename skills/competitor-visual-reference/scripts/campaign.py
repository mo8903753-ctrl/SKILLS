"""Campaign-specific research, shot planning, and delivery checks."""
import hashlib
import matching
from pathlib import Path
from urllib.parse import urlsplit

TYPES = {'主视觉','真人场景','产品静物','功能演示','概念视觉','技术结构','局部微距','对比','规格','操作序列'}

def need(ok, message):
    if not ok:
        raise SystemExit(message)

def campaign_url(url):
    u = urlsplit(url)
    host = (u.hostname or '').lower().removeprefix('www.')
    if host in ('kickstarter.com', 'indiegogo.com', 'makuake.com'):
        parts = u.path.strip('/').split('/')
        if parts[0] in ('projects', 'project', 'explore') and len(parts)>1:
            length = 3 if host=='kickstarter.com' else 2
            if len(parts)>=length and all(parts[:length]):
                return host+'/'+('/'.join(parts[:length])).lower()
    return None

def compile_plan(spec, refs, products, counts, shortfall, legacy=None):
    def lookup(key):
        need(key in refs and refs[key]['category'] not in ('排除','待分类'),f'请先看图分类 {key}')
        r=refs[key]
        path=Path(r['file'])
        need(path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest()==r['sha256'],f'参考图损坏 {key}')
        return r
    seen=set()
    found={'related':0,'cross':0}
    for c in spec.get('campaigns',[]):
        page=campaign_url(c['page'])
        need(page and page not in seen,'众筹项目需要唯一项目页')
        need(c['group'] in found and c['why'].strip(),'写明项目分类与借鉴点')
        need(any(campaign_url(s['page'])==page for s in lookup(c['ref'])['sources']),'项目和素材来源不符')
        seen.add(page)
        found[c['group']]+=1
    enough=counts['direct']>=6 and counts['cross']>=3 and found['related']>=5 and found['cross']>=1
    need(enough or (shortfall or '').strip(),'补足官网及两组众筹案例，或如实记录扩搜后的缺口')
    new={}
    points=set()
    names=set()
    for p in spec.get('points',[]):
        pid=p['id']
        name=p['name'].strip()
        need(pid.isascii() and pid.isalnum() and pid not in points and name and name not in names,'卖点编号和名称须唯一')
        points.add(pid)
        names.add(name)
        need(p['evidence'].strip(),'缺少我方卖点依据')
        shots=p['shots']
        need(3<=len(shots)<=5,f'{name} 需要 3–5 张独立画面')
        ideas=set()
        for ix,s in enumerate(shots,1):
            ref=s['ref']
            r=lookup(ref)
            issue=matching.primary_issue(r,pid)
            need(not issue,f'{pid} 第 {ix} 张 {ref} · {issue}')
            idea=s['idea'].strip()
            need(idea and idea not in ideas and s['borrow'].strip(),'须说明独立创意与借鉴方式')
            ideas.add(idea)
            need(s['type'] in TYPES and s['mode'] in ('A','B'),'错误的画面类型或版本')
            need(s['product'] in products,'缺少对应产品角度')
            if s['type']=='概念视觉':
                need(r.get('concept_ok') is True and r.get('mechanism','').strip() and
                     any(x['type'] in ('image','background','poster') for x in r['sources']),
                     '概念视觉须有已审核的优秀竞品原始图片和具体表达方法')
            key=f"{pid}-{ix}-{ref}-{s['mode']}"
            new[key]=dict(ref=ref,mode=s['mode'],variant=ix,point=pid,name=name,
                          evidence=p['evidence'],kind=s['type'],idea=idea,borrow=s['borrow'],
                          product=s['product'])
            # Only unchanged shots already stored by an earlier version may lack a brief.
            if 'match_brief' not in s and (legacy or {}).get(key)==new[key]:
                continue
            try:
                matching.validate_brief(s.get('match_brief'))
            except SystemExit as error:
                raise SystemExit(f'{key} · {error}') from None
            new[key]['match_brief']=s['match_brief']
    need(new,'未提供卖点')
    return new,found

def progress(rows):
    result={}
    for row in rows:
        if row.get('paused') or 'point' not in row:continue
        p=result.setdefault(row['point'],dict(name=row['name'],planned=0,passed=0,exhausted=0))
        p['planned']+=1
        p['passed']+=int(row['status']=='通过')
        p['exhausted']+=int(row['status']=='耗尽')
    return result

def validate_record(job,a,refs,products):
    need(a.get('method')=='image_generation' and a.get('mixed') is False,
         '仅接受生图工具直接输出的完整位图，禁止混合制作')
    need(a['product']==job['product'],'使用计划中的产品角度')
    if a['status']=='pass':
        matching.check_pass(job,a)
        need(a.get('visual_check') is True,'尚未完成视觉检查')
        need(job['kind']!='概念视觉' or a.get('illustration') is True,'概念图须标明示意性质')
        need(not a.get('files') or all(Path(f).is_file() for f in a['files']),'缺少工具原图')

def validate_winners(rows,refs,products):
    existing={r['sha256'] for r in [*refs.values(),*products.values()]}
    for row in rows:
        if row.get('paused') or 'point' not in row:continue
        for a in row['history']:
            validate_record(row,a,refs,products)
            if a['status']=='pass':
                h=a['outputs'][a.get('winner',0)]['sha256']
                need(h not in existing,'原始素材或相同成图不可重复计数')
                existing.add(h)
