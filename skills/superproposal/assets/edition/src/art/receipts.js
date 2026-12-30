import {on,ns} from '../core/ui.js'
import {makePlan, plans, money, num} from '../model/finance.js'

const groups = ['全部','营销预算','订单来源','价格档位','渠道投放']
const pct = n => num(n)+'%'
const count = n => num(n)+' 单'
function ledger(p){
  const result=[]
  function add(group,title,label,value,rows,note){
    result.push({group,title,label,value,rows,note,target:p.target})
  }
  add(1,'营销预算','合计',money(p.marketing),[['营销费率',pct(p.marketingPct)],['广告投放',money(p.adTotal)]],p.market)
  for(const b of p.budget)add(1,b.name,'预算金额',money(b.amount),[['占目标',pct(b.pct)],['占营销预算',pct(100*b.amount/p.marketing)]],b.detail)
  add(2,'目标订单','订单总数',count(p.orders),[['加权客单价',money(p.aov)]],p.attribution)
  for(const s of p.sources)add(2,s.name,'订单目标',count(s.orders),[['订单占比',pct(s.pct)],['销售目标',money(s.amount)]],s.note)
  add(2,'付费渠道','广告成交',count(p.paid),[[p.crowd?'上线投放':'广告投入',money(p.crowd?p.liveAds:p.adTotal)],['计划回报',num(p.roas)+'×']],p.attribution)
  for(const r of p.rewards)add(3,r.name,'单笔支付',money(r.price),[['计划销量',count(r.qty)],['订单占比',pct(r.pct)],['销售额',money(r.amount)]],r.note)
  for(const r of p.channels)add(4,r.name,'订单目标',count(r.orders),[['渠道预算',money(r.amount)]],r.note)
  return result
}


export function markup(plan){
  const measures=[
    ['目标订单','订单目标',num(plan.orders),'单',[['平均客单价',money(plan.aov)],['每单营销费',money(plan.marketing/plan.orders,2)],['销售目标',money(plan.target)]]],
    ['付费渠道',plan.crowd?'上线广告成交':'广告成交',num(plan.paid),'单',[[plan.crowd?'上线投放':'广告费用',money(plan.crowd?plan.liveAds:plan.adTotal)],['归因销售',money(plan.paidSales)],['计划 ROAS',num(plan.roas)+'×']]],
    ['营销预算','营销预算',money(plan.marketing),'',[['占销售目标',pct(plan.marketingPct)],['广告投放',money(plan.adTotal)],['其余费用',money(plan.marketing-plan.adTotal)]]]
  ]

 return `<div class="plan-overview">
  <header><div><small>${plan.period}</small><h2>目标与营销预算</h2></div>
   <div class="plan-options" role="group" aria-label="销售目标">${plans.map(q=>`<button type="button" data-target="${q.target}" aria-pressed="${q.target===plan.target}">${money(q.target)}</button>`).join('')}</div>
  </header>
  <div class="plan-metrics">${measures.map(([entry,label,value,unit,lines])=>`<button type="button" class="plan-stat" data-entry="${entry}" aria-haspopup="dialog">
   <span class="plan-key">${label}<i>↗</i></span>
   <strong>${value}<small>${unit}</small></strong>
   ${lines.map(([key,v])=>`<span class="plan-pair">${key}<b>${v}</b></span>`).join('')}
  </button>`).join('')}</div>
  <footer><button type="button" ${plans.length===1?'hidden':''} data-entry="目标订单" aria-haspopup="dialog">查看两档目标对照 ↗</button><a href="#expenses">推广分配 ↓</a></footer>
 </div>
 <dialog class="plan-compare" aria-label="两档目标对照" data-native>
  <header><h2>两档目标对照</h2><button type="button" autofocus>关闭 ×</button></header>
  <label>查看项目<select></select></label>
  <div class="plan-results" aria-live="polite"></div>
  <footer><button type="button" data-shift="-1">← 上一项</button><span></span><button type="button" data-shift="1">下一项 →</button></footer>
 </dialog>`
}
export function mount(root,p,api){
 const modal=root.querySelector('.plan-compare'),picker=modal.querySelector('select')
 const {signal}=api
 const books=[plans[0],plans.at(-1)].map(q=>ledger(makePlan(q.target,p.days)))
 const items=books[0]
 let locked=false
 picker.innerHTML=groups.slice(1).map((group,j)=>`<optgroup label="${group}">${items.map((v,i)=>v.group===j+1?`<option value="${i}">${v.title}</option>`:'').join('')}</optgroup>`).join('')
 function show(i){
   picker.value=i
   const [a,b]=books.map(book=>book[i])
   const row=(k,x,y)=>`<div><span>${k}</span><b>${x}</b><b>${y}</b></div>`
   modal.querySelector('.plan-results').innerHTML=row('销售目标',money(a.target),money(b.target))+
     row(a.label,a.value,b.value)+a.rows.map(([k,x],j)=>row(k,x,b.rows[j][1])).join('')+
     (a.note===b.note?`<p>${a.note}</p>`:`<p>基础方案　${a.note}</p><p>进阶方案　${b.note}</p>`)
   modal.querySelector('footer span').textContent=ns(i+1)+' / '+items.length
 }
 function close(){
   if(!locked)return
   locked=false
   if(modal.open)modal.close()
   api.lock(false)
 }
 root.querySelectorAll('[data-entry]').forEach(btn=>on(btn,'click',()=>{
   show(items.findIndex(v=>v.title===btn.dataset.entry))
   modal.showModal();api.lock(true);locked=true
 },signal))
 on(picker,'change',()=>show(+picker.value),signal)
 modal.querySelectorAll('[data-shift]').forEach(b=>on(b,'click',()=>show((+picker.value+items.length+(+b.dataset.shift))%items.length),signal))
 on(modal.querySelector('header button'),'click',close,signal)
 on(modal,'close',close,signal)
 on(modal,'cancel',e=>{e.preventDefault();close()},signal)
 return {dispose:close}
}
