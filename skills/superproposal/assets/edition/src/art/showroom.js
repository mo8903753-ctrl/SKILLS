import {galleryCamera} from './gallery-camera.js'
import {clamp,fade,lerp,cycle,ns,on} from '../core/ui.js'

// Only editorial content belongs in this collection. The financial plan has its own stage.
import {data} from '../settings.js'
export const works=data.operations
const tags=works.map(w=>w.tag)
const shortNames=works.map(w=>w.short)
const shortTopics=works.map(w=>w.caption)
const n=works.length
const image=i=>`<img draggable="false" src="assets/static/exhibit-${works[i].art}.svg" alt="">`
const arrows=`<div class="room-arrows"><button type="button" data-delta="-1" aria-label="上一幅">←</button><button type="button" data-delta="1" aria-label="下一幅">→</button></div>`
export function markup(){
 return `<div class="room">
 <div class="room-walk">
  <svg class="room-architecture" aria-hidden="true" width="100%" height="100%">
   <defs>
    <linearGradient id="plaster"><stop stop-color="#f7f6f2"/><stop offset=".38" stop-color="#faf9f5"/><stop offset="1" stop-color="#faf9f5"/></linearGradient>
    <linearGradient id="concrete" x2="0" y2="1"><stop stop-color="#cac7c2"/><stop offset="1" stop-color="#cfccc7"/></linearGradient>
   </defs>
   <path class="room-floor" fill="url(#concrete)"/><path class="room-wall" fill="url(#plaster)"/>
  </svg>
  <svg aria-hidden="true" width="100%" height="100%" class="room-return">
    <defs><linearGradient id="return-light"><stop stop-color="#faf9f5"/><stop offset=".6" stop-color="#f7f6f2"/><stop offset="1" stop-color="#f7f6f2"/></linearGradient></defs>
    <path fill="url(#return-light)"/>
  </svg>
  <div class="room-look" aria-hidden="true"><span>靠近查看</span></div>
  <div class="room-pieces">
   ${works.map((w,i)=>`<button type="button" data-art="${i}" aria-label="靠近 ${w.name} · ${w.topic}">
    ${image(i)}
   </button>`).join('')}
   ${works.map((w,i)=>`<span class="room-plaque" aria-hidden="true"><b>${w.name}</b><span>${w.topic}</span><small>MARKETING GALLERY　/　${ns(i+1)}</small><b>${shortNames[i]}</b><span>${shortTopics[i]}</span><strong>${tags[i]}</strong></span>`).join('')}
  </div>
 </div>
 <div class="room-ui">
   <div class="room-mode" role="group" aria-label="浏览方式"><button aria-pressed="true" type="button" aria-label="展厅">Gallery</button><button aria-pressed="false" type="button" aria-label="列表">List</button></div>
   <div class="room-list" hidden data-native>
    <header><h2>运营全景</h2><small>Marketing Gallery　/　${n}</small></header>
    ${works.map((w,i)=>`<button type="button" data-index="${i}"><span class="room-thumb">${image(i)}</span><span><b>${w.name}</b><small>${w.topic}</small></span><i>↗</i></button>`).join('')}
   </div>
   <footer class="room-foot">
    <button type="button" class="room-now" aria-haspopup="dialog"><small></small><strong></strong><span></span></button>
    <div class="room-instructions">${arrows}<div class="room-guide"><span>滚动或拖动浏览</span><span>点击画作靠近查看</span></div></div>
   </footer>
 </div>
 <dialog class="room-zoom" aria-labelledby="room-name" data-native>
   <button type="button" class="room-back" autofocus>← 返回展厅</button>
   <article aria-live="polite"></article>
   ${arrows}
 </dialog>
 </div>`
}

