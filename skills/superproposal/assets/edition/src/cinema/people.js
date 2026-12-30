import {fade, ns, on} from '../core/ui.js'
import {money} from '../model/finance.js'


import {data} from '../settings.js'
export const segments=data.audiences.map(([name,note],i)=>[name,i,note])
function catalogue(plan){return {groups:segments,scope:data.goalLabel+' '+money(plan.target),
 metrics:[['预估订单',String(plan.orders),'',data.attribution],['营销预算',money(plan.marketing),'',data.market]],sections:data.follow}}
function followPage({scope,metrics,sections}) {
  return `<div class="ppl-follow" inert>
    <div class="ppl-band">
      <div class="ppl-meta"><button type="button" data-ppl-go="index">↑ 六组受众</button><span>${scope}</span></div>
      <div class="ppl-columns">${metrics.map(([title,value,unit,detail])=>`
        <div><h3>${title}</h3><strong>${value}<span>${unit}</span></strong><p>${detail}</p></div>`).join('')}
      </div>
    </div>
    <div class="ppl-columns ppl-actions">${sections.map(([title,list])=>`
      <article><h3>${title}</h3><dl>${list.map(([key,value])=>`
        <div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl></article>`).join('')}
    </div>
  </div>`
}


export function markup(plan){
 const data=catalogue(plan)
 return `<div class="ppl-scene">
 <section class="ppl-index">
  <header><h2>六组受众</h2><div>广告预算 <b>${money(plan.adTotal)}</b></div></header>
  <div class="ppl-index-rows">${data.groups.map(([name,,description],i)=>`<div><i>${ns(i+1)}</i><h3>${name}</h3><p>${description}</p></div>`).join('')}</div>
  <button data-more>客服与复购　↓</button>
 </section>
 ${followPage(data)}</div>`
}
export function mount(root,plan,api){
 const first=root.querySelector('.ppl-index'),next=root.querySelector('.ppl-follow')
 on(first.querySelector('[data-more]'),'click',()=>api.go(.82),api.signal)
 on(next.querySelector('button'),'click',()=>api.go(.035),api.signal)
 return {frame({p,view,reduced,top,h}){
  if(!view)return
  const k=reduced?+(p>=.55):fade(.37,.68,p)
  const entrance=reduced?1:fade(.95,.09,top/h)
  first.style.transform='translateY('+(-k*35)+'%)'
  first.style.setProperty('--start',1-entrance)
  next.style.transform='translateY('+(100-100*k)+'%)'
  first.inert=k>.5;next.inert=k<=.5
 }}
}
