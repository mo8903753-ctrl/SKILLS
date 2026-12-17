"""Project-local page review. No pixel editing, no image API calls."""
import sys
sys.dont_write_bytecode = True
import json
from pathlib import Path as P
import matching, visual_rules
from studio import website_guard, require, load, save, digest, picture, stamp, history

BOOK = P("visual.json")
FIELDS = ("canvas", "background", "accent", "type", "radius", "graphics", "ui", "spacing", "photography")
ALLOWED = {"底色", "重点色", "说明卡片", "装饰按钮", "圆角", "图标", "标注线", "标签"}
PROTECTED = {"真人场景", "真实场景", "实拍", "纪实摄影"}

def first(key):
    h = history(key)
    if not h or h[-1]["status"] != "pass":
        return None
    a = h[-1]
    matching.check_pass(jobs[key], a)
    p = a["outputs"][a.get("winner", 0)]
    require(digest(p["file"]) == p["sha256"], "首轮原图已变化")
    return p

def spent(key):
    h = history(key)
    return len(h) + sum(a.get("prior_attempts",0) for a in h)

def versions(key):
    out = []
    for f in sorted((P("revisions") / key).glob("*/record.json")):
        v = load(f)
        if v.get("image"):
            require(digest(v["image"]["file"]) == v["image"]["sha256"], "调整稿已变化")
        out.append(v)
    return out

def protected(k):
    return shots[k]["scene"] is not False or jobs[k].get("kind") in PROTECTED

def edit(k, args):
    for key in shots:
        h = history(key)
        require(first(key) or len(h)>=4 or shots[key].get("blocked_reason","").strip(),
                "先完成首轮或记录具体阻塞")
    require(k in shots and first(k), "只调整已通过的首轮图")
    require(not protected(k), "实拍、人物、真实场景及未分类图锁定")
    item = shots[k]
    fields = item["changes"]
    require(fields and set(fields) <= ALLOWED, "只可修改明确列出的装饰元素")
    master = book["masters"].get(item["master"])
    require(master != k and master in shots and first(master) and not protected(master), "需要本项目已通过的非场景母版")
    require(len(versions(k)) < 4, "单图尝试次数已满，保留原版")
    base, guide = first(k), first(master)
    inputs = [base["file"], guide["file"]]
    spec = dict(inputs=inputs, changes=fields, rules=book["rules"], master=master,
                base=base["sha256"], guide=guide["sha256"])
    if "match_brief" in jobs[k]:
        spec["match_brief"] = jobs[k]["match_brief"]
    if not args:
        print(json.dumps(spec, ensure_ascii=False))
        return
    a = visual_rules.clean(load(args[0]))
    require(a.get("method") == "image_generation" and a.get("mixed") is False, "只允许直接生图")
    require(a["inputs"][:2] == inputs and a["tool"].strip(), "按 preflight 提交实际输入")
    dest = P("revisions") / k / str(len(versions(k)) + 1)
    dest.mkdir(parents=True, exist_ok=True)
    img = picture(a["file"], dest) if a.get("file") else None
    ok = bool(img and a.get("unchanged") is True and a.get("single_pass") is True and a.get("qa","").strip())
    if img:
        w,h = base["size"]
        x,y = img["size"]
        # Allow a one-pixel rounding difference in native output dimensions.
        ok = ok and abs(w*y - h*x) <= max(w,h,x,y) and img["sha256"] not in {base["sha256"],guide["sha256"]}
    extra = {}
    if "match_brief" in spec:
        extra["functional_review"] = a.get("functional_review")
        if img:
            try:
                matching.validate_review(spec["match_brief"], extra["functional_review"])
            except SystemExit as error:
                ok = False
                extra["review_error"] = str(error)
                print(error)
    save(dest / "record.json", dict(**extra, spec=spec, tool=a["tool"], inputs=a["inputs"],
         image=img, at=stamp(), eligible=ok, qa=a.get("qa","")), True)
    book.update(page_pass=False,page_review="")
    save(BOOK, book)
    print("可选" if ok else "仅留档，不可选用")

