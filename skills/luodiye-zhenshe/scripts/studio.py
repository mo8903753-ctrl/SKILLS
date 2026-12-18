"""Local project catalog, review board and append-only generation records. Run inside one project."""
import sys,json,hashlib,shutil,subprocess,re
from datetime import datetime, timezone
from pathlib import Path as P
from PIL import Image,ImageOps
sys.dont_write_bytecode=True
import campaign, matching, visual_rules
from urllib.parse import urlsplit

def require(test,msg):
    if not test: raise SystemExit(msg)
def load(path):
    return json.loads(P(path).read_text(encoding="utf8"))
def save(path,value,exclusive=False):
    p=P(path)
    data=json.dumps(value,ensure_ascii=False,indent=2)
    if exclusive:
        with p.open("x",encoding="utf8") as f:f.write(data)
    else:
        tmp=p.with_suffix(".tmp")
        tmp.write_text(data,encoding="utf8")
        tmp.replace(p)
def digest(path):
    with P(path).open("rb") as f:
        h=hashlib.sha256()
        for part in iter(lambda:f.read(1048576),b''):h.update(part)
        return h.hexdigest()
def stamp():
    return datetime.now(timezone.utc).isoformat()
def picture(path,folder):
    h=digest(path)
    with Image.open(path) as im:
        im.load()
        ext={'JPEG':'jpg','PNG':'png','WEBP':'webp','GIF':'gif','AVIF':'avif','TIFF':'tiff','BMP':'bmp'}.get(im.format)
        if not ext:raise ValueError("unknown image")
        size=list(im.size)
        thumb=P("thumbs")/(h+".jpg")
        thumb.parent.mkdir(exist_ok=True)
        if not thumb.exists():
            im.thumbnail((560,560))
            ImageOps.exif_transpose(im).convert("RGB").save(thumb,quality=88)
    target=P(folder)/(h+'.'+ext)
    target.parent.mkdir(parents=True,exist_ok=True)
    if not target.exists():shutil.copyfile(path,target)
    require(digest(target)==h,"stored file damaged")
    return dict(file=str(target),sha256=h,size=size,thumb=str(thumb))
def safeurl(s):
    u=urlsplit(s)
    require(u.scheme in ['http','https'] and u.hostname and not u.username and not u.password and
            not re.search(r'(?i)(token|secret|signature|api.key|auth)=|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}',s),"use sanitized public URL")
def frame(video,seconds):
    ff=shutil.which("ffmpeg")
    if not ff:
        import imageio_ffmpeg
        ff=imageio_ffmpeg.get_ffmpeg_exe()
    require(float(seconds)>=0,"negative timestamp")
    out=P("frames")/(digest(video)[:16]+"-"+str(float(seconds))+".png")
    out.parent.mkdir(exist_ok=True)
    if not out.exists():
        subprocess.run([ff,"-loglevel","error","-n","-ss",str(float(seconds)),"-i",video,"-frames:v","1",str(out)],check=True)
    with Image.open(out) as im:im.load()
    print(out)

def catalog(paths):
    issues=[]
    for path in paths:
        for r in load(path):
            require(r["brand"] in brands,"unknown brand")
            if not r.get("file") or r.get("type")=="video":
                issues.append([path,r.get("key"),r.get("status","video")]);continue
            for k in ("page","url"):safeurl(r[k])
            try:pic=picture(r["file"],"library")
            except (OSError,ValueError,Image.DecompressionBombError):
                issues.append([path,r["file"],"invalid"]);continue
            key='R'+pic["sha256"][:14]
            item=refs.setdefault(key,dict(**pic,sources=[],category="待分类",note=""))
            require(item["sha256"]==pic["sha256"],"hash conflict")
            src={k:r[k] for k in ('brand','page','url','type','at','seconds') if k in r}
            if src not in item['sources']:item['sources'].append(src)
    save("refs.json",refs)
    save("import-issues.json",issues)
    print(len(refs),"unique images,",len(issues),"review rows in last import")

