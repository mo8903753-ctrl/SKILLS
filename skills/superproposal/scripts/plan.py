#!/usr/bin/env python3
"""Generate and reconcile a six-month DTC plan or a crowdfunding plan."""
import argparse
import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path

RATES = {"dtc":[.30,.35], "existing":[.20,.30], "ks":[.20,.25],
         "igg":[.20,.25], "green":[.17,.20], "makuake":[.17,.20]}
MIX = {"dtc":[[42,30,13,4,2,3,3,2,1],[40,28,12,5,3,4,4,3,1]],
       "existing":[[30,25,10,5,5,10,8,5,2],[32,25,13,5,5,8,6,5,2]]}
NAMES = ["Meta","Google","TikTok","KOL","联盟","SEO/GEO","EDM","社媒社区","PR"]
MONTHS = [8,10,14,18,22,28]
PAID = [dict(cpc=1.1,ctr=.015,lpv=.85,cvr=.02),
        dict(cpc=1.5,ctr=.035,lpv=.90,cvr=.03),
        dict(cpc=.75,ctr=.012,lpv=.80,cvr=.012)]
# Unit fee, visits per unit and purchase rate. Examples only.
OTHER = [("合作数",1000,500,.018),("成交单",.10,1,1),
         ("内容篇数",300,180,.02),("送达封数",.05,.03,.03),
         ("内容条数",120,120,.014),("报道篇数",500,300,.01)]


def check(ok, msg):
    if not ok:
        raise ValueError(msg)


def num(x, rate=False, zero=False):
    check(type(x) in (int,float,D), "参数需为数值")
    v = D(str(x))
    check(v.is_finite() and (v >= 0 if zero else v > 0) and
          (not rate or v <= 1), "金额及比率越界，百分比请传小数")
    return v


def rnd(x):
    return int(D(str(x)).to_integral_value(rounding=ROUND_HALF_UP))


def cents(x):
    return rnd(num(x, zero=True)*100)


def split(n, weights):
    w = [num(x,zero=True) for x in weights]
    check(n >= 0 and sum(w)>0, "无法分配，请检查比例")
    raw = [n*x/sum(w) for x in w]
    result = list(map(int,raw))
    for i in sorted(range(len(w)),key=lambda i: raw[i]-result[i],reverse=True)[:n-sum(result)]:
        result[i] += 1
    check(sum(result)==n, "分配加总错误")
    return result


def rows(names, amounts, key="amount"):
    check(len(names)==len(amounts), "分项不完整")
    return [{"name":n,key:v/100 if key=="amount" else v} for n,v in zip(names,amounts)]


def shares(w,n):
    check(len(w)==n and sum(num(x,zero=True) for x in w)==100, "比例需按百分数合计 100")
    return w


