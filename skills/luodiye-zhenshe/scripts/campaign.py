"""Website-first sales point planning, review, and historical campaign records."""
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
    return compile_points(spec,products,lookup,legacy=legacy),found

def official(src,brands):
    if campaign_url(src['page']):return False
    brand=brands.get(src['brand'],{})
    host=(urlsplit(src['page']).hostname or '').lower()
    site=(urlsplit(brand.get('site','')).hostname or '').lower().removeprefix('www.')
    return bool(site and (host==site or host.endswith('.'+site)))

def web_plan(spec,refs,products,brands,point=None):
    need(isinstance(spec.get('points'),list) and spec['points'] and 'items' not in spec,
         '按卖点提交 points，按计划类型核对主参考与 match_brief。图库勾选仅为候选')
    def lookup(key):
        need(key in refs,'主参考未入库')
        r=refs[key]
        need(r.get('sources') and matching.observation(r.get('note')),'缺主参考来源或审图说明')
        need(r['sha256'] not in {p['sha256'] for p in products.values()},'产品原图不能代替主参考')
        return dict(r,official=any(official(x,brands) for x in r['sources']))
    group=spec['points']
    if point is not None:
        group=[p for p in group if p.get('id')==point]
    profile=spec.get('profile','classic')
    need(profile in ('portfolio','classic'), 'profile 必须为 portfolio 或 classic')
    return compile_points(dict(points=group,profile=profile),products,lookup,web=True)

def compile_points(spec,products,lookup,legacy=None,web=False):
    new={}
    points=set()
    names=set()
    for p in spec.get('points',[]):
        if web:
            need(isinstance(p,dict) and all(matching.observation(p.get(x)) for x in ('id','name','evidence')),
                 '缺卖点编号、名称或本品证据')
        pid=p['id']
        name=p['name'].strip()
        need(pid.isascii() and pid.isalnum() and pid not in points and name and name not in names,'卖点编号和名称须唯一')
        points.add(pid)
        names.add(name)
        need(p['evidence'].strip(),'缺少我方卖点依据')
        shots=p.get('shots')
        if web:
            portfolio=spec['profile']=='portfolio'
            if portfolio:
                pool=p.get('pool')
                need(isinstance(pool,list) and len(pool)>=8, f'{pid} 需要至少八张有效参考')
                families=set()
                hashes=set()
                reviewed={}
                for entry in pool:
                    rid=entry['ref']
                    ref=lookup(rid)
                    matching.primary(ref,pid)
                    family=entry.get('original','').strip().casefold()
                    need(family and family not in families and ref['sha256'] not in hashes and rid not in reviewed,
                         '重复原图或变体，核对 original 和文件哈希')
                    families.add(family)
                    hashes.add(ref['sha256'])
                    matching.validate_brief(entry.get('match_brief'))
                    need(ref['official'] or matching.observation(entry.get('fallback_reason')), '补充来源需说明原因')
                    reviewed[rid]=entry['match_brief']
                need(isinstance(shots,list) and 6<=len(shots)<=8,'每卖点需 6–8 套独立候选')
                routes=[s.get('direction') for s in shots]
                need(set(routes)==set('ABC') and min(routes.count(k) for k in 'ABC')>=2,'A/B/C 各至少两套')
                need(all(s['ref'] in reviewed and reviewed[s['ref']]==s.get('match_brief') for s in shots),
                     '候选必须与审过的参考及动作证据对应')
            else:
                need(isinstance(shots,list) and len(shots)==4,f'{name} 须选四张有效主参考，分别制作四套。多余的保留在图库')
        else:
            need(3<=len(shots)<=5,f'{name} 需要 3–5 张独立画面')
        originals=set()
        ideas=set()
        for ix,s in enumerate(shots,1):
            if web:
                need(isinstance(s,dict) and all(matching.observation(s.get(x)) for x in ('ref','product','type','idea','borrow')),
                     f'{pid} 第 {ix} 套缺主参考、产品角度、类型、画面任务或借鉴方式')
                need(s.get('mode') in ('A','B') and type(s.get('n',1)) is int and s.get('n',1)==1,
                     '每套只选一种模式，变体不能重复计数')
            ref=s['ref']
            r=lookup(ref)
            if web:
                need(r['sha256'] not in originals, f'{pid} 同一主图不能重复计数')
                originals.add(r['sha256'])
                need(r['official'] or matching.observation(s.get('fallback_reason')),
                     f'{pid} 优先使用品牌官网，请说明官网扩搜经过和补充来源的必要性')
                matching.validate_brief(s.get('match_brief'))
                brief=s['match_brief']
                need(brief['action'].strip()!=brief['result'].strip(),'分开写本品动作与可见结果')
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
            if web:
                new[key].update(website=r['official'],route=s['direction'] if portfolio else 'ABCD'[ix-1],fallback_reason=s.get('fallback_reason',''))
            # Only unchanged shots already stored by an earlier version may lack a brief.
            if 'match_brief' not in s and (legacy or {}).get(key)==new[key]:
                continue
            try:
                matching.validate_brief(s.get('match_brief'))
            except SystemExit as error:
                raise SystemExit(f'{key} · {error}') from None
            new[key]['match_brief']=s['match_brief']
    need(new,'未提供卖点')
    return new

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
        if 'route' in job:matching.validate_brief(job.get('match_brief'))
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