def coverage():
    used={s['brand'] for r in refs.values() if r["category"] not in ("待分类","排除")
          for s in r["sources"] if (not campaign.campaign_url(s["page"]) if campaign_mode else campaign.official(s,brands))}
    return {k:sum(b in used and v['group']==k for b,v in brands.items()) for k in ['direct','cross']}

def legacy_shots():
    return {k:{f:x for f,x in j.items() if f!='paused'} for k,j in jobs.items() if 'match_brief' not in j}

def website_guard(active,refs,products,project,point=None):
    require(P('landing-plan.json').is_file(),'旧清单仅可查看，请按卖点补齐主参考后重新 plan')
    spec=load('landing-plan.json')
    require(spec.get('product')==project['product'],'当前产品与计划不符')
    expected=campaign.web_plan(spec,refs,products,project['brands'],point=point)
    now={k:j for k,j in active.items() if not j.get('paused') and (point is None or j.get('point')==point)}
    require(now==expected,'卖点计划与当前任务不一致，检查主图、产品和对应依据')

def check_shot(job):
    matching.primary(refs[job["ref"]],job.get("point"))
    if campaign_mode:
        spec=load("campaign-plan.json")["spec"]
        point=next((p for p in spec["points"] if p["id"]==job["point"]),None)
        require(point and 1<=job["variant"]<=len(point["shots"]),"找不到计划镜头")
        shot=point["shots"][job["variant"]-1]
        require(shot["ref"]==job["ref"] and shot.get("match_brief")==job.get("match_brief"),
                "镜头主图或卖点对应记录与计划不符")
    if "match_brief" in job:
        matching.validate_brief(job["match_brief"])

def plan(selection):
    require(selection["product"]==project["product"],"wrong product")
    require(not campaign_mode,'历史项目只读')
    counts=coverage()
    profile=selection.get('profile','classic')
    if P('landing-plan.json').exists():
        require(load('landing-plan.json').get('profile','classic')==profile,'切换生产规格请另建目录')
    require(profile=='portfolio' or P('landing-plan.json').exists() or project.get('scope')=='single',
            '新建完整项目请用 profile=portfolio，单图请在 project.json 设 scope=single')
    if counts["direct"]<8 or counts["cross"]<6:
        require(project.get('shortfall'),"research incomplete: expand or document genuine shortfall")
    selection=visual_rules.clean(selection)
    new=campaign.web_plan(selection,refs,products,brands)
    if profile=='portfolio':
        for point in selection['points']:
            for item in point['pool']:
                ref=refs[item['ref']]
                require(P(ref['file']).is_file() and digest(ref['file'])==ref['sha256'],'参考池原件缺失或受损')
    # Scope attempts to a logical slot, even after a different agent takes over.
    for row in new.values():
        chain=[(k,j) for k,j in jobs.items() if j.get('point')==row['point']
               and j.get('variant')==row['variant'] and history(k)]
        if chain:
            active=[j for k,j in chain if not j.get('paused')]
            prior={j['ref'] for k,j in chain}
            require(len(prior|{row['ref']})<=2,'每个位置最多更换一次主参考')
            require(all(j['mode']==row['mode'] and j['route']==row['route'] for k,j in chain),
                    '不可通过改模式或方向重置记录')
            if active and active[0]['ref']!=row['ref']:
                require(row['ref'] not in prior,'不能重新激活旧主参考')
                records=next(history(k) for k,j in chain if not j.get('paused'))
                require(sum(1+a.get('prior_attempts',0) for a in records)>=4 and
                        not any(a['status']=='pass' for a in records),'当前参考尚未耗尽或已通过')
    for key,row in new.items():
        r=refs[row['ref']]
        require(P(r['file']).is_file() and digest(r['file'])==r['sha256'],'请核实主参考原件')
        if history(key):
            require({k:v for k,v in jobs[key].items() if k!='paused'}==row,'已有生成记录，不能覆盖原匹配依据')
    for oldkey,old in jobs.items():
        if oldkey in new or old.get('paused') or not history(oldkey):continue
        require(any(j['point']==old['point'] and j['variant']==old['variant'] for j in new.values()),
                '已开始的位置不能从计划中消失，请保留或按原位置换参考')
    commit_plan(new,selection)
    save('landing-plan.json',selection)

