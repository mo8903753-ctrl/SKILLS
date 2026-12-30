import {hero,spread,photo,film,source,known,ns,chapters,mainIDs,tones,ringArrow,nextButton,wordmark,clip,lerp,fade,clamp,daysButtons,targetButtons} from '../core/ui.js'
import {money,num} from '../model/finance.js'
import {flightMarkup,launchFlight} from '../cinema/flight.js'
export const coverArt={markup:flightMarkup,mount:launchFlight}

export {decisionSheet as openingArt} from './summary.js'
export const logicArt={
 markup:p=>`<div class="logics">
  <div class="logics-head"><div class="strap"><span>待填</span><span>待填</span></div>
  <h2>待填</h2></div>
  <div class="logic-list">${[
    ['待填','待填','待填',num(p.months[0].units)+'待填'],
    ['待填','待填','待填',p.costs[1].roas.toFixed(2)+'× ROAS'],
    ['待填','待填','待填','待填']
  ].map(([h,t,l,k],i)=>`<article class="logic"><strong>0${i+1}</strong><div><h3>${h}</h3><p>${t}</p></div><aside>${l}<b>${k}</b></aside></article>`).join('')}</div>
 </div>`,
 mount(root){const rows=[...root.querySelectorAll('.logic')];return {frame({p,x,y,mobile,reduced}){
    rows.forEach((el,i)=>{
      const beta=fade(.025+i*.235,.32+i*.235,p),amount=reduced?1:beta
      if(mobile){
        el.style.transform=`translate3d(0,${(1-amount)*62}%,0)`
      }else el.style.transform=`translate3d(0,${(1-amount)*(63+i*7)}%,0)`
      el.querySelector('strong').style.transform=`translate3d(${x*3}%,${(1-amount)*18+y*4}%,0)`
    })
   }}}
}
export function opening(p){
 const overview=hero('overview',0,'待填','openingArt',34,{spot:.04,mobile:28,tone:'transparent'})

 return [hero('cover',0,'待填','coverArt',124+overview.length,{mobile:118+overview.mobile,tone:'#0d3acd'}),overview]
}
const storylines=[
 null,['待填','待填','walk',['product-stage','fitting','audience']],null,
 ['待填','待填','daylight',['operations','budget','expenses','orders','milestones','funnel','deposit']],
 ['待填','待填','work',['formats','creative','wall','spend','markets','benchmark']],
 ['待填','待填','gathering',['weeks','gantt','creators','case-list','platform','legacy','decision']]
]
export function portico(n,points,plan){
 let [title,summary,image,links]=storylines[n],tone=tones[n],toneStyle=n===3?'dark':'bright'
 return hero(mainIDs[n],n,chapters[n],'chapter',n<3?38:52,{spot:.08,mobile:n<3?42:54,tone,portico:n,markup:`<div class="report-chapter ${toneStyle}" style="--ch:${tone}">
   <div class="chapter-banner">
     <div class="banner-caption"><span class="chapter-label">${ns(n)}. &nbsp; ${chapters[n]}</span>
       <h2>${title.split('\n').map(s=>`<span><i>${s}</i></span>`).join('')}</h2>
       <p>${summary}</p>
     </div>
     <div class="banner-imprint"><div class="dotplate">${photo(image)}</div><div class="colorplate">${photo(image)}</div></div>
   </div>
   <div class="chapter-contents">
     <div><div class="chapter-label">${ns(n)} &nbsp;/&nbsp; 05</div><strong>${chapters[n]}</strong>
      <div class="ed-chapter-value">${n===3?'<b>'+plan.channels.length+'</b>待填':n===4?'<b>'+money(plan.adTotal)+'</b>待填':'<b>M1–6</b>待填'}</div></div>
     <section>
       <span class="chapter-label">待填</span>
       <ul>${links.map((id,i)=>`<li><a href="#${id}"><b>${ns(i+1)}</b>${points[id]||id}${ringArrow()}</a></li>`).join('')}</ul>
       ${nextButton(links[0],'待填'+(n===3?'待填':chapters[n]))}
     </section>
   </div>
 </div>`})
}
export const chapter={
 mount(root){
   const h=root.querySelector('.report-chapter'),surface=h.querySelector('.chapter-banner'),txt=h.querySelector('.banner-caption'),half=h.querySelector('.dotplate'),rich=h.querySelector('.colorplate'),section=h.querySelector('.chapter-contents'),img=rich.querySelector('img'),mono=half.querySelector('img')
   return {frame({p,mobile,x,y,w,h:height,view,reduced,active}){
     const q=fade(.17,.84,p),q2=fade(.18,.77,p),percent=mobile?.33:.413
     const settle=reduced?1:active?1:p>.9?1:fade(.03,.92,view)
     const top=mobile?height*.54:height*.53
     const shrink=mobile?.54:.37
     txt.style.transform=`translate3d(0,${-q*height*.58}px,0)`
     txt.style.opacity=1-fade(.225,.565,p)
     surface.style.transform='translateZ(0)'
     root.style.setProperty('--arrive',1-settle)
     const left=lerp(0,mobile?14:16,q)
     const leftWidth=Math.round(w*percent)
     const mainTop=lerp(top,mobile?height*.12:height*.43,q)
     const bw=lerp(w-leftWidth,mobile?w-28:leftWidth-16,q),bh=lerp(height-top,mobile?height*.29:height*.52,q)
     half.style.width=leftWidth+'px';half.style.height=(height-top)+'px'
     half.style.transform=`translate3d(${-q2*leftWidth}px,${top+height*.12*(1-settle)}px,0)`
     rich.style.transform=`translate3d(${lerp(leftWidth,left,q)}px,${mainTop+height*.18*(1-settle)}px,0)`
     rich.style.width=bw+'px';rich.style.height=bh+'px'
     img.style.transform=`scale(${1.15+(1-settle)*.27}) translate(${x*3.1}%,${y*3}%)`
     mono.style.transform=`scale(${1.28+(1-settle)*.47}) translate(${-x*6}%,${-y*5}%)`
     section.style.opacity=fade(.48,.765,p)
     section.style.transform=`translate3d(0,${(1-q)*45}%,0)`
     section.inert=p<.73
   }}
 }
}
