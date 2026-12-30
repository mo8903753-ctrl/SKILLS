import {num,money} from '../model/finance.js'

const stops=[.045,.423,.891]
const colors=['#1248e3','#f56634','#6e7e9c']
const clamp=x=>Math.min(1,Math.max(0,x))
const fade=(a,b,p)=>{const t=clamp((p-a)/(b-a));return t*t*(3-2*t)}
const pct=x=>Number((100*x).toFixed(2))+'%'
const sum=(items,key)=>items.reduce((n,item)=>n+item[key],0)
const ratio=(a,b)=>b>0?(a/b).toFixed(2)+' 倍':'—'
const rate=(n,d)=>d>0?pct(n/d):'—'
const amount=x=>'$'+Number(x.toFixed(2)).toLocaleString('en-US')

function funnel(p){
 if(p.crowd){
   const {prelaunch:w,launch:l}=p
   const warm=p.budget[0].amount,live=p.budget[1].amount
   const rows=[
     {title:'预热留资',budget:warm,base:w.leads,unit:'条',detail:'综合 CPL '+amount(w.cpl),
      target:p.sources[2].orders,forecast:w.orders,formula:num(w.leads)+' × '+pct(w.conversion)},
     {title:'众筹期投放',budget:live,base:l.roas,unit:'倍',detail:'预估 ROAS',
      target:p.sources[1].orders,forecast:l.orders,formula:money(live)+' × '+l.roas+' ÷ '+amount(p.aov)}
   ]
   return {rows,spend:warm+live,
    intro:p.isJP?'预热收集意向并引导平台预约，预热转化率按 '+pct(w.conversion)+' 估算。':
      '预热广告分配至落地页 20%、订金页 40%、平台关注 40%。前测单独列支。',
    foot:'预热与众筹期投放分别承担总订单的 10% 和 30%。预估单量与来源目标分开核对。'}
 }
 const rows=p.funnel.slice(0,3).map((a,i)=>({
   title:['Meta','Google','TikTok'][i],budget:p.budget[i].amount,base:a.visits,unit:'次',
   detail:num(a.clicks)+' 次点击 × '+pct(a.lpv)+' 到站率',
   target:a.orders,forecast:a.orders,formula:num(a.visits)+' × 达标购买率 '+pct(a.required_cvr??a.cvr)
 }))
 return {rows,spend:sum(rows,'budget'),
   intro:'按各平台广告费与单次点击广告费估算点击量，再按到站率换算访问次数。',
   foot:'预估单量按访问次数与购买转化率计算，目标单量按各渠道的订单计划分配。'}
}
function acquisition(p,m){
 return `<article class="ld-page ld-acquire" data-ledger="funnel">
   <h2>${p.crowd?'预热与上线广告':'广告引流预算'} <strong>${money(m.spend)}</strong></h2>
   <div class="ld-stream">
    <div class="ld-plot"></div>
    <div class="ld-list">${m.rows.map((a,i)=>`
      <div style="--ink:${colors[i]}">
       <h3>${a.title} <b>${money(a.budget)}</b></h3><strong>${a.unit==='倍'?a.base:num(a.base)} <small>${a.unit}</small></strong>
       <p>${a.detail}</p>
      </div>`).join('')}</div>
   </div>
   <p class="ld-foot">${m.intro}</p>
 </article>`
}
function conversion(p,m){
 return `<article class="ld-page ld-sales" data-ledger="conversion" hidden>
   <h2>${p.crowd?'两项来源目标':'广告转化目标'} <strong>${num(sum(m.rows,'target'))} <small>单</small></strong></h2>
   <div class="ld-stream">
    <div class="ld-list">${m.rows.map((a,i)=>`
      <div style="--ink:${colors[i]}">
       <h3>${a.title}</h3><strong>${num(a.forecast)} <small>单</small></strong>
       <p>${a.formula}</p><small>预估成交 · 目标 ${num(a.target)} 单</small>
      </div>`).join('')}</div>
    <div class="ld-plot"></div>
   </div>
   <p class="ld-foot">${m.foot}</p>
 </article>`
}
function receipt(p,m){
 if(!p.crowd){
   const orders=sum(m.rows,'forecast')
   return {name:'渠道效率',lead:'付费广告',tag:'预估 ROAS',value:ratio(orders*p.aov,m.spend),
    caption:'预估成交额 ÷ 广告费',
    lines:m.rows.map(a=>[a.title,ratio(a.forecast*p.aov,a.budget)]),
    title:'渠道效率',steps:m.rows.map(a=>[
      a.title+' · '+num(a.forecast)+' 单',
      '到站转化率 '+rate(a.forecast,a.base)+'，目标需 '+rate(a.target,a.base)+'。']),
    foot:'按客单价 '+amount(p.aov)+' 计算，三项广告预计带来 '+money(orders*p.aov)+' 销售额。'}
 }
 const w=p.prelaunch
 if(p.isJP){
   const target=m.rows[0].target
   return {name:'预约跟进',lead:'预热留资',tag:'预计成交',value:num(w.orders)+' 单',
    caption:'按 '+pct(w.conversion)+' 转化率估算',
    lines:[['留资',num(w.leads)+' 条'],['目标',num(target)+' 单'],['所需留资',num(Math.ceil(target/w.conversion))+' 条']],
    title:'预约跟进',steps:[
      ['预热期收集意向','按使用场景整理留资名单，引导平台预约。'],
      ['上线前发送提醒','向已订阅用户说明上线时间和首日权益。'],
      ['上线后核对订单','对照平台成交记录，按实际订单去重。']],
    foot:'预热转化率参考区间为 3%–8%，预约人数单独统计。'}
 }
 const [a,b]=p.deposits
 const compare=d=>[money(d.price)+' 订金 · 预计 '+num(d.orders)+' 单',
   '付款率 '+pct(d.pay_rate)+'，预计 '+num(d.payers)+' 人付款，上线购买率 '+pct(d.purchase_rate)+'。']
 return {name:'订金转化',lead:'预热留资',tag:'两种情景',value:num(w.leads)+' 条',
  caption:'同一批意向用户',
  lines:[[money(a.price)+' 订金',num(a.orders)+' 单'],[money(b.price)+' 订金',num(b.orders)+' 单'],['预热周期',w.days+' 天']],
  title:'订金转化',steps:[compare(a),compare(b),['上线首周','向已付订金用户发送专属档链接，核对实际成交。']],
  foot:'两种情景分别测算，预测结果不相加。专属档成交与留资订单去重。'}
}
function reservation(r){
 return `<article class="ld-page ld-deposit" data-ledger="deposit" hidden>
   <div class="ld-slip">
    <div class="ld-tab">${r.lead}<span>${r.tag}</span></div>
    <strong>${r.value}</strong>
    <p>${r.caption}</p>
    <dl>${r.lines.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="ld-bar" aria-hidden="true"></div>
   </div>
   <div class="ld-steps">
    <h2>${r.title}</h2>
    <ol>${r.steps.map(([title,body])=>`<li><b>${title}</b><p>${body}</p></li>`).join('')}</ol>
    <p class="ld-foot">${r.foot}</p>
   </div>
 </article>`
}
export function markup(p,def){
 const m=funnel(p),r=receipt(p,m)
 return `<div class="ld-stage" data-lanes="${m.rows.length}">
   <div class="ld-head"><span>03　/　转化漏斗</span>
    <div role="group" aria-label="转化阶段">${['渠道预算','转化目标',r.name].map((name,i)=>`<button type="button" data-ld-step="${i}" aria-pressed="${i===0}">${name}</button>`).join('')}</div>
   </div>
   ${acquisition(p,m)}${conversion(p,m)}${reservation(r)}
 </div>`
}