def commit_plan(new,selection):
    if not new:print("selection cleared; previous attempts retained")
    for key in set(jobs)-set(new):
        if history(key):new[key]=dict(jobs[key],paused=True)
    P("selections").mkdir(exist_ok=True)
    save(P("selections")/("selection-"+stamp().replace(":","-")+".json"),selection,True)
    save("jobs.json",new)
    print(len(new),"jobs including paused history")

def history(key):
    return [load(p) for p in sorted((P("trials")/key).glob("*/record.json"))]

def allowed_aux(item,job):
    for ref in refs.values():
        if ref['sha256']==item['sha256']:
            matching.primary(ref,job.get('point'))

def cast(spec):
    require(spec["product"]==project["product"],"wrong product")
    batch=dict(product=project["product"],jobs={})
    for k,j in jobs.items():
        if j.get("paused"): continue
        row=spec["shots"].get(k,spec["shots"].get(j["ref"]))
        if row is None:
            if k in casting.get("jobs",{}):batch["jobs"][k]=casting["jobs"][k]
            continue
        require(isinstance(row.get("roles"),dict),"declare roles or empty object for no faces")
        if not row["roles"]:require(row.get("no_faces") is True,"confirm no visible faces")
        visible=row.get("visible_faces")
        require(type(visible) is int and visible>=0 and visible==len(row["roles"]),
                "先核实主图中需保留的可辨人脸数；按角色逐个提供真人照")
        require(not (visible and row.get('no_faces')), "不可把有面孔的图注册为无脸")
        require(row.get("framing","").strip() and row.get("background","").strip(),"登记原片机位与布景")
        scene=row.get("scene")
        if scene:
            require(scene.get("source"),"scene source required")
            scene=dict(**picture(scene["file"],"casting/places"),source=scene["source"])
            allowed_aux(scene,j)
        roles=[]
        for name,options in row["roles"].items():
            require(name.strip() and isinstance(options,list),"supply ranked options per role")
            candidates=[]
            for code in options:
                c=spec["models"][code]
                require(re.fullmatch(r'[A-Za-z0-9_-]+',code) and c["note"].strip() and c["source"].strip(),"incomplete candidate")
                pic=picture(c["file"],"casting/faces")
                allowed_aux(pic,j)
                require(pic["sha256"]!=refs[j["ref"]]["sha256"],"competitor image is not a model reference")
                ok=c.get("verified") is True and bool(str(c.get("evidence") or "").strip()) and j["mode"] in c.get("modes",[])
                internal=(project.get("internal_study") is True and c.get("ordinary_adult") is True and
                          c.get("source_use")=="internal" and bool(project.get("internal_instruction","").strip()))
                candidates.append(dict(**pic,id=code,source=c["source"],note=c["note"],ok=ok or internal,
                                       internal_only=internal and not ok))
            pick=next((c['id'] for c in candidates if c['ok']),None)
            old=casting.get("jobs",{}).get(k,{}).get("roles",[])
            previous=next((r for r in old if r["name"]==name and r.get("manual")),None)
            if previous:
                photo=next((c for c in previous["candidates"] if c["id"]==previous["pick"]),None)
                if photo:
                    require(any(c["id"]==photo["id"] and c["sha256"]==photo["sha256"] for c in candidates),
                            "retain manually selected photo in list or choose another before replacing")
                    pick=photo["id"]
            roles.append(dict(name=name,candidates=candidates,pick=pick,manual=bool(previous)))
        batch['jobs'][k]=dict(visible_faces=visible,framing=row['framing'],background=row['background'],primary=refs[j['ref']],mode=j['mode'],roles=roles,scene=scene)
    require(batch["jobs"],"no matching active shots")
    return batch

