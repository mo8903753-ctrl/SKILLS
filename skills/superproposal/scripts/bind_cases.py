"""Bind the offline library to an edition project. No network or third-party dependencies."""
import importlib.util
import json
from pathlib import Path
from shutil import copyfile

_spec = importlib.util.spec_from_file_location("proposal_library", Path(__file__).with_name("cases.py"))
library = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(library)

PLATFORMS = {"ks": "Kickstarter", "igg": "Indiegogo", "makuake": "Makuake", "green": "GREEN FUNDING"}
REGIONS = {"美国": "US", "日本": "JP", "台湾": "TW", "中国台湾": "TW", "韩国": "KR", "全球": "GLOBAL"}
LABELS = {"platform": "平台合作", "landing": "预热页面", "ad": "广告创意", "pr": "媒体报道",
          "edm": "邮件营销", "kol": "频道评测", "offline": "线下体验", "sns": "社媒内容"}
TEXT = {
    "platform": ("平台交流", "项目团队与平台的过往合作记录。", "平台展示与推荐需按当期规则另行申请。"),
    "landing": ("预热页面", "首屏说明产品用途，后续内容回答用户订阅前的疑问。", "查看页面原图，了解产品介绍与订阅入口的位置。"),
    "ad": ("广告创意", "同一产品可以从使用动作、外观和场景切入。", "对照广告图中的主体、标题和使用背景。"),
    "pr": ("媒体报道", "媒体从日常使用出发，介绍产品能解决的具体问题。", "报道内容与发布时间以原文为准。"),
    "edm": ("邮件营销", "项目邮件把产品信息和下一步行动放在同一封信里。", "查看邮件中的标题、产品图和入口安排。"),
    "kol": ("创作者内容", "创作者通过实际操作，让观众判断产品是否适合自己。", "历史评测仅用于展示合作形式。"),
    "offline": ("现场活动", "用户与媒体在现场体验产品，直接向团队反馈问题。", "查看活动场地、产品陈列与现场演示。"),
    "sns": ("社交媒体", "通过图文和短内容展示产品的使用场景。", "查看发布内容与产品展示方式。"),
}