// Sample the cohort for animation only. All displayed values use the full plan.
function cohort(plan){
 const bands=funnel(plan).rows.map(a=>{
   const count=Math.max(1,plan.crowd?Math.max(a.forecast,a.target):a.base)
   const n=Math.min(1600,count)
   return [n,a.forecast?Math.max(1,Math.round(a.forecast*n/count)):0]
 })
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 canvas.setAttribute('aria-hidden','true')
 const rows=bands.map(([count,won],channel)=>{
   let rank=0
   return Array.from({length:count},(_,index)=>{
     const scored=Math.floor((index+1)*won/count)>Math.floor(index*won/count)
     return {channel,index,rank:scored?rank++:-1,delay:((index*37)%97)/97}
   })
 })
 let w=0,h=0,old=''
 function resize(){
   w=canvas.clientWidth;h=canvas.clientHeight
   if(!ctx||!w||!h)return
   const ratio=Math.min(globalThis.devicePixelRatio||1,2)
   canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
   ctx.setTransform(ratio,0,0,ratio,0,0);old=''
 }
 function paint(p,t,quiet){
   if(!w||!h)resize()
   const fold=quiet?+(p>=.238):fade(.126,.433,p)
   const stamp=[w,h,Math.round(fold*1000),Math.round(t*100)].join()
   if(!ctx||!w||old===stamp)return
   old=stamp
   ctx.clearRect(0,0,w,h)
   const lanes=bands.length
   for(let lane=0;lane<lanes;lane++){
     const [n,bought]=bands[lane],y=(lane+.5)/lanes*h
     const columns=Math.max(1,Math.ceil(Math.sqrt(lanes*n*w/h)))
     const height=Math.ceil(n/columns),pitch=Math.min(w*.9/columns,h*.66/lanes/height)
     const cols=Math.max(1,Math.ceil(Math.sqrt(bought*w*.95/(h*.58/lanes))))
     const levels=Math.max(1,Math.ceil(bought/cols)),unit=Math.min(w*.93/cols,h*.66/lanes/levels)
     const target=(lane+.5)*h/lanes
     const tint=colors[lane]
     for(const r of rows[lane]){
       const x0=w*.5+(r.index%columns-(columns-1)*.5)*pitch
       const y0=y+(Math.floor(r.index/columns)-(height-1)*.5)*pitch
       const a=fade(.095*r.delay,.8+.2*r.delay,fold)
       const start=Math.max(.93,pitch*.75)
       if(r.rank<0){
         if(a>=.95)continue
         ctx.globalAlpha=(1-a)*(.32+.48*t)
         ctx.fillStyle=tint
         ctx.fillRect(x0*(1-a*.26),y0,start,start)
       }else{
         const x1=w*.5+(r.rank%cols-(cols-1)*.5)*unit
         const y1=target+(Math.floor(r.rank/cols)-(levels-1)*.5)*unit
         const bow=Math.sin(a*Math.PI),sweep=(lane?-1:1)*w*.045
         const x=x0+(x1-x0)*a+bow*sweep,y=y0+(y1-y0)*a+bow*h*(r.delay-.5)*.21
         if(bow>.01&&!quiet){
           const b=Math.max(0,a-.24),arc=Math.sin(b*Math.PI)
           ctx.beginPath()
           ctx.moveTo(x0+(x1-x0)*b+arc*sweep,y0+(y1-y0)*b+arc*h*(r.delay-.5)*.21)
           ctx.quadraticCurveTo(x+(x0-x1)*.08,y+(y0-y1)*.08,x,y)
           ctx.lineWidth=Math.max(1,unit*.14);ctx.strokeStyle=tint;ctx.globalAlpha=.21*bow;ctx.stroke()
         }
         const size=start+(unit*.80-start)*a
         if(size>5){
           ctx.globalAlpha=.85;ctx.fillStyle=lane?'#9a3614':'#0c286d'
           ctx.fillRect(x-size*.5,y-size*.38,size,size)
         }
         ctx.fillStyle=tint;ctx.globalAlpha=1
         ctx.fillRect(x-size*.5,y-size*.5,size,size)
         if(size>5){ctx.globalAlpha=.29;ctx.fillStyle='#fff';ctx.fillRect(x-size*.5,y-size*.5,size,Math.max(1,size*.12))}
       }
     }
   }
   ctx.globalAlpha=1
 }
 return {canvas,paint,resize}
}
export function mount(root,plan,api){
 const pages=[...root.querySelectorAll('.ld-page')],buttons=[...root.querySelectorAll('[data-ld-step]')]
 const chart=cohort(plan),plots=[...root.querySelectorAll('.ld-plot')]
 buttons.forEach((b,i)=>b.addEventListener('click',()=>api.go(stops[i]),{signal:api.signal}))
 let current=-1,age=0,dirty=true
 return {resize(){dirty=true},frame(s){
   if(!s.view){current=-1;return}
   // A small hysteresis zone prevents wheel bounce flipping between receipts.
   const next=s.p<(current===0?.247:.235)?0:s.p<(current===2?.573:.592)?1:2
   if(next!==current){
     current=next;age=0;dirty=true
     if(plots[current])plots[current].append(chart.canvas)
     pages.forEach((page,i)=>{
       page.hidden=i!==current
       buttons[i].setAttribute('aria-pressed',String(i===current))
     })
   }
   if(current>1)return
   if(dirty){chart.resize();dirty=false}
   age=s.reduced?1:clamp(age+(s.dt??.016)/.56)
   chart.paint(s.p,age,s.reduced)
 }}
}
