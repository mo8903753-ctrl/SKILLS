#!/usr/bin/env python3
"""按业务、市场与品类筛选 MadSpace 公共案例。只读本地索引。"""
import argparse
import hashlib
import json
import re
from pathlib import Path

LIB = Path(__file__).resolve().parents[1] / "assets" / "library"
ALIASES = {
    "储能": "储能 电源 充电 电池 移动电源 power battery charger",
    "户外": "户外 露营 outdoor camping",
    "影像": "影像 摄影 相机 云台 拍摄 航拍 camera photo gimbal",
    "创作者": "创作者 创作 creator",
    "创客制造": "创客制造 创客 雕刻 扫描仪 3d cnc maker engrav laser scanner",
    "AI硬件": "ai硬件 智能硬件 ai设备",
    "AI办公": "ai办公 录音 笔记 办公 会议 电子纸 office recorder note",
    "AI陪伴": "ai陪伴 陪伴 companion",
    "机器人": "机器人 机器狗 robot",
    "穿戴": "穿戴 外骨骼 手表 wearable watch exoskeleton",
    "XR眼镜": "眼镜 眼鏡 头显 vr ar xr glasses",
    "家居": "家居 家电 厨余 相框 home frame",
    "清洁家电": "清洁 扫地 净化器 vacuum cleaner",
    "宠物": "宠物 猫砂 宠物狗 爱犬 pet cat dog litter",
    "存储计算": "存储 硬盘 私有云 nas ssd storage",
    "健身": "健身 跑步 fitness treadmill",
    "影音": "影音 耳机 音频 头戴 投影 音箱 audio headphone earbud projector",
    "乐器": "乐器 吉他 guitar music",
    "游戏": "游戏 掌机 game gaming",
}
GROUPS = ["AI办公 AI硬件 XR眼镜", "AI陪伴 机器人 AI硬件", "影像 创作者 创客制造",
          "宠物 清洁家电 家居", "健身 穿戴 户外", "储能 户外", "XR眼镜 穿戴 影音",
          "存储计算 创作者 游戏", "影音 游戏 乐器", "AI陪伴 宠物"]
MARKETS = {
    "US": "us pepcom times-square pet-ny kickstarter igg badge_ks award_igg walkingpad",
    "JP": "jp tokyo nojima tsutaya yodobashi makuake badge_mk award_oty",
    "TW": "tw flyingv",
}


def labels(text):
    text = text.lower()
    def hit(word):
        if word.isascii():
            return re.search(r"(?<![a-z])" + word + (r"(?![a-z])" if len(word) <= 3 else ""), text)
        return word in text
    return {tag for tag, words in ALIASES.items() if any(hit(w) for w in words.split())}


def dollars(case):
    value = case.get("amount_display") or ""
    match = re.search(r"\$([\d.,]+)([MK]?)", value)
    if not match:
        return 0
    return float(match[1].replace(",", "")) * {"": 1, "K": 1000, "M": 1000000}[match[2]]


def resources(data, business, market):
    types = ["landing", "ad", "edm", "sns", "pr", "kol"] if business == "dtc" else [
        "platform", "kol", "pr", "offline", "ad", "landing"]
    result = []
    for category in types:
        items = []
        for item in data:
            if item["category"] != category:
                continue
            regions = {key for key, words in MARKETS.items() if any(
                w in item["id"].split("-") or (w in ("times-square", "pet-ny") and w in item["id"])
                for w in words.split())}
            if regions and market not in regions and market != "GLOBAL":
                continue
            items.append((int(market in regions), bool(item.get("url")), item))
        if items:
            result.append(max(items, key=lambda v: v[:2])[2])
    return result


def select(data, business, market, category, count=8):
    tags = labels(category)
    related = set()
    for group in GROUPS:
        if tags.intersection(group.split()):
            related.update(group.split())
    ranked, warnings = [], ["链接为历史索引。交付前应逐页核对项目身份、金额口径与参与范围。"]
    terms = [w for w in re.split(r"[\s,，、/]+", category.lower()) if len(w) >= 2]
    for case in data["cases"]:
        if case["business"] != business or case["link_status"] not in {
                "page_match", "search_match", "ledger_match", "brand_archive"}:
            continue
        if not (case.get("project_url") or "").startswith("https://"):
            continue
        same = market == case["market"]
        exact = tags.intersection(case["tags"])
        nearby = related.intersection(case["tags"])
        phrase = any(w in (case["name"] + " " + case["category"]).lower() for w in terms)
        level = 3 if phrase else 2 if exact else 1 if nearby else 0
        reason = ["同市场" if same else "跨市场参考", "相邻场景", "相关品类", "名称或品类命中"][level]
        if exact or nearby:
            reason += " · " + "、".join(sorted(exact or nearby))
        score = (level, len(exact), same, len(nearby), dollars(case))
        ranked.append((score, dict(case, reason=reason)))
    picked = {}
    for score, item in sorted(ranked, key=lambda pair: pair[0], reverse=True):
        picked.setdefault(item["product"], item)
        if len(picked) == count:
            break
    if len(picked) < count:
        warnings.append("候选不足，需补充来源，禁止重复计数。")
    if not tags:
        warnings.append("未识别标准标签，已按名称、品类字面匹配与市场排序。")
    if business == "dtc":
        warnings.append("独立站为全球品牌案例，页面截图只说明历史设计，不证明区域销售额。")
    return dict(business=business, market=market, category=category, tags=sorted(tags),
                cases=list(picked.values()), resources=resources(data["resources"], business, market),
                warnings=warnings)


def verify(data):
    manifest = json.loads((LIB / "manifest.json").read_text(encoding="utf-8"))
    paths = {item["path"] for item in manifest}
    if len(paths) != len(manifest) or len({x["sha256"] for x in manifest}) != len(paths):
        raise ValueError("资产路径或哈希重复")
    for item in manifest:
        if hashlib.sha256((LIB / item["path"]).read_bytes()).hexdigest() != item["sha256"]:
            raise ValueError(item["path"])
    entries = data["cases"] + data["resources"]
    used = {p for e in entries for p in [e["image"], *e["gallery"], e.get("record"), e.get("evidence")] if p and "." in p}
    if used != paths or len({x["id"] for x in entries}) != len(entries):
        raise ValueError("图片引用或编号异常 " + str(used ^ paths))
    return dict(verified=True, assets=len(paths), cases=len(data["cases"]), resources=len(data["resources"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--business", choices=["crowdfunding", "dtc"], default="crowdfunding")
    parser.add_argument("--market", type=str.upper, choices=["US", "JP", "TW", "KR", "GLOBAL"], default="US")
    parser.add_argument("--category", "--tags", default="")
    parser.add_argument("--count", type=int, choices=[6, 7, 8], default=8)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    data = json.loads((LIB / "catalog.json").read_text(encoding="utf-8"))
    result = verify(data) if args.verify else select(data, args.business, args.market, args.category, args.count)
    content = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(content + "\n", encoding="utf-8")
    else:
        print(content)


if __name__ == "__main__":
    main()