def bind(site, brief):
    site = Path(site)
    mode = brief["mode"]
    dtc = mode in ("dtc", "existing")
    platform = PLATFORMS.get(mode)
    region = str(brief.get("market", "")).upper()
    market = next((v for k,v in REGIONS.items() if k in region), region)
    if market not in ("US", "JP", "TW", "KR", "GLOBAL"):
        market = "JP" if mode in ("green", "makuake") else "US"
    lib = library.LIB
    data = json.loads((lib / "catalog.json").read_text(encoding="utf-8"))
    files = {f["path"]:f for f in json.loads((lib / "manifest.json").read_text(encoding="utf-8"))}
    dest = site / "assets/cases"
    dest.mkdir(parents=True, exist_ok=True)

    def copy(path):
        if not path:
            return ""
        if path not in files:
            raise ValueError(path)
        target = dest / Path(path).name
        copyfile(lib / path, target)
        return target.relative_to(site).as_posix()

    category = str(brief.get("category") or brief.get("product") or "")
    business = "dtc" if dtc else "crowdfunding"
    chosen = library.select(data, business, market, category, 8)["cases"]
    if platform:
        direct = [c for c in data["cases"] if c["platform"] == platform and c["market"] == market]
        local = library.select({"cases":direct, "resources":[]}, business, market, category, 8)["cases"]
        if local and not any(c["platform"] == platform for c in chosen):
            chosen = [c for c in chosen if c["product"] != local[0]["product"]][:7] + local[:1]
        if local and not any(item["platform"] == platform for item in chosen[:3]):
            lead = next(item for item in chosen if item["platform"] == platform)
            chosen.remove(lead)
            chosen.insert(2, lead)
    groups = {}
    cards = []
    for pos, c in enumerate(chosen):
        if dtc:
            if c["product"] in ("rayneo","formovie","feiyu"):
                title, text = "影像与显示", "用真实佩戴或拍摄场景，说明尺寸、视角与显示效果。"
            elif c["product"] in ("3dmakerpro","ortur","lava"):
                title, text = "创作工具", "让用户先选创作任务，再比较机型与配件组合。"
            else:
                title, text = "家庭场景", "把设备放回日常环境，展示摆放空间与使用步骤。"
        elif c["platform"] == platform:
            title, text = "同平台", "对照同一平台项目的首图、回报说明和筹款表现。"
        elif c["market"] == market:
            title, text = "同市场", "比较目标市场内不同项目的产品展示与沟通方式。"
        else:
            title, text = "跨市场", "借鉴相近产品的展示方式，筹款金额按当地项目分别列示。"
        groups.setdefault(title, dict(title=title, copy=text, ids=[]))["ids"].append(pos)
        source = c.get("amount_source", {})
        ledger = c.get("ledger", {})
        source_text = ("迈思公司介绍 · 第 %s 页" % source["page"] if "page" in source
                       else "迈思案例清单 · 第 %s 项" % ledger.get("row",""))
        image = c["image"]
        if dtc:
            record, evidence = c["record"], c["evidence"]
            source_text = "迈思独立站案例"
            desc, focus = c["description"], c["focus"]
            receipt = "品牌站页面存档"
        else:
            gallery = c["gallery"]
            cover = next((p for p in gallery if "caselist_" in p), None)
            if cover:
                image = cover
            evidence = next((p for p in gallery if "/case_" in p or "/jcard_" in p), c["image"])
            if c["id"] == "ugreen-nasync-jp":
                evidence = c["image"]
            record = next((p for p in gallery if p not in (image, evidence) and "result" not in p
                           and "/case_" not in p and "/jcard_" not in p), "")
            focus = c["amount_display"]
            role = ledger.get("role","").replace(" ", "、")
            desc = ("迈思负责" + role + "。" if role else c["category"] + "项目。")
            original = c.get("original_amount", "")
            if market != "JP" and original and original != "—" and original != focus:
                desc += "原币筹款额为" + original + "。"
            receipt = c["platform"] + " · " + focus + " · " + source_text
            if ledger.get("period"):
                receipt += " · " + ledger["period"]
            if role:
                receipt += " · " + role
        cards.append(dict(name=c["name"], category=c["category"], platform="DTC" if dtc else c["platform"],
                          image=copy(image), record=copy(record), evidence=copy(evidence),
                          ratio=files[image]["width"]/files[image]["height"], caption=c["name"]+" · 产品资料",
                          sourceLabel=source_text, metric="运营重点" if dtc else "历史筹款",
                          description=desc, focus=focus, ledger="页面存档" if dtc else "实绩明细",
                          recordLabel="品牌站页面存档" if dtc else "项目资料", receipt=receipt,
                          recordCaption=c["name"]+" · 补充资料", url=c["project_url"]))
    ids = ["landing-page-1", "ad-creative-1", "pr-walkingpad", "kol-us-reviews", "offline-rokid-times-square", "offline-pepcom"]
    if not dtc:
        ids[:2] = ["platform-partners", "platform-igg-award" if mode=="igg" else "platform-kickstarter-visit"]
    if market == "JP":
        if not dtc:
            ids[:2] = ["platform-partners", "platform-makuake-expo" if mode=="makuake" else "landing-page-1"]
        ids[3:] = ["kol-jp-grid", "offline-nojima", "offline-tokyo-isetan-feiyu-creality"]
    elif market == "TW":
        if not dtc:
            ids[1] = "platform-flyingv-visit"
        ids[3:] = ["kol-tw-grid", "offline-tw-ecovacs-segway", "offline-tw-hoverair-petsnowy"]
    elif market in ("KR","GLOBAL"):
        ids[1:] = ["ad-creative-1","pr-walkingpad","kol-wall","edm","sns"]
    archive = {x["id"]:x for x in data["resources"]}
    resources = []
    for j, key in enumerate(ids):
        r = archive[key]
        f = files[r["image"]]
        cat = r["category"]
        kind, desc, detail = TEXT[cat]
        label = LABELS[cat]
        if j == 1 and cat == "platform":
            label = "平台活动" if "award" not in key else "平台奖项"
        if j == 5 and cat == "offline":
            label = "活动现场"
        resources.append(dict(name=r["name"], label=label, category=kind, description=desc, detail=detail,
                              sourceLabel="迈思公司介绍 · 第 %s 页" % r["source_page"], url=r.get("url",""),
                              width=f["width"], height=f["height"], image=copy(r["image"]),
                              supplement=copy(next(iter(r["gallery"]), "")), caption=r["name"]))
    model = site / "src/model/cases.js"
    model.parent.mkdir(parents=True, exist_ok=True)
    exports = dict(cases=cards, resources=resources, caseGroups=list(groups.values()),
                   caseTitle="迈思独立站案例" if dtc else "迈思众筹案例")
    model.write_text("".join("export const "+key+" = "+json.dumps(value,ensure_ascii=False,indent=2)+";\n"
                             for key,value in exports.items()), encoding="utf-8")
    return exports
