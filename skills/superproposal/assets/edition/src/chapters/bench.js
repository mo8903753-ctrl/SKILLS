import {product} from '../product/identity.js'
import {pricing} from '../product/pricing.js'
import {money} from '../model/finance.js'
import {source,on,fade,ringArrow} from '../core/ui.js'
function catalogue(){
 return [...pricing.sameTerm,...pricing.other].map(([name,price,terms,url,label,id],i)=>({i,name,price,terms,url,label,id,kind:i<pricing.sameTerm.length?0:1}))
}
const captions=pricing.captions
export const comparison={
 markup(p){
  const options=catalogue(),peak=Math.max(...options.map(c=>c.price),p.rewards[0].price)
  return `<div class="ed-bench" style="--home:${p.rewards[0].price/peak}">
   <header><div>02　/　价格与竞品</div><h2>竞品价格对照</h2><span>${source('research/market.html','市场与竞品研究')}</span></header>
   <div class="ed-priceboard">
    <a class="ed-brand" href="#pricing">
     <span>${product.name} ${ringArrow(45)}</span>
     <div><b>首发优惠</b><strong>${money(p.rewards[0].price)}</strong></div>
     <p>${pricing.reason}</p>
     <span>查看定价与销量 ${ringArrow(90)}</span>
    </a>
    <section class="ed-rivals">
     <nav aria-label="对比口径">${['直接竞品','替代方案','全部 · 美元'].map((label,i)=>`<button data-sort="${i}" aria-pressed="${!i}">${label}</button>`).join('')}</nav>
     <div class="ed-list" data-size="${pricing.sameTerm.length}">${options.map(({i,name,price,terms,url,label,id,kind})=>`<article data-kind="${kind}" style="--r:${price/peak}" ${kind?'hidden':''}>
       <button data-rival="${i}" aria-expanded="false"><span>${name}</span><b>${money(price)}</b><i>+</i>
          <span class="ed-compare-meter" aria-hidden="true"><span></span></span>
          <small>${label}</small></button>
       <div hidden><span>${terms}</span> ${source(url,'官网报价')} ${source('research/market.html#'+id,'竞品分析')}</div>
     </article>`).join('')}</div>
     <p class="ed-terms">${captions[0]}</p>
    </section>
   </div>
  </div>`
 },
 mount(root,p,api){
  const options=catalogue(),group=root.querySelector('.ed-bench'),tabs=[...root.querySelectorAll('[data-sort]')],list=root.querySelector('.ed-list'),cards=Array.from(list.children)
  const note=root.querySelector('.ed-terms'),buttons=cards.map(el=>el.firstElementChild)
  let current=0,expanded=-1,reduced=false,remembered='',entered=-1
  function rearrange(mode,pick=-1){
    const before=cards.map(card=>card.hidden?null:card.getBoundingClientRect())
    cards.forEach(card=>card.getAnimations().forEach(m=>m.cancel()))
    current=mode;expanded=pick
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',i===mode))
    const all=options.filter(v=>v.kind===mode||mode===2)
    if(mode===2)all.sort((a,b)=>a.price-b.price)
    for(const [i,card]of cards.entries()){
      const index=all.indexOf(options[i])
      card.hidden=index<0
      card.style.order=index
      buttons[i].setAttribute('aria-expanded',i===pick)
      card.lastElementChild.hidden=i!==pick
    }
    list.dataset.size=all.length
    note.textContent=captions[mode]
    const next=cards.map(card=>card.hidden?null:card.getBoundingClientRect())
    next.forEach((b,i)=>{
     if(!b||reduced||!cards[i].animate)return
     const a=before[i]
     cards[i].animate([{transform:a?'translateY('+(a.top-b.top)+'px)':'perspective(1000px) translateX(24%) rotateY(-24deg)',opacity:a?1:0},{transform:'none',opacity:1}],{duration:590,delay:a?0:Math.max(0,all.indexOf(options[i]))*42,easing:'cubic-bezier(.17,.83,.23,1)',fill:'backwards'})
    })
  }
  tabs.forEach((el,i)=>on(el,'click',()=>{if(current!==i)rearrange(i)},api.signal))
  buttons.forEach((el,i)=>on(el,'click',()=>rearrange(current,i===expanded?-1:i),api.signal))
  return {frame(s){
    reduced=s.reduced
    const val=reduced?1:fade(.69,.07,s.top/s.h)
    const open=reduced?1:fade(.72,0,s.top/s.h)
    if(entered!==open){
      entered=open
      cards.forEach((card,i)=>{
        const k=1-fade(.06*i,.7+i*.045,open)
        card.style.translate=k?'0 '+(1-i)*k*78+'%':''
        card.style.rotate=k?'1 0 0 '+k*(i+1)*12+'deg':''
        card.style.scale=k?1-i*.043*k:''
      })
    }
    if(val!==remembered){group.style.setProperty('--open',val);remembered=val}
  }}
 }
}