def choose(batch,selection):
    require(selection.get('product')==project['product'] and selection.get("revision")==batch["revision"],"stale picks")
    for k,picks in selection['picks'].items():
        require(k in batch['jobs'] and k in jobs and not jobs[k].get("paused"),"inactive casting job")
        byname={r['name']:r for r in batch["jobs"][k]["roles"]}
        for name,code in picks.items():
            require(name in byname and any(c["ok"] and c["id"]==code for c in byname[name]["candidates"]),"model unavailable for this use")
            byname[name]["pick"]=code
            byname[name]["manual"]=True
    return batch

def write_cast(batch):
    batch["revision"]=stamp().replace(":","-")
    P("casting").mkdir(exist_ok=True)
    save("casting/"+batch["revision"]+".json",batch,True)
    save("casting.json",batch)
    html=P(__file__).with_name("casting.html").read_text(encoding="utf8")
    P("casting.html").write_text(html.replace("__CAST__",json.dumps(batch,ensure_ascii=False).replace("<",r"\u003c")),encoding="utf8")

def casting_for(key):
    row=casting.get("jobs",{}).get(key)
    if not row:return None
    faces={}
    for role in row["roles"]:
        face=next((c for c in role['candidates'] if c['ok'] and c['id']==role['pick']),None)
        if not face:return None
        faces[role["name"]]=face
    if row.get("visible_faces")!=len(faces) or not row.get("framing") or not row.get("background"):return None
    if row['primary']['sha256']!=refs[jobs[key]['ref']]['sha256']:return None
    if any(f.get("internal_only") for f in faces.values()) and not project.get("internal_study"):return None
    if len({f["sha256"] for f in faces.values()})!=len(faces):return None
    return dict(revision=casting["revision"],faces=faces,scene=row["scene"],framing=row["framing"],background=row["background"])

def required_cast(key):
    data=casting_for(key)
    require(data is not None,"missing casting or authorized face: "+key)
    for p in [*data["faces"].values(),data["scene"]]:
        if p:
            allowed_aux(p,jobs[key])
            require(digest(p["file"])==p["sha256"],"casting file changed")
    return data

def inputs_for(key,data,view,more):
    primary=refs[jobs[key]["ref"]]
    require(view in products and all(p in products for p in more),"产品视角错误")
    order=[primary,*data["faces"].values(),products[view],*[products[x] for x in more]]
    if data["scene"]: order.append(data["scene"])
    for p in order:
        require(digest(p["file"])==p["sha256"],"参考文件与项目登记不符")
    require(len(order)<=5,"内置生图最多 5 张，优先减少重复角度和额外环境图")
    return [p["file"] for p in order]

def repair_input(hist,selector):
    require(not campaign_mode and isinstance(selector,str) and re.fullmatch(r"[1-9][0-9]*:[0-9]+",selector),"修复底稿用轮次:图片下标")
    i,j=map(int,selector.split(":"))
    require(i<=len(hist) and hist[i-1]["status"]=="fail" and j<len(hist[i-1]["outputs"]),"修复需同任务已生成的失败稿")
    pic=hist[i-1]["outputs"][j]
    require(digest(pic["file"])==pic["sha256"],"修复底稿已变更")
    return pic["file"]

def preflight(key,*views):
    require(key in jobs and not jobs[key].get("paused"),"inactive job")
    hist=history(key)
    require(sum(1+x.get("prior_attempts",0) for x in hist)<4 and not any(x['status']=='pass' for x in hist),"job closed")
    repair=None
    if views and views[0]=="--repair":
        require(len(views)>1,"缺少修复底稿")
        repair=repair_input(hist,views[1])
        views=views[2:]
    check_shot(jobs[key])
    data=required_cast(key)
    view=jobs[key].get('product') or (views[0] if views else next(iter(products)))
    more=views if jobs[key].get('product') else views[1:]
    order=inputs_for(key,data,view,more)
    if repair:
        order.insert(0,repair)
        require(len(order)<=5,"局改输入超过五张，先减少辅助图")
    print(json.dumps(dict(referenced_image_paths=[str(P(f).resolve()) for f in order],inputs=order,framing=data["framing"],background=data["background"],shot=jobs[key],primary=refs[jobs[key]['ref']]['file'],products={k:p["file"] for k,p in products.items()},
        faces={k:p["file"] for k,p in data["faces"].items()},scene=data["scene"]["file"] if data["scene"] else None),ensure_ascii=False))