def dtc(b,s,t,m,k):
    weights = shares(b["source_mix"],9) if "source_mix" in b else MIX[b["mode"]][k]
    # Keep the paid order share fixed. The existing high tier has 31 weights for 30%.
    paid=sum(weights[:3])
    ad_orders,other_orders=split(s["orders"],[paid,100-paid])
    required=(split(ad_orders,weights[:3]) if ad_orders else [0]*3) + (
        split(other_orders,weights[3:]) if other_orders else [0]*6)
    s["sources"] = rows(NAMES,required,"orders")
    s["internal"].update(mix_weights=weights,mix_total=sum(weights),paid_share=paid/100)
    monthly_weights=shares(b.get("monthly_mix",MONTHS),6)
    monthly = [split(n,monthly_weights) for n in (t,m,s["orders"])]
    s["months"] = [dict(month=i+1,target=x/100,marketing=y/100,orders=z)
                   for i,(x,y,z) in enumerate(zip(*monthly))]
    market = b.get("market","default")
    params = dict(b.get("channels",{}))
    for name,p in b.get("markets",{}).get(market,{}).items():
        params[name] = {**params.get(name,{}),**p}
    check(set(params)<=set(NAMES), "请核对渠道名称")
    details = []
    for i,name in enumerate(NAMES):
        p = params.get(name,{})
        n = required[i]
        if i<3:
            defaults = PAID[i]
            ctr,lpv,cvr = [num(p.get(x,defaults[x]),True) for x in ("ctr","lpv","cvr")]
            cpc = num(p.get("cpc",defaults["cpc"]))
            if "cpm" in p and "cpc" not in p:
                cpc = num(p["cpm"])/(1000*ctr)
                defaults = {x:v for x,v in defaults.items() if x!="cpc"}
            cpm = num(p.get("cpm",1000*cpc*ctr))
            visits = D(n)/cvr
            clicks = visits/lpv
            cost = clicks*cpc
            d = dict(cpc=cpc,cpm=cpm,ctr=ctr,lpv=lpv,cvr=cvr,cpa=cpc/lpv/cvr,
                     required_visits=ceil(visits),required_clicks=ceil(clicks),
                     required_impressions=ceil(clicks/ctr),cpc_from_cpm=cpm/1000/ctr)
        else:
            unit,fee,visits,conversion = OTHER[i-3]
            defaults = dict(fee=fee,visits_per_unit=visits,cvr=conversion)
            if i==4:
                defaults = dict(commission=fee)
                fee = num(s["aov"])*num(p.get("commission",fee),True)
                visits = conversion = D(1)
            else:
                fee = num(p.get("fee",fee))
                visits = num(p.get("visits_per_unit",visits))
                conversion = num(p.get("cvr",conversion),True)
            units = ceil(D(n)/(visits*conversion))
            cost = units*fee
            d = dict(unit=unit,fee=fee,required_units=units,
                     orders_per_unit=visits*conversion)
            if i!=4:
                d.update(visits_per_unit=visits,cvr=conversion)
            else:
                d.update(commission=fee/num(s["aov"]))
        if "cpa" in p:
            d["measured_cpa"]=num(p["cpa"])
            cost=n*d["measured_cpa"]
        d.update(name=name,orders=n,required_budget=cents(cost)/100,
                 assumed=sorted(set(defaults)-set(p)),source=p.get("source","待核验"))
        details.append(d)
    demand = [cents(d["required_budget"]) for d in details]
    amounts = split(m,shares(b["mix"],9) if "mix" in b else demand)
    s["budget"] = rows(NAMES,amounts)
    gaps = []
    for i,(d,n) in enumerate(zip(details,required)):
        budget = D(amounts[i])/100
        d["target_cpa"]=budget/n if n else None
        if i<3:
            clicks = budget/d["cpc"]
            visits = clicks*d["lpv"]
            d.update(impressions=rnd(budget*1000/d["cpm"]),clicks=rnd(clicks),
                     visits=rnd(visits),forecast_orders=rnd(visits*d["cvr"]),
                     required_cvr=n/visits if visits else None,
                     required_roas=n*num(s["aov"])/budget if budget else None)
        else:
            capacity = int(budget/d["fee"])
            p = params.get(d["name"],{})
            if "capacity" in p:
                limit = num(p["capacity"],zero=True)
                check(int(limit)==limit, "capacity 需为整数")
                capacity = min(capacity,int(limit))
            d.update(capacity=capacity,forecast_orders=rnd(capacity*d["orders_per_unit"]))
        gaps.append(dict(name=d["name"],orders=n-d["forecast_orders"],
                         budget=(demand[i]-amounts[i])/100))
    estimated = [d["forecast_orders"] for d in details]
    s["funnel"] = details
    s["internal"].update(market=market,gaps=gaps,order_gap=s["orders"]-sum(estimated),
                         budget_gap=(sum(cents(d["required_budget"]) for d in details)-m)/100)


def ceil(v):
    return int(v.to_integral_value(rounding="ROUND_CEILING"))


def crowd(b,s,t,m,k):
    jp = b["mode"] in ("green","makuake")
    names = ["众筹平台流量","众筹期投放","预热 Lead 转化","其他渠道"]
    if jp:
        names += ["PR/KOL"]
        w = [45,30,10,13,2]
        fx = num(b.get("jpy_per_usd",160))
        fixed = [cents(D(v)/fx) for v in (33000,250000,61803)]
        warm = rnd(t*D([".0525",".053"][k]))
        rest = [rnd(t*D([".0062",".007"][k]))]+fixed
        lines = ["媒体与 KOL 合作","PR TIMES 通稿","线下展示","其他营销工具"]
        s["internal"]["jpy_per_usd"] = fx
    else:
        names += ["众筹社区","PR/KOL"]
        w = [45,30,10,10,3,2]
        warm = rnd(t*D(".044"))
        rest = [rnd(t*D(x)) for x in (".024",".004",".0144",".003",".003")]+[500000]
        lines = ["KOL","媒体","众筹社群","其他营销工具","抽奖奖品","前测广告"]
        s["pretest"] = dict(days=7,landing_page=5000,daily=[500,500,700,700,850,850,900])
    launch = m-warm-sum(rest)
    check(launch>0 and warm>0,"目标与营销上限不足以覆盖固定配置")
    s["budget"] = rows(["预热广告","上线广告"]+lines,[warm,launch]+rest)
    orders = split(s["orders"],w)
    s["sources"] = rows(names,orders,"orders")
    for r,pct in zip(s["sources"],w):
        r["share"]=pct/100
    cpl = num(b.get("cpl",4))
    conv = num(b.get("conversion",.03 if jp else .02),True)
    check(not jp or D(".03")<=conv<=D(".08"), "日本预热转化范围为 3% 至 8%")
    leads = rnd(D(warm)/100/cpl) if "leads" not in b else num(b["leads"])
    check(int(leads)==leads, "leads 需为整数")
    leads=int(leads)
    days = b.get("days",60 if jp else 45)
    check(type(days)==int and days in ([60] if jp else [30,45]),"档期不适用")
    roas = num(b.get("roas",3))
    pre = dict(days=30,leads=leads,cpl=cpl,conversion=conv,orders=rnd(leads*conv),
               platforms=rows(["Meta","Google"],split(warm,[90,10])),
               daily=[x/100 for x in split(warm,[600]*7+[800]*7+[1000]*8+[1075]*8)])
    live = dict(days=days,roas=roas,orders=rnd(launch*roas/cents(s["aov"])),
                platforms=rows(["Meta","Google"],split(launch,[90,10])),
                daily=[x/100 for x in split(launch,[2400]*3+[960]*(days-7)+[2160]*4)])
    s.update(prelaunch=pre,launch=live)
    s["internal"].update(prelaunch_order_gap=orders[2]-pre["orders"],
                         required_leads=ceil(D(orders[2])/conv),
                         required_roas=orders[1]*cents(s["aov"])/launch,
                         launch_order_gap=orders[1]-live["orders"],
                         implied_cpl=warm/100/leads if leads else None,
                         assumed=[x for x in ("conversion","roas","cpl") if x not in b])
    if not jp:
        pre["destinations"]=rows(["Landing Page","订金页",b["mode"].upper()+" Followers"],split(warm,[20,40,40]))
        s["deposits"]=[]
        for price,pay in [(5,.10),(10,.05)]:
            purchase=num(b.get("purchase_"+str(price),.3),True)
            if price==10:
                check(D(".30")<=purchase<=D(".40"),"10 美元订金购买率须为 30% 至 40%")
            pay=num(b.get("pay_"+str(price),pay),True)
            payers=rnd(leads*pay)
            s["deposits"].append(dict(price=price,pay_rate=pay,payers=payers,
                                       purchase_rate=purchase,orders=rnd(payers*purchase)))


