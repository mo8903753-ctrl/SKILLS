"""Bind one approved model to Edition displays. Only publishable data enters this module."""
from math import ceil
from datetime import date,timedelta
from copy import deepcopy
from plan import split, cents
from decimal import Decimal
def allocate(amount,weights):
    return [x/100 for x in split(cents(amount),weights)]
def add(a):return round(sum(a),2)
def scenario(b,d,v,raw):
    s=deepcopy(raw)
    s.pop('internal',None)
    jp=d['isJP']; cf=d['crowd']; usa=cf and not jp
    n,t=s['orders'],s['target']
    amt=[x['amount'] for x in s['budget']]
    bb=s['budget']
    for i,r in enumerate(bb):
        r.update(key='b'+str(i),pct=100*r['amount']/t,note=r['name'],detail=d['uses'].get(r['name'],'按阶段核对交付记录与有效引荐。'))
    revenue=allocate(t,[r['orders'] for r in s['sources']])
    for i,r in enumerate(s['sources']):
        r.update(key='s'+str(i),pct=100*r['orders']/n,amount=revenue[i],note=d['uses'].get(r['name'],d['attribution']))
    chart=s['sources']
    if not cf:
        chart=[]
        for name,ix in [('Meta',[0]),('Google',[1]),('TikTok',[2]),('达人联盟',[3,4]),('搜索公关',[5,8]),('自有渠道',[6,7])]:
            parts=[s['sources'][i] for i in ix];q=sum(x['orders'] for x in parts)
            chart.append(dict(name=name,key='s'+str(len(chart)),orders=q,pct=q*100/n,amount=add(r['amount'] for r in parts),note='，'.join(f"{r['name']} {r['orders']} 单" for r in parts)))
    s['chartSources']=chart
    paid=chart[1]['orders'] if cf else sum(i['orders'] for i in chart[:3])
    ad=add(amt[:2]+([5000] if usa else [])) if cf else add(amt[:3])
    s.update(paid=paid,paidSales=round(paid*t/n,2),adTotal=ad,roas=round((paid*t/n)/(amt[1] if cf else ad),2) if ad else 0)
    s['channels']=[dict(name=r['name'],orders=r['orders'],amount=amt[i],note=r['note']) for i,r in enumerate(s['sources'])] if not cf else []
    prices=deepcopy(v.get('rewards',d['rewards']))
    if [x['name'] for x in prices]!=[x['name'] for x in d['rewards']]:raise ValueError('变量不能改变档位数量')
    quantities=split(n,[r['weight'] for r in prices])
    for r,q in zip(prices,quantities):
        r.update(qty=q,amount=round(q*r['price'],2),pct=q*100/n)
    gross=add(q['amount'] for q in prices)
    if b.get('subscription') is not None:
        if cf:raise ValueError('众筹目标不计订阅')
        cfg=b['subscription']
        revenue=cfg[str(int(t))]
        if len(revenue)!=36 or not all(type(x) in (int,float) and 0<=x for x in revenue):raise ValueError('订阅需逐月提供36个非负数')
        if any(revenue[j]>s['months'][j]['target'] for j in range(6)):raise ValueError('当月订阅不能超过当月总额')
        s['subscription']=[dict(month=j,amount=add(revenue[:j]),ltv=round((gross+sum(revenue[:j]))/n,2)) for j in [6,12,24,36]]
        s['inPeriod']=add(revenue[:6])
    else:s['inPeriod']=0
    if abs(gross+s['inPeriod']-t)>max([r['price'] for r in prices])+0.01:raise ValueError('档位加权收入与目标差异超过一个最高档单价，请检查价格和单量')
    s['units']=sum(r['qty']*r.get('units',1) for r in prices)
    s.update(rewards=prices,rewardTotal=gross)
    stages=[]
    def stage(key,name,daily,lengths):
        assert sum(lengths)==len(daily) and min(lengths)>0
        chunks=[];start=0
        for j,l in enumerate(lengths):
            total=add(daily[start:start+l])
            chunks.append(dict(start=start+1,end=start+l,days=l,avg=total/l,amount=total,name='第 '+str(j+1)+' 段',note=d['stageActions'][key][min(j,len(d['stageActions'][key])-1)]))
            start+=l
        stages.append(dict(key=key,name=name,daily=daily,segments=chunks,days=start,avg=add(daily)/start,amount=add(daily),note=chunks[0]['note']))
    if cf:
        days=s['launch']['days']
        if usa:stage('test','前测',s['pretest']['daily'],[1]*7)
        stage('pre','预热',s['prelaunch']['daily'],[7,7,8,8])
        stage('live','众筹',s['launch']['daily'],[3,days-7,4])
        pre,live=amt[:2]
        s['platforms']={k:deepcopy(s[a]['platforms']) for k,a in [('pre','prelaunch'),('live','launch')]}
        weights=b.get('funding_weights') or [14,9,7,4,3,2.5,2]+[46.5/(days-10)]*(days-10)+[3,5,7]
        if len(weights)!=days:raise ValueError('筹款日权重长度错误')
        curve=allocate(t,weights);running=0;s['funding']=[]
        for i,x in enumerate(curve):
            running=add([running,x]);s['funding'].append(dict(day=i+1,amount=x,cumulative=running))
        s.update(launchCopy=d['stageActions']['launch'],firstWeek=add(curve[:7]),middle=add(curve[7:-3]),last72=add(curve[-3:]),first72=add(curve[:3]),ads={'live':s['launch']})
        phases=[('筹备',30),('预热',30),('众筹',days),('收尾',30)]
        spend=[0]*(23 if usa else 30)+sum([z['daily'] for z in stages],[])+[0]*30
        s.update(earlyLabel='预热期',lateLabel='众筹期',launchWeek=8)
    else:
        months=s['months']
        ads=allocate(ad,b.get('ad_monthly_mix',[r['marketing'] for r in months]))
        if len(ads)!=6:raise ValueError('投放节奏需有六个月')
        daily=[allocate(a,[1]*30) for a in ads]
        stage('test','首发',daily[0],[7,7,8,8])
        stage('pre','验证',daily[1]+daily[2],[15]*4)
        stage('live','扩量',sum(daily[3:],[]),[30]*3)
        pre,live=add(ads[:2]),add(ads[2:])
        s['platforms']={}
        for k,x in [('pre',pre),('live',live)]:
            s['platforms'][k]=[dict(name=name,amount=z) for name,z in zip(['Meta + TikTok','Google'],allocate(x,[amt[0]+amt[2],amt[1]]))]
        for i,r in enumerate(months):
            r.update(day=i+1,amount=r['target'],sub=0,total=add(v['target'] for v in months[:i+1]),orderSum=sum(v['orders'] for v in months[:i+1]),spend=add(ads[:i+1]),note=d['monthlyActions'][i])
        phases=[('筹备',30),('首发',30),('验证',60),('扩量',90)]
        spend=[0]*30+sum(daily,[])
        s.update(earlyLabel='M1–2',lateLabel='M3–6',launchWeek=4,first72=months[0]['target'])
    for k,x in [('pre',pre),('live',live)]:
        for r in s['platforms'][k]:r['pct']=100*r['amount']/x if x else 0
    assert abs(add(spend)-ad)<.01
    if ad<=0 or pre<=0 or live<=0:raise ValueError('此互动母版的分期投放需有正数广告预算')
    s.update(stages=stages,preAds=pre,liveAds=live)
    reg=d['regions']
    if abs(sum(r['pct'] for r in reg)-100)>.001:raise ValueError('地区占比需合计 100')
    s['locations']={r['name']:[[r['iso']],r['longitude'],r['latitude'],r.get('span',72),1 if i%2==0 else -1] for i,r in enumerate(reg)}
    s['regions']={k:[dict(name=r['name'],pct=r['pct'],amount=val) for r,val in zip(reg,allocate(x,[r['pct'] for r in reg]))] for k,x in [('pre',pre),('live',live)]}
    s.update(phases=[],weeks=[],pins=[],regionNote=d['regionNote'])
    day=0
    for j,(name,length) in enumerate(phases):
        tasks=d['tasks'][j]
        s['phases'].append(dict(name=name,a=day,b=day+length-1,tasks=[[task,round(i*length/len(tasks)),round((i+1)*length/len(tasks))-1] for i,task in enumerate(tasks)]))
        s['pins'].append(day//7);day+=length
    if b.get('start'):
        start=date.fromisoformat(b['start'])
        stamp=lambda k:(start+timedelta(days=k)).isoformat()
    else:stamp=lambda k:'D'+str(k+1)
    for j in range(0,day,7):
        ph=next(x for x in s['phases'] if x['a']<=j<=x['b'])
        end=min(j+6,day-1);amount=add(spend[j:end+1])
        task=next(a[0] for a in ph['tasks'] if ph['a']+a[1]<=j<=ph['a']+a[2])
        row=d.get('weekCopy',{}).get(str(j//7+1),{})
        ds=[dict(day=i+1,spend=spend[i],ratio=spend[i]/max(spend)) for i in range(j,end+1)]
        s['weeks'].append(dict(week=j//7+1,phase=ph['name'],range=stamp(j)+' – '+stamp(end),days=ds,stamp=stamp(j),title=row.get('title',task),action=row.get('action',task),output=row.get('output',ph['name']+'进度记录'),timing=stamp(j),summary=row.get('summary',task),detail=row.get('detail',''),stats='广告预算 $'+format(amount,',.2f'),image=d['features'][(j//7)%4]['photo'],budget='$'+format(amount,',.2f') if amount else '',spend=amount))
    s['blocks']=dict(d['blocks'])
    for row in s.get('funnel',[]):
        for key in ('forecast_orders','required_budget','source','assumed','capacity','fee','commission'):row.pop(key,None)
    return s