def check_inputs(a):
    require(isinstance(a.get("inputs"),list),"missing input list")
    paths={P(f).resolve() for f in a["inputs"]}
    for item in [refs[a["primary"]],products[a["product"]]]:
        require(P(item["file"]).resolve() in paths,"use archived primary and product paths as image inputs")

def record(key,path):
    require(key in jobs and not jobs[key].get("paused"),"inactive job")
    job=jobs[key]
    hist=history(key)
    require(sum(1+x.get("prior_attempts",0) for x in hist)<4 and not any(x["status"]=="pass" for x in hist),"job closed")
    a=visual_rules.clean(load(path))
    for k in ("tool","qa","status","primary","product","files"):
        require(k in a and (k=="files" or a[k]),"missing "+k)
    require(a["status"] in ("pass","fail","error"),"bad status")
    require(a["primary"]==job["ref"] and a["product"] in products,"wrong reference")
    require(isinstance(a["files"],list) and bool(a["files"])==(a["status"]!="error"),"provide all output files or log error")
    require(type(a.get("prior_attempts",0)) is int and a.get("prior_attempts",0)>=0 and
            len(hist)+sum(x.get("prior_attempts",0) for x in hist)+a.get("prior_attempts",0)<4,"超出调用次数")
    if a["status"]=="pass":check_shot(job)
    campaign.validate_record(job,a,refs,products)
    if not campaign_mode and a['status']=='pass':
        used={p['sha256'] for p in [*refs.values(),*products.values()]}
        for k,j in jobs.items():
            if j.get('paused'):continue
            for previous in history(k):
                if previous['status']=='pass':
                    used.add(previous['outputs'][previous.get('winner',0)]['sha256'])
        winner=a.get('winner',0)
        require(type(winner) is int and 0<=winner<len(a['files']),'wrong winner')
        require(digest(a['files'][winner]) not in used,'主参考、产品图或其他方案成图不可重复计数')
    check_inputs(a)
    data=required_cast(key)
    paths={P(f).resolve() for f in a["inputs"]}
    required={P(p["file"]).resolve() for p in [*data["faces"].values(),data["scene"]] if p}
    require(required<=paths,"missing selected face or scene")
    require(all(P("casting").resolve() not in f.parents or f in required for f in paths),"unselected casting input")
    prefix=[refs[job["ref"]]["file"],*[p["file"] for p in data["faces"].values()],products[a["product"]]["file"]]
    actual=[P(f).resolve() for f in a["inputs"]]
    if "repair" in a:
        base=P(repair_input(hist,a["repair"])).resolve()
        require(actual and actual[0]==base,"局改底稿应排首位")
        actual=actual[1:]
        paths.discard(base)
    require(actual[:len(prefix)]==[P(f).resolve() for f in prefix],"必须竞品主图在首位，然后真人身份照，再产品图")
    require(len(a["inputs"])<=5 and paths<=required | {actual[0]} | {P(p["file"]).resolve() for p in products.values()},
            "首轮不得使用未登记图像")
    if a["status"]=="pass":
        require(all(a.get("match",{}).get(k) is True for k in ["framing","background","light","identity","contact","product"]),
                "未逐项核对竞品、真人和产品")
    a["casting"]=data
    if hist:require(a.get("change"),"record retry change")
    if a["status"]=="pass":require(0<=a.get("winner",0)<len(a["files"]),"wrong winner")
    d=P("trials")/key/str(len(hist)+1)
    pics=[picture(p,d/("image-"+str(i+1))) for i,p in enumerate(a.pop("files"))]
    d.mkdir(exist_ok=True,parents=True)
    save(d/"record.json",dict(**a,outputs=pics,at=stamp(),job=key,mode=job["mode"],attempt=len(hist)+1),True)
    ledger[str(d/"record.json")]=digest(d/"record.json")
    save("ledger.json",ledger)
    print(key,len(hist)+1,a["status"])