// Analytic critically damped motion. Elapsed time determines the response on
// both 60 and 120 Hz screens, including quick changes of direction.
function spring(){
 let value=0,velocity=0
 return (goal,dt,rate,instant)=>{
   if(instant||Math.abs(value-goal)+Math.abs(velocity)<.0003){velocity=0;return value=goal}
   const d=value-goal,v=velocity+rate*d,k=Math.exp(-rate*dt)
   velocity=(velocity-rate*v*dt)*k
   return value=goal+(d+v*dt)*k
 }
}
export function mount(root,plan,api){
 const el=root.querySelector('.room'),get=q=>el.querySelector(q)
 const space=get('.room-walk'),panel=get('dialog'),article=get('article'),list=get('.room-list')
 const hint=get('.room-look'),prompt=hint.firstElementChild
 const mode=[...el.querySelectorAll('.room-mode button')],current=get('.room-now')
 const cards=[...el.querySelectorAll('[data-art]')],paint=galleryCamera(el,cards,works,[...el.querySelectorAll('.room-plaque')])
 const listen=(node,type,cb,opt)=>on(node,type,cb,api.signal,opt)
 const approach=spring(),read=spring()
 const guide=get('.room-guide')
 let progress=0,offset=0,position=0,selected=0,shown=-1,drag=null,ignoreClick=false
 let examining=false,managing=false,primed=false,returnTo,fromList=false,nearBeforeDetail=false
 let lastState=null,lens=0,page=0,drive=2.75,switched=false,lockedAt=0
 let pointer=null,lastHint=""
 const reveal=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
     entry.target.classList.add('in-frame');reveal.unobserve(entry.target)
   }
 },{root:list,threshold:.05})
 api.signal.addEventListener('abort',()=>reveal.disconnect(),{once:true})
 function forgetHover(){
   pointer=null;hint.classList.remove('is-over','is-visible')
 }
 function setList(yes){
   forgetHover()
   if(yes)stepBack()
   if(!yes&&!list.hidden&&!lastState?.reduced){
     space.animate([{opacity:0},{opacity:1}],{duration:390,easing:'ease-out'})
   }
   list.hidden=!yes
   reveal.disconnect()
   if(yes){
     for(const button of list.querySelectorAll('button')){
       button.classList.remove('in-frame');reveal.observe(button)
     }
   }
   el.classList.toggle('is-list',yes)
   space.inert=yes
   mode.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===+yes)))
 }
 function describe(){
   const work=works[selected]
   article.scrollTop=0
   article.innerHTML=`<small>${ns(selected+1)} &nbsp;/&nbsp; ${n}　 运营全景</small><h3 id="room-name">${work.name}</h3><h4>${work.topic}</h4><p>${work.intro}</p><ul>${work.steps.map(v=>`<li>${v}</li>`).join('')}</ul>`
 }
 function setInspect(i){
   if(examining)cards[selected].setAttribute('aria-label','靠近 '+works[selected].name+' · '+works[selected].topic)
   examining=i!==null
   if(examining){
     selected=i
     cards[i].setAttribute('aria-label','查看 '+works[i].name+' · '+works[i].topic+'运营内容')
   }
   el.classList.toggle('is-close',examining)
   prompt.textContent=examining?'打开详情':'靠近查看'
   guide.firstElementChild.textContent=examining?'再次点击画作打开详情':'滚动或拖动浏览'
   guide.lastElementChild.textContent=examining?'点空白处或按 Esc 后退':'点击画作靠近查看'
 }
 function stepBack(){
   if(!examining)return
   setInspect(null)
   forgetHover()
 }
 function anchor(){
   const y=root.getBoundingClientRect().top
   if(Math.abs(y)>1)api.go(y>0?0:1,{instant:true})
 }
 function see(i){
   anchor()
   if(examining&&selected===i){details(i,cards[i]);return}
   offset=position-progress
   lockedAt=progress
   setInspect(i)
 }
 function details(i,trigger){
   forgetHover()
   anchor()
   fromList=!list.hidden
   nearBeforeDetail=examining
   returnTo=trigger
   if(fromList){
     setList(false)
     position=i;offset=position-progress;switched=true
   }
   lockedAt=progress
   setInspect(i)
   describe()
   panel.showModal()
   api.lock(true);managing=true
 }
 function close(full=false){
   if(!managing)return
   managing=false
   if(panel.open)panel.close()
   api.lock(false)
   if(!nearBeforeDetail||full)stepBack()
   if(fromList&&!full)setList(true)
   const dest=fromList&&full?mode[0]:returnTo
   dest?.focus({preventScroll:true})
 }
 function shift(d){
   forgetHover()
   if(panel.open){
     const i=cycle(selected+d,n)
     position=i;offset=i-progress
     setInspect(i);describe()
     if(!lastState?.reduced){
       const options={duration:430,easing:'cubic-bezier(.22,.77,.2,1)'}
       article.animate([{opacity:0,transform:'translateX('+d*18+'px)'},{opacity:1,transform:'none'}],options)
       cards[i].firstElementChild.animate([{clipPath:d>0?'inset(0 100% 0 0)':'inset(0 0 0 100%)'},{clipPath:'inset(0)'}],options)
     }
     return
   }
   const base=position
   stepBack()
   offset=Math.round(drive===5.5?progress+offset:base)+d-progress
   drive=5.5
 }
 mode.forEach((b,i)=>listen(b,'click',()=>setList(i===1)))
 listen(list,'click',e=>{const b=e.target.closest('[data-index]');if(b)details(+b.dataset.index,b)})
 listen(get('.room-back'),'click',()=>close(true))
 listen(panel,'click',e=>{if(e.target===panel)close(true)})
 listen(panel,'cancel',e=>{e.preventDefault();close()})
 listen(panel,'close',()=>{if(!panel.open)close()})
 listen(current,'click',()=>details(shown,current))
 el.querySelectorAll('[data-delta]').forEach(b=>listen(b,'click',()=>shift(+b.dataset.delta)))
 listen(window,'keydown',e=>{
   if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||!lastState?.active||!primed)return
   if(!panel.open&&document.documentElement.hasAttribute('data-locked'))return
   if(e.key==='Escape'&&!panel.open){
     if(!list.hidden){setList(false);mode[0].focus({preventScroll:true})}
     else stepBack()
   }
   if(list.hidden&&(e.key==='ArrowRight'||e.key==='ArrowLeft')&&(examining||el.contains(e.target))){
      e.preventDefault();shift(e.key==='ArrowRight'?1:-1)
   }
 },{capture:true})
 listen(space,'click',e=>{
   if(ignoreClick&&e.detail!==0)return
   const b=e.target.closest('[data-art]')
   if(b)see(+b.dataset.art)
   else stepBack()
 })
 listen(space,'pointerdown',e=>{
   if(e.button||!e.isPrimary)return
   forgetHover();ignoreClick=false
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,origin:position,at:e.timeStamp,last:e.clientX,velocity:0}
   if(!examining)offset=position-progress
 })
 listen(space,'pointerleave',forgetHover)
 function indicate(e){
   const card=e.target.closest('[data-art]')
   const open=examining&&card===cards[selected]
   const label=open?'打开详情':examining?'切换展画':'靠近查看'
   if(prompt.textContent!==label)prompt.textContent=label
   hint.classList.toggle('is-over',!!card)
 }
 listen(space,'pointerover',indicate)
 listen(space,'pointermove',e=>{
   if(!drag&&e.pointerType==='mouse'){
     pointer=[e.clientX,e.clientY]
     indicate(e)
     hint.classList.add('is-visible')
     return
   }
   if(!drag||drag.id!==e.pointerId)return
   const dx=e.clientX-drag.x
   if(!ignoreClick){
     if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(e.clientY-drag.y))return
     stepBack();ignoreClick=true;space.setPointerCapture(e.pointerId)
     space.classList.add('dragging')
   }
   drive=3.5
   const pitch=e.pointerType==='touch'?innerWidth*.36:clamp(innerWidth*.069,73,160)
   drag.velocity=lerp(drag.velocity,(drag.last-e.clientX)/pitch/Math.max(9,e.timeStamp-drag.at),.62)
   drag.at=e.timeStamp;drag.last=e.clientX
   offset=drag.origin-dx/pitch-progress
 })
 function endDrag(e){
    if(!drag||drag.id!==e.pointerId)return
    if(e.type==='lostpointercapture'&&e.target!==space)return
    if(ignoreClick&&e.type==='pointerup'){
      const flick=drag.velocity*Math.max(0,65-e.timeStamp+drag.at)
      offset+=clamp(flick,-.39,.39)
    }
    if(!ignoreClick&&e.pointerType==='mouse'&&e.target.closest?.('[data-art]')){
      pointer=[e.clientX,e.clientY]
      hint.classList.add('is-visible','is-over')
    }
    drag=null;space.classList.remove('dragging')
    if(ignoreClick)drive=2.65
 }
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(window,ev,endDrag)
 listen(space,'wheel',e=>{
   if(e.ctrlKey)return
   if(examining)stepBack()
   if(Math.abs(e.deltaX)<=Math.abs(e.deltaY)||!e.deltaX)return
   e.preventDefault();drive=2.75
   offset+=e.deltaX/Math.min(innerWidth*.4,innerHeight*.24)
 },{passive:false})
 function frame(state){
   if(!state.view){
     stepBack();forgetHover();primed=false
     if(!list.hidden)setList(false)
     return
   }
   lastState=state
   const {dt,p,reduced}=state
   const scroll=clamp((p-.025)/.95)*(n-1)
   if(Math.abs(progress-scroll)>.0001){
     drive=2.75
     if(!panel.open&&examining&&Math.abs(scroll-lockedAt)>.11)stepBack()
   }
   progress=scroll
   if(!primed){position=progress+offset;primed=true;switched=true}
   if(!list.hidden&&state.active)return
   if(!state.active&&!list.hidden)setList(false)
   if(!examining){
     const goal=progress+offset
     const rate=drag&&ignoreClick?5.8:state.navigating?8:drive
     position=Math.abs(goal-position)<.0003||reduced?goal:lerp(position,goal,1-Math.exp(-rate*dt))
   }
   lens=approach(examining?1:0,dt,panel.open?13:5.75,reduced||switched)
   page=read(panel.open?1:0,dt,9,reduced||(!panel.open&&switched))
   if(panel.open){
     // The shortcut can start across the aisle. Reveal copy only after
     // the poster clears the typesetting area, even on a slow display.
     const reveal=fade(.907,.996,Math.min(lens,page))
     const alpha=String(reveal)
     if(article.style.opacity!==alpha){
       article.style.opacity=alpha
       article.style.transform='translateX('+(1-reveal)*2+'vw)'
     }
   }
   switched=false
   const index=examining?selected:cycle(Math.round(position),n)
   if(index!==shown){
     shown=index
     const cur=works[index]
     current.querySelector('small').textContent='运营全景　'+ns(index+1)+' / '+n
     current.querySelector('strong').textContent=cur.name
     current.querySelector('span').textContent=cur.topic+'　→'
     if(!reduced)current.animate([{opacity:.32,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:360,easing:'ease-out'})
   }
   paint(state,position,selected,lens,page)
   if(pointer){
     const [x,y]=pointer
     const move=`translate3d(${clamp(x,53,state.w-53)}px,${y-Math.max(0,state.top)+Math.max(0,state.h-state.bottom)}px,0)`
     if(lastHint!==move){hint.style.transform=move;lastHint=move}
   }
 }
 return {frame,overlayFrame(dt,w,h,reduced){
   if(managing&&lastState)frame({...lastState,dt,w,h,reduced})
 },reset(){offset=0;setList(false);primed=false},dispose:()=>close(true)}
}
