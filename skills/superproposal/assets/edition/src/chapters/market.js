import {hero,source,ns,ringArrow,clamp,fade,on} from '../core/ui.js'
import {money,num} from '../model/finance.js'
import {product} from '../product/identity.js'
import {pricing as detail} from '../product/pricing.js'

import {data,goals} from '../settings.js'
const labels=data.rewards.map(v=>v.name)
const sequence=labels.map((_,i)=>i)
const percent=v=>Number(v.toFixed(2))+'%'
function compare(p){
 const [main,club=main]=p.rewards
 const price=money(main.price),early=money(club.price)
 const entry=([name,amt,terms,url],own=false)=>`<div class="bench-entry ${own?'own':''}">
   <span>${url?source(url,name):name}</span><b>${typeof amt==='number'?money(amt):amt}</b><p>${terms}</p>
 </div>`
 return `<dialog class="price-notes" aria-label="同类产品价格依据" data-native>
   <header><b>${data.market}价格对照</b><button type="button" autofocus data-dismiss>关闭 ×</button></header>
   <section><h3>${detail.coverage}</h3>
    ${entry([product.name,early+' / '+price,detail.reason],true)}
    ${detail.sameTerm.map(r=>entry(r)).join('')}
    <h3>其他替代方案</h3>${detail.other.map(r=>entry(r)).join('')}
    <div class="price-insight"><p>${detail.reason}</p></div><footer>${detail.audit}。点击竞品名称查看来源。</footer>
   </section>
 </dialog>`
}
function description(k,p){return p.rewards[k].note}
function front(p,k){
 const r=p.rewards[k],price=money(r.price)
 return `<div class="pt-paper">
   <div class="pt-type"><span>${product.name}</span><i>${ns(sequence.indexOf(k)+1)} / ${ns(labels.length)}</i></div>
   <div class="pt-label"><b>${labels[k]}${r.tentative?' · 暂定':''}</b><small>${r.caption}</small></div>
   <strong class="pt-price" style="--digits:${Math.max(price.length,4)}"><sup>$</sup>${price.slice(1)}</strong>
   <p>${description(k,p)}</p>
   <div class="pt-stub"><div class="pt-barcode" aria-hidden="true"></div><span>${r.qty?percent(r.pct)+' 订单占比':'不计入目标'}</span></div>
  </div>`
}
function ticket(p){
 const main=p.rewards[0]
 const entries=sequence.map((k,j)=>{
   const r=p.rewards[k]
   return `<tr data-row="${k}" class="${j===0?'picked':''}">
     <th scope="row"><button type="button" aria-pressed="${j===0}" data-reward="${k}" aria-label="查看${labels[k]}档，站内 ${money(r.price)}"><i></i>${labels[k]}${r.tentative?'<small>暂定</small>':''}</button></th>
     <td>${money(r.price)}</td><td>${num(r.qty)}</td><td>${percent(r.pct)}</td><td>${money(r.amount)}</td>
    </tr>`
 }).join('')
 return `${compare(p)}<div class="pt-stage">
   <div class="pt-flight">
    <div class="pt-rig">
     <i class="pt-cord"></i>
     <div class="pt-sling">
       <div class="pt-back pt-one"></div><div class="pt-back pt-two"></div>
       <div class="pt-stack" aria-live="polite">${front(p,0)}</div>
       <i class="pt-eyelet"></i>
     </div>
    </div>
    <button class="pt-more" type="button" aria-label="切换到下一档"><span>左右拖动 · 下一档</span>${ringArrow()}</button>
   </div>
   <div class="pt-summary">
    <div class="pt-super"><span>02　/　定价与组合</span><div role="group" aria-label="销售目标">${goals.map((v,i)=>`<button type="button" data-target="${v}" aria-pressed="${v===p.target}">${money(v)}</button>`).join('')}</div></div>
    <h2>首发价 ${money(main.price)} <span>占订单 ${percent(main.pct)}</span></h2>
    <div class="pt-distribution" aria-label="各档预计订单占比">${sequence.filter(k=>p.rewards[k].qty).map(k=>`<span style="flex:${p.rewards[k].qty}"></span>`).join('')}</div>
    <table class="pt-ledger" aria-label="销售组合和预计订单"><thead><tr><th>选择档位</th><th>档位价</th><th>订单</th><th>占比</th><th>预计金额</th></tr></thead>
      <tbody>${entries}</tbody>
      <tfoot><tr><th>合计</th><td><small>均价</small>${money(p.aov)}</td><td>${num(p.orders)}</td><td>100%</td><td>${money(p.rewardTotal)}</td></tr></tfoot>
    </table>
    <p class="pt-benefit"></p><div class="pt-note"><p>${p.subscription?'当期订阅 '+money(p.inPeriod)+'，已计入目标。':''}${detail.reason}</p></div>
    <div class="pt-actions"><button type="button" data-open-price>对比 ${detail.sameTerm.length+detail.other.length} 款竞品 ${ringArrow(-45)}</button><a href="#budget">营销预算 ${ringArrow(90)}</a></div>
   </div>
  </div>`
}
export const voucher={
 markup:ticket,
 mount(root,p,api){
   const q=s=>root.querySelector(s),stage=q('.pt-stage'),rig=q('.pt-rig'),tag=q('.pt-sling'),paper=q('.pt-stack'),modal=q('.price-notes'),open=q('[data-open-price]')
   const back=[q('.pt-one'),q('.pt-two')],rows=[...root.querySelectorAll('.pt-ledger tbody tr')]
   let picked=Number(api.value?.('reward',0)??0),ang=0,speed=0,lift=0,drag=null,first=true,reduced=false
   function select(k,animate=true){
     if(k===picked&&animate)return
     const dir=sequence.indexOf(k)<sequence.indexOf(picked)?-1:1
     picked=k
     api.remember?.('reward',k)
     paper.innerHTML=front(p,k)
     q('.pt-benefit').textContent=description(k,p)
     rows.forEach(r=>{
       const active=Number(r.dataset.row)===k
       r.classList.toggle('picked',active);r.querySelector('button').setAttribute('aria-pressed',String(active))
     })
     if(animate&&!reduced){speed=dir*72;lift=.55}
   }
   select(picked,false)
   function close(){
     if(!modal.open)return
     modal.close();api.lock(false);open.focus({preventScroll:true})
   }
   on(open,'click',()=>{if(modal.open)return;api.lock(true);modal.showModal();modal.scrollTop=0},api.signal)
   on(q('[data-dismiss]'),'click',close,api.signal)
   on(modal,'cancel',e=>{e.preventDefault();close()},api.signal)
   on(modal,'click',e=>{if(e.target===modal)close()},api.signal)
   on(modal,'close',()=>api.lock(false),api.signal)
   for(const row of rows){
     on(row,'click',()=>select(Number(row.dataset.row)),api.signal)
     on(row.querySelector('button'),'keydown',e=>{
        const s=['ArrowUp','ArrowLeft'].includes(e.key)?-1:['ArrowDown','ArrowRight'].includes(e.key)?1:0
        if(!s)return
        e.stopPropagation();e.preventDefault()
        const target=rows[(rows.indexOf(row)+s+rows.length)%rows.length]
        target.querySelector('button').focus({preventScroll:true});select(Number(target.dataset.row))
     },api.signal)
   }
   const step=dir=>select(sequence[(sequence.indexOf(picked)+dir+sequence.length)%sequence.length])
   on(q('.pt-more'),'click',()=>step(1),api.signal)
   on(tag,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return
      tag.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:e.clientX,dx:0};tag.classList.add('held')
   },api.signal)
   on(tag,'pointermove',e=>{if(drag?.id===e.pointerId)drag.dx=e.clientX-drag.x},api.signal)
   for(let type of ['pointerup','pointercancel','lostpointercapture'])on(tag,type,e=>{
     if(!drag||drag.id!==e.pointerId)return
     const dx=type==='pointerup'?e.clientX-drag.x:drag.dx
     drag=null;tag.classList.remove('held')
     if(type==='pointerup'&&Math.abs(dx)>34)step(dx<0?1:-1)
   },api.signal)
   return {dispose(){if(modal.open)close()},frame(s){
     if(!s.view)return
     const {p:v,x,y,top,h,dt,view,mobile,w}=s
     reduced=s.reduced
     const small=mobile||w/h<1.04,amt=reduced?0:1,enter=0
     const spread=Math.sin(Math.PI*fade(0,.22,v))
     // A single physical swing. Scroll never changes an offer or its numbers.
     const goal=amt*(small?-1.5:1.85)+(drag?clamp(-drag.dx*.1,-17,17):amt*((small?1.2:2.0)*x+clamp(-s.v*.94,-4,4)))
     if(first||reduced){ang=goal;speed=0;lift=0;first=false}
     const tick=Math.min(dt,.05)
     speed+=(goal-ang)*tick*212;speed*=Math.exp(-tick*18);ang=clamp(ang+speed*tick,-22,22)
     lift*=Math.exp(-tick*9)
     const tilt=amt*(enter*64+x*6+spread*9+lift*33)
     rig.style.transform=`translate3d(${(small?2.5:3.2)*x*amt-enter*24}%,${-102*enter+(small?1:3.6)*spread*amt+y*1.2*amt}%,0) rotateZ(${ang+enter*31}deg)`
     tag.style.transform=`perspective(1600px) rotateX(${amt*(-2*y-4*spread+enter*22)}deg) rotateY(${tilt}deg) scale(${1+lift*.075+enter*.28})`
     back.forEach((el,i)=>{el.style.transform=`translateZ(${-4*(i+1)}px) rotate(${-(i+1)*(2.1+amt*(spread*(small?2:4)+lift*3))}deg)`})
   }}
 }
}
export function market(p){
 return [hero('comparison',2,'竞品与价格带','comparison',36,{mobile:39,tone:'#101114',spot:.25}),hero('pricing',2,'定价与销量','voucher',60,{mobile:44,tone:'#0d3acd',spot:.23})]
}