def board(check=False):
    rows=[]
    for k,v in jobs.items():
        hist=history(k)
        status="暂停" if v.get("paused") else "通过" if hist and hist[-1]["status"]=="pass" else "耗尽" if sum(1+x.get("prior_attempts",0) for x in hist)>=4 else "待重试" if hist else "待生成"
        issue=matching.primary_issue(refs[v['ref']],v.get('point')) if not v.get('paused') else ''
        rows.append(dict(**v,key=k,status=status,history=hist,primary_issue=issue))
    outputs=[p for row in rows for a in row["history"] for p in a["outputs"]]
    if check:
        for row in rows:
            for trial in row["history"]:
                data=trial.get("casting")
                if data:
                    for p in [*data["faces"].values(),data["scene"]]:
                        if p:
                            if not row.get("paused") and not campaign_mode:allowed_aux(p,row)
                            require(digest(p["file"])==p["sha256"],"damaged casting reference")
        for p in list(products.values())+list(refs.values())+outputs:
            require(digest(p["file"])==p["sha256"],"damaged "+p["file"])
            with Image.open(p["file"]) as im:im.load()
        for row in rows:
            require(row['ref'] in refs and len(row['history'])<=4,"broken job")
            if not row.get('paused') and not campaign_mode:check_shot(row)
            for a in row['history']:
                if not row.get('paused') and not campaign_mode:matching.check_pass(row,a)
                require(a['primary']==row['ref'] and a['product'] in products,"broken trace")
    ks=load('campaign-plan.json') if campaign_mode and P('campaign-plan.json').exists() else {}
    if not campaign_mode:
        issues={}
        for point in {j.get('point') for j in jobs.values() if not j.get('paused')}:
            try:website_guard(jobs,refs,products,project,point)
            except SystemExit as error:issues[point]=str(error)
        for row in rows:
            if not row.get('paused') and row.get('point') in issues:
                row['primary_issue']=issues[row.get('point')]
        if check:
            website_guard(jobs,refs,products,project)
            campaign.validate_winners(rows,refs,products)
    if check and campaign_mode:
        require(ks,"需要 Campaign 计划")
        expected,_=campaign.compile_plan(ks["spec"],refs,products,coverage(),project.get("shortfall"),legacy_shots())
        require(expected=={k:v for k,v in jobs.items() if not v.get("paused")},"镜头与计划不同")
        campaign.validate_winners(rows,refs,products)
    repeated=matching.repeated_evidence(rows)
    data=dict(repeated=repeated,styleOnly=matching.STYLE_ONLY,campaign=campaign_mode,ks=ks,hasCast=bool(casting),title=project["product"],brands=brands,coverage=coverage(),refs=refs,products=products,rows=rows,gap=project.get('shortfall',''))
    html=P(__file__).with_name("board.html").read_text(encoding="utf8")
    P("index.html").write_text(html.replace("__STATE__",json.dumps(visual_rules.clean(data),ensure_ascii=False).replace("<",r"\u003c")),encoding="utf8")
    pending=[r["key"] for r in rows if r["status"].startswith("待")]
    blocked=[k for k in pending if casting_for(k) is None]
    conflicts={r['key']:r['primary_issue'] for r in rows if r['primary_issue']}
    summary=dict(ready=[k for k in pending if k not in blocked and k not in conflicts],blocked_primary=conflicts,blocked_cast=blocked,coverage=coverage(),refs=len(refs),jobs=len(rows),images=len(outputs),pending=pending,
                 passed=[r["key"] for r in rows if r["status"]=="通过"],paused=[r["key"] for r in rows if r["status"]=="暂停"],
                 exhausted=[r["key"] for r in rows if r["status"]=="耗尽"],shortfall=data["gap"])
    summary['repeated_evidence']=repeated
    summary['matching']={r['key']:dict(fit=r['match_brief']['fit'],
        required_text=r['match_brief']['required_text'],
        functional_review=r['history'][-1].get('functional_review') if r['status']=='通过' else None)
        for r in rows if 'match_brief' in r and not r.get('paused')}
    summary['without_brief']=[r['key'] for r in rows if 'match_brief' not in r and not r.get('paused')]
    summary['points']=campaign.progress(rows)
    if campaign_mode:summary['campaigns']=ks.get('counts',{})
    save("report.json",summary)
    print(json.dumps(summary,ensure_ascii=False))
    if check:require(not summary["exhausted"],"本批有镜头重试耗尽，不能报全量通过")
    if check:require(any(not r.get("paused") for r in rows) and not pending,"production paused or pending")

