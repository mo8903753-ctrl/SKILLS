import {data,optionName,options} from '../settings.js'
import {money,num,plans,makePlan} from '../model/finance.js'
import {photo,daysButtons,ringArrow,fade,on} from '../core/ui.js'

const lines=[
 ['营销预算','budget',p=>p.marketing,money],
 ['订单目标','orders',p=>p.orders,n=>num(n)+' 单'],
 ['广告投放','expenses',p=>p.adTotal,money],
 ['加权客单价','pricing',p=>p.aov,money]
]
function summary(p){
 const [base,full=base]=plans.map(v=>makePlan(v.target,p.days)),high=plans.length>1&&p.target===full.target
 return `<div class="goal-rail" inert>
  <div class="goal-choices" role="group" aria-label="选择${data.goalLabel}">
    ${plans.map((v,i)=>`<button type="button" data-target="${v.target}" aria-pressed="${v.target===p.target}" aria-label="${i?'进阶':'基础'}方案　${money(v.target)}">${(i?'进阶 ':'基础 ')+money(v.target)}</button>`).join('')}
  </div>
  <div class="goal-month"><span>${options.length>1?data.variable:data.market}</span>${daysButtons(p)}</div>
  <button type="button" class="goal-open" aria-haspopup="dialog">目标明细 ${ringArrow(-45)}</button>
 </div>
 <dialog class="goal-detail" aria-label="${data.goalLabel}明细" data-native>
 <div class="launch-brief ed-summary" data-level="${high?1:0}">
 <div class="brief-reel"><figure class="opener-shot">${photo('senior','产品展示')}</figure></div>
 <div class="brief-result">
  <header><span>${high?'进阶':'基础'}方案 ${optionName(p.days)}</span><button type="button" class="goal-close" autofocus>关闭 ×</button></header>
  <div class="br-focus">
   <h2 data-roll>${money(p.target)}</h2>
   <p>加权客单价 ${money(p.aov)}<span>${data.goalLabel} ${money(p.target)}</span></p>
  </div>
  <div class="ed-gain" ${plans.length===1?'hidden':''}><span>从基础方案到进阶方案</span><b>销售目标 +${money(full.target-base.target)}</b></div>
  <div class="br-terms">
   ${lines.map(([name,key,value,format],i)=>`<a href="#${key}">
     <span>${name}${!i?' · '+p.marketingPct+'%':''}</span>
     <strong data-roll>${format(value(p))}</strong>
     <em>${value(full)>value(base)?'+':''}${format(value(full)-value(base))}</em>
     <i><b style="--fill:${value(p)/value(full)};--from:${value(high?base:full)/value(full)}"></b></i>
   </a>`).join('')}
  </div>
  <nav><a href="#pricing">首发价 ${money(p.rewards[0].price)} ${ringArrow(-45)}</a><a href="#operations">获客行动 ${ringArrow(-45)}</a><a href="#wall">广告素材 ${ringArrow(-45)}</a></nav>
 </div></div></dialog>`
}
export const decisionSheet={
 markup:summary,
 mount(root,p,api){
   const rail=root.querySelector('.goal-rail'),modal=root.querySelector('.goal-detail')
   const open=rail.querySelector('.goal-open')
   let locked=false,previous=-1,previousOffset
   function unlock(){
     if(locked){locked=false;api.lock(false)}
   }
   function close(){
     if(modal.open)modal.close()
     unlock()
   }
   on(open,'click',()=>{modal.showModal();api.lock(true);locked=true},api.signal)
   on(modal,'cancel',e=>{e.preventDefault();close()},api.signal)
   on(modal,'close',unlock,api.signal)
   on(modal.querySelector('.goal-close'),'click',close,api.signal)
   on(modal,'click',e=>{if(e.target.closest('a[href^="#"]'))close()},api.signal)
   return {dispose:close,frame({top,h,reduced,view}){
     const k=view?(reduced?+(top<=.3*h):fade(.54,.25,top/h)):0
     const offset=-Math.max(0,top)+(1-k)*h*.12
     if(previous===k&&previousOffset===offset)return
     previous=k;previousOffset=offset
     rail.style.opacity=k
     rail.style.transform='translate3d(0,'+offset+'px,0)'
     rail.inert=k<.88
   }}
 }
}

export function turnDecision(root,previous,next){
 if(!root||previous===next)return
 const direction=previous<next?1:-1
 const figures=root.ownerDocument.querySelectorAll('#cover .flight-math strong')
 figures.forEach((el,i)=>{
   if(i===3)return
   el.getAnimations().forEach(animation=>animation.cancel())
   el.animate([
     {clipPath:direction>0?'inset(100% -6% -6%)':'inset(-6% -6% 100%)',translate:'0 '+direction*20+'%'},
     {clipPath:'inset(-6%)',translate:'0 0'}
   ],{duration:510,delay:40*i,easing:'cubic-bezier(.16,.78,.18,1)',fill:'backwards'})
 })
}