def review(check):
    rows, selected, used = [], {}, set()
    order = book["order"]
    require(len(order)==len(set(order)) and set(order)==set(shots), "order 需包含全部镜头且无重复")
    for k in order:
        a = shots[k]
        j = jobs[k]
        p = first(k)
        vs = versions(k)
        idx = a["pick"]
        require(type(idx) is int and 0 <= idx <= len(vs), "无此版本")
        chosen = p
        brief = j.get("match_brief")
        base_review = history(k)[-1].get("functional_review") if p and brief else None
        if idx:
            v = vs[idx-1]
            master = book["masters"].get(a["master"])
            require(p and not protected(k) and v["eligible"] and v["spec"]["base"]==p["sha256"], "此版本不可替代原图")
            require(master in shots and not protected(master) and first(master) and
                    v["spec"]["guide"]==first(master)["sha256"] and v["spec"]["changes"]==a["changes"]
                    and v["spec"]["rules"]==book["rules"], "母版或规范已改变，需重新核验")
            if brief:
                require(v["spec"].get("match_brief")==brief, "卖点或图内文字要求已变")
                matching.validate_review(brief, v.get("functional_review"))
            chosen = v["image"]
        if check:
            if idx:
                require(len(vs)<=4,"超出重试上限")
            require(p and type(a["scene"]) is bool and a["single_review"].strip(), f"{k} 缺单图验收或分类")
            require(a["text"] in ("无字","必要标注","产品原有文字"), "检查用字")
            if brief and brief["required_text"]:
                require(a["text"]!="无字", f"{k} 有功能短字，不能标无字")
            require(chosen["sha256"] not in used, "选用了重复图")
            used.add(chosen["sha256"])
        selected[k] = dict(mode=j["mode"], pick=idx, file=chosen["file"] if chosen else None,
                           on_page=a["on_page"], scene=protected(k))
        if brief:
            selected[k].update(match_brief=brief, functional_review=v["functional_review"] if idx else base_review)
        rows.append(dict(key=k, match_brief=brief, functional_review=base_review, title=j.get("name","") + " · " + j.get("kind","") + " · " + j["mode"],
                         base=p, chosen=chosen, on_page=a["on_page"], locked=protected(k), versions=vs, pick=idx))
    state = {k:v for k,v in book.items() if k not in ("page_pass","page_review")}
    footprint = json.dumps([state,selected],ensure_ascii=False,sort_keys=True)
    import hashlib
    current = hashlib.sha256(footprint.encode()).hexdigest()
    if check:
        require(P("review-state.json").exists() and load("review-state.json")["digest"]==current,
                "内容已变化，请刷新并重审页面")
    else:
        if not P("review-state.json").exists() or load("review-state.json")["digest"]!=current:
            book.update(page_pass=False,page_review="")
            save(BOOK,book)
        save("review-state.json",dict(digest=current))
    view = dict(product=project["product"], rows=rows)
    template = P(__file__).with_name("review.html").read_text(encoding="utf8")
    P("review.html").write_text(template.replace("__DATA__",json.dumps(visual_rules.clean(view),ensure_ascii=False).replace("<",r"\u003c")),encoding="utf8")
    if check:
        require(all(str(book["rules"].get(f) or "").strip() for f in FIELDS),"视觉规范未填全")
        require(book["masters"] and all(k in shots and first(k) for k in book["masters"].values()),"母版必须来自本项目")
        require(any(a["on_page"] for a in shots.values()),"未选上页图")
        signature = digest(BOOK)
        require(book["page_pass"] is True and book["page_review"].strip(),"需要整页目视验收记录")
        save("visual-final.json",dict(product=project["product"],review_hash=signature,selected=selected))
        print("已核查选用记录。视觉结论以人工看图为准。")

if __name__=="__main__":
    cmd,*args = sys.argv[1:]
    project = load("project.json")
    jobs = {k:j for k,j in load("jobs.json").items() if not j.get("paused")}
    require(jobs, "请先 plan")
    if project.get("mode","landing")=="campaign":
        require(cmd in ("review","check"),"历史项目仅供复核")
    else:
        website_guard(jobs,load("refs.json"),load("products.json")["pics"],project)
    if cmd=="init":
        slots={k:dict(scene=True if j.get("kind") in PROTECTED else None,
                      text="必要标注" if j.get("match_brief",{}).get("required_text") else "无字", master="", changes=[],
                      pick=0,on_page=j["mode"]=="B",single_review="") for k,j in jobs.items()}
        save(BOOK,dict(product=project["product"],rules=dict.fromkeys(FIELDS,""),masters={},order=list(slots),
             shots=slots,page_review="",page_pass=False),True)
    book=load(BOOK)
    shots=book["shots"]
    require(project["product"]==book["product"] and set(shots)==set(jobs),"项目不符或已改排，请对照新计划更新 visual.json")
    if cmd in ("init","review","check"):review(cmd=="check")
    elif cmd=="preflight":edit(args[0],[])
    elif cmd=="record":edit(args[0],[args[1]])
    else:raise SystemExit("init | review | preflight KEY | record KEY JSON | check")