def validate(s):
    check(sum(cents(r["amount"]) for r in s["budget"])==cents(s["marketing"]),"预算加总错误")
    check(sum(r["orders"] for r in s["sources"])==s["orders"],"来源加总错误")
    check(cents(s["marketing"])==rnd(cents(s["target"])*num(s["rate"],True)),"费率错误")
    check(s["orders"]==ceil(D(cents(s["target"]))/cents(s["aov"])),"单量错误")
    if "months" in s:
        for key in ("marketing","target","orders"):
            f=int if key=="orders" else cents
            check(sum(f(r[key]) for r in s["months"])==f(s[key]),"月度加总错误")
    else:
        for i,key in enumerate(("prelaunch","launch")):
            phase=s[key]
            n=cents(s["budget"][i]["amount"])
            check(len(phase["daily"])==phase["days"] and sum(map(cents,phase["daily"]))==n,"日耗错误")
            for item in ("platforms","destinations"):
                if item in phase:
                    check(sum(cents(r["amount"]) for r in phase[item])==n,"投放拆分错误")
        if "pretest" in s:
            test=s["pretest"]
            check(len(test["daily"])==7 and sum(test["daily"])==test["landing_page"]==s["budget"][-1]["amount"]==5000,"前测错误")


def plan(b):
    mode=b["mode"]
    check(mode in RATES and isinstance(b["product"],str) and b["product"].strip(),"模式或产品名无效")
    aov=cents(b["aov"])
    check(aov>0,"aov 不足一美分")
    targets=b.get("targets")
    if targets is None:
        if mode=="existing":
            base=b.get("baseline")
            check(base is not None,"需要近六个月合计 baseline 或明确的 targets")
            if isinstance(base,list):
                check(len(base)==6,"baseline 应含 6 个月")
                base=sum(num(v,zero=True) for v in base)
            targets=[num(base)*D("1.5"),num(base)*2]
        else:
            targets=[600000 if mode in ("ks","igg") else 500000,1000000]
    check(isinstance(targets,list) and 1<=len(targets)<=2,"targets 需为一或两档")
    budgets=b.get("budgets")
    check(budgets is None or len(budgets)==len(targets),"指定预算数量不匹配")
    rates=b.get("rates")
    check(rates is None or len(rates)==len(targets),"费率数量不匹配")
    result=dict(mode=mode,product=b["product"],currency="USD",scenarios=[])
    for i,x in enumerate(targets):
        t=cents(x)
        k=i if len(targets)==2 else int(t>=100000000)
        rate=num(rates[i] if rates is not None else RATES[mode][k],True)
        m=rnd(t*rate)
        if budgets is not None:
            fixed=cents(budgets[i])
            check(rates is None or m==fixed,"指定营销额与费率不一致")
            m=fixed
            rate=D(m)/t if t else D(0)
        check(0<m<=t,"预算需大于零且不高于销售目标")
        n=ceil(D(t)/aov)
        s=dict(target=t/100,marketing=m/100,rate=rate,aov=aov/100,orders=n,
               internal=dict(rounding_usd=(n*aov-t)/100))
        (dtc if mode in MIX else crowd)(b,s,t,m,k)
        validate(s)
        result["scenarios"].append(s)
    return json.loads(json.dumps(result,default=float,allow_nan=False))


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("brief",type=Path)
    p.add_argument("--out",required=True,type=Path)
    args=p.parse_args()
    try:
        check(args.brief.resolve()!=args.out.resolve(),"输入输出不能同名")
        data=plan(json.loads(args.brief.read_text(encoding="utf-8"),parse_float=D))
        args.out.parent.mkdir(parents=True,exist_ok=True)
        args.out.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    except (ValueError,TypeError,KeyError,ArithmeticError,OSError) as exc:
        p.error(str(exc))
