import {data} from '../settings.js'
import {asset,clamp,fade,lerp,mediaPath,ns,on,ringArrow} from '../core/ui.js'
const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
import {plates,setupPrinting} from '../art/feature-print.js'
export function markup(){
 const block=data.blocks.product
 const [first,...panels]=block.rows
 const value=String(first[3]||first[0])
 const size=Math.min(16,60/Math.max(2,Array.from(value).length))
 const groups=data.features.map((f,i)=>[ns(i+1),safe(f.title),safe(f.body),safe(f.photo)])
 return `<div class="fw-area">
    <div class="fw-cut">
      <div class="fw-press" aria-hidden="true">${plates()}</div>
      <div class="fw-research">
        <div><span><em>01</em> / ${safe(first[0]||block.title)}</span><span class="source-link">${safe(block.title)}</span></div>
        <h2 style="font-size:min(20svh,${size}vw)">${safe(value)}<small style="font-size:min(.42em,3.25vw)">${safe(first[2])}</small></h2>
        <p style="font-size:clamp(13px,min(3.4vw,2.2svh),22px);line-height:1.36">${safe(first[1])}</p>
      </div>
    </div>
    <div class="fw-deck" style="visibility:hidden">
      ${groups.map(([name,question,desc,id],i)=>`<figure class="fw portrait-${i}">
        ${asset(id,'')}
        <figcaption><span>${name}</span><h3>${question}</h3><p>${desc}</p></figcaption>
      </figure>`).join('')}
      <div class="fw-divider"><input type="range" min="36" max="64" step="1" value="50" aria-label="调整两张场景图的宽度"><div aria-hidden="true">${ringArrow(180)}${ringArrow()}</div></div>
    </div>
    <div class="fw-notes" style="visibility:hidden">
      ${panels.map(([title,body,metric,value],i)=>`<div class="${i?'fw-groups':'fw-reading'}"><span>${safe([metric,value].filter(Boolean).join(" · "))}</span><h2 style="max-width:58%;font-size:clamp(16px,min(4.8vw,3.8svh),44px)">${safe(title)}</h2><p>${safe(body)}</p></div>`).join('')}
      <div class="fw-controls" role="group" aria-label="产品场景">
        ${['概览','对照','全览'].map((label,i)=>`<button type="button" data-fw="${i}" aria-pressed="${i===0}">${label}</button>`).join('')}
      </div>
    </div>
  </div>`
}
export function mount(root,plan,api){
 const q=s=>root.querySelector(s),els=s=>[...root.querySelectorAll(s)]
 const cut=q('.fw-cut'),deck=q('.fw-deck'),portraits=els('.fw'),images=portraits.map(n=>n.querySelector('img'))
 const text=q('.fw-research'),print=q('.fw-press'),press=setupPrinting(print,api.signal)
 const caption=q('.fw-notes'),pair=q('.fw-reading'),audience=q('.fw-groups')
 const buttons=els('[data-fw]'),slider=q('.fw-divider input'),divider=q('.fw-divider')
 let split=.5,wanted=.5,prior=-1,a=0,b=0,width,height
 const stages=[.041,.487,.959]
 for(const [i,button] of buttons.entries())on(button,'click',()=>api.go(stages[i]),api.signal)
 on(slider,'input',()=>{wanted=+slider.value/100},api.signal)
 on(slider,'dblclick',()=>{slider.value=50;wanted=.5},api.signal)
 function resize(){
   width=deck.clientWidth;height=deck.clientHeight
   press.resize()
 }
 resize()
 function frame(s){
   if(!s.view){prior=-1;return}
   const {w,h,p,dt,reduced}=s,portrait=w/h<=1.02
   const phase=p<.286?0:p<.72?1:2
   // Finish each change even if the scroll stops exactly at a chapter boundary.
   const step=reduced||prior<0?1:1-Math.exp(-dt*18)
   const approach=(value,target)=>Math.abs(value-target)<.002?target:lerp(value,target,step)
   const entering=reduced?+(phase>0):fade(.175,.396,p)
   const opening=reduced?+(phase===2):fade(.607,.829,p)
   a=prior<0?entering:approach(a,entering);b=prior<0?opening:approach(b,opening)
   if(prior!==phase){
     cut.inert=phase!==0;deck.inert=caption.inert=phase===0
     buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===phase)))
     pair.hidden=phase===2;audience.hidden=phase!==2
     deck.classList.toggle('fw-expanded',phase===2)
     portraits.slice(2).forEach(card=>card.inert=phase!==2)
     prior=phase
   }
   cut.style.visibility=a===1?'hidden':'visible'
   if(a<1){
     press.frame(s,a)
     text.style.transform=`translateY(${-a*32}%)`
     text.style.opacity=1-fade(0,.74,a)
     print.style.transform=`scale(${1+a*.1})`
   }
   if(a===0){deck.style.visibility=caption.style.visibility='hidden';return}
   deck.style.visibility=caption.style.visibility='visible'
   split=approach(split,wanted)
   const gap=Math.max(3,Math.round(Math.min(width,height)*.009))
   const mid=width*split
   const each=(width-(portrait?gap:gap*3))/(portrait?2:4)
   const tall=portrait?(height-gap)*.5:height
   // The first two portraits retain their position in the four-family view.
   for(const [i,el] of portraits.entries()){
      const col=portrait?i%2:i,row=portrait?Math.floor(i/2):0
      const tab=i<2
      const startX=tab?(i===0?0:mid+gap*.5):portrait?col*(each+gap):width+(i-2)*each
      const startY=tab?0:portrait?height+gap:0
      const startW=tab?(i===0?mid:width-mid)-gap*.5:each
      const left=lerp(startX,col*(each+gap),b),top=lerp(startY,row*(tall+gap),b)
      const u=lerp(startW,each,b),v=lerp(tab?height:tall,tall,b)
      el.style.width=u+'px';el.style.height=v+'px'
      const sweep=Math.sin(b*Math.PI)
      const lift=(1-a)*height*(i===0?.48:.72)+sweep*height*[.045,-.08,.12,-.14][i]
      const twist=(i%2?-1:1)*((1-a)*10+sweep*(tab?3:6))
      el.style.transform=`perspective(1600px) translate3d(${left}px,${top+lift}px,0) rotateZ(${twist}deg) rotateY(${(1-a)*18+sweep*(i%2?-13:13)}deg)`
      el.style.visibility=!tab&&b===0?'hidden':'visible'
      const full=tab?a:Math.min(a,fade((i-2)*.09,.87+(i-2)*.13,b))
      el.style.clipPath=full===1?'none':`inset(${(1-full)*100}% 0 0)`
      const peek=reduced?0:(portrait?.029:.049)*(b>.7?1:.5)
      const drift=s.x*(i%2?1:-1)*peek*40
      images[i].style.transform=`translate3d(${drift}%,${s.y*peek*31}%,0) scale(${1+peek+(1-full)*.18+sweep*.12})`
      const fg=el.lastElementChild
      fg.style.opacity=fade(.36,.93,full)
      fg.style.transform=`translateY(${(1-full)*38}%)`
   }
   divider.style.opacity=fade(.76,1,a)*(1-fade(0,.19,b))
   divider.inert=!(a>.945&&b<.08&&phase===1)
   divider.style.setProperty('--split',split*100+'%')
   caption.style.transform=`translateY(${(1-a)*100}%)`
 }
 return {frame,resize,dispose(){press.dispose?.()}}
}