if __name__=="__main__":
    cmd,*args=sys.argv[1:]
    if cmd=="frame":frame(*args);sys.exit()
    project=load("project.json")
    campaign_mode=project.get("mode","landing")=="campaign"
    require(project.get("mode","landing") in ("campaign","landing"),"mode: campaign or landing")
    brands=project["brands"]
    require(len({b.strip().casefold() for b in brands})==len(brands),"duplicate brand")
    for b,v in brands.items():
        safeurl(v["site"])
        require(v["group"] in ("direct","cross","campaign") and v["why"].strip(),"invalid brand")
    if not P("products.json").exists():
        require(project['photos'] and project["product"],"missing product")
        save("products.json",dict(title=project["product"],pics={k:picture(p,"product") for k,p in project["photos"].items()}),True)
    snapshot=load("products.json")
    require(snapshot["title"]==project["product"],"use a fresh project directory")
    products=snapshot["pics"]
    refs=load("refs.json") if P("refs.json").exists() else {}
    jobs=load("jobs.json") if P("jobs.json").exists() else {}
    require(all((("point" in v and "route" not in v)==campaign_mode) for v in jobs.values()),"请为不同模式分别建目录")
    if campaign_mode:
        require(cmd in ('board','check'),'历史 Campaign 仅供查看和复核，新项目请按网页卖点建档')
    elif cmd in ('preflight','record'):
        require(args and args[0] in jobs and not jobs[args[0]].get('paused'),'inactive job')
        website_guard(jobs,refs,products,project,jobs[args[0]].get('point'))
    ledger=load("ledger.json") if P("ledger.json").exists() else {}
    actual={str(p):digest(p) for p in P("trials").glob("*/*/record.json")}
    require(actual==ledger,"incomplete trial history: recover original records before proceeding")
    require(all(P(path).parts[1] in jobs for path in ledger),"job missing from plan")
    require(all(not v.get("paused") or history(k) for k,v in jobs.items()),"missing paused history")
    casting=load("casting.json") if P("casting.json").exists() else {}
    if casting:require(casting["product"]==project["product"] and casting==load("casting/"+casting["revision"]+".json"),"casting snapshot mismatch")
    if not campaign_mode and cmd in ("preflight","record"):
        for row in jobs.values():
            if row.get("paused") or row.get("point")!=jobs[args[0]].get("point"):continue
            r=refs[row["ref"]]
            require(P(r["file"]).is_file() and digest(r["file"])==r["sha256"],"主参考原件缺失或已变化")
    if cmd=="cast":casting=cast(load(args[0]));write_cast(casting)
    elif cmd=="choose":casting=choose(casting,load(args[0]));write_cast(casting)
    elif cmd=="preflight":preflight(*args);sys.exit()
    elif cmd=="import":catalog(args)
    elif cmd=="tag":
        for k,v in load(args[0]).items():
            require(v["category"] and v["note"],"missing review")
            if "style_only_for" in v:
                points=v["style_only_for"]
                require(isinstance(points,list) and all(matching.written(x) for x in points),"style_only_for 填卖点编号数组")
                refs[k]["style_only_for"]=points
            refs[k].update(category=v["category"],note=v["note"])
            if "concept_ok" in v:
                refs[k].update(concept_ok=v.get("concept_ok") is True,mechanism=v.get("mechanism",""),selling=v.get("selling",""))
        save("refs.json",refs)
    elif cmd=="plan":plan(load(args[0]));jobs=load("jobs.json")
    elif cmd=="record":record(*args)
    elif cmd not in ("board","check"):raise SystemExit("import | tag | plan | cast | choose | preflight | record | board | check | frame")
    board(cmd=="check")
