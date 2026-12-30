import {clamp, cycle, fade, lerp, mediaPath, ns, on} from '../core/ui.js'
import {money} from '../model/finance.js'

function pairings(plan) { return patternInput("cinema/pairing.pairings", arguments[0]) }

function dial([label,options],index) {
  const step = 360/options.length
  return `<div class="kp-dial" role="group" aria-label="${label}待填">
    <div class="kp-disc" role="slider" aria-label="${label}" tabindex="0"
      aria-valuemin="1" aria-valuemax="${options.length}" aria-valuenow="1" aria-valuetext="${options[0]}">
      <div class="kp-rim" aria-hidden="true">${options.map((name,i)=>`
        <span data-kp-mark="${i}" class="${i?'':'kp-chosen'}" style="--kp-angle:${step*i}deg">
          <span>${name}</span><i>${ns(i+1)}</i>
        </span>`).join('')}</div>
      <div class="kp-hub" aria-hidden="true"><span>${label}</span><b>${options[0]}</b></div>
    </div>
    <div class="kp-nudge">${[-1,1].map(d=>`<button type="button" data-kp-step="${d}"
      aria-label="${d<0?'待填':'待填'}${index?'待填':'待填'}">${d<0?'←':'→'}</button>`).join('')}</div>
  </div>`
}

export function markup(plan,def) {
  const {axes,budget,opening,rows}=pairings(plan)
  const first=rows[0][0]
  const links=`<a href="#wall">待填</a><a href="#allocation">待填</a>`
  return `<div class="kp-pair">
    <div class="kp-intro">
      <div class="kp-paint"></div>
      <h2>待填</h2>
      <div class="kp-type">${opening[0].map((word,i)=>`<div><span>${word}</span>${i?`<span>${opening[1][i]}</span>`:''}</div>`).join('')}</div>
      <button type="button" class="kp-begin">待填</button>
    </div>
    <div class="kp-board" inert>
      <div class="kp-ink"></div>
      <div class="kp-tools">
        <div class="kp-bar"><h3>待填</h3><a href="#allocation">待填<b>${budget}</b> ↗</a></div>
        <div class="kp-pairing">
          ${axes.map(dial).join('')}
          <button type="button" class="kp-spin" aria-label="待填">
            <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" d="M24 42a18 18 0 1 1 18-18"/><path fill="currentColor" d="M37 22h10l-5 9z"/></svg>
          </button>
          <button type="button" class="kp-view">待填</button>
        </div>
      </div>
      <div class="kp-summary">
        <button type="button" class="kp-slot" aria-label="待填"></button>
        <div class="kp-copy" aria-live="polite" aria-atomic="true"><strong>${first.line}</strong><p>${first.cut}</p></div>
        <a href="#wall">待填</a>
      </div>
      <div class="kp-field"></div>
      <div class="kp-edit" aria-hidden="true"><div></div><strong></strong><div></div></div>
      <div class="kp-photo" aria-hidden="true">
        <img draggable="false" decoding="async" loading="lazy" src="${mediaPath(first.file)}" alt="" style="object-position:${first.position}">
        <img draggable="false" decoding="async" alt="">
      </div>
      <div class="kp-ending" inert>
        <button type="button" class="kp-return">待填</button>
        <div><p></p><strong></strong></div>
        <div class="kp-links">${links}</div>
      </div>
    </div>
  </div>`
}

function score(p,side) {
  const cues=side
    ? [[.135,.26,-4],[.345,.405,1],[.49,.55,1],[.60,.68,-2]]
    : [[.125,.25,6],[.325,.395,1],[.47,.54,1],[.615,.675,1]]
  return cues.reduce((position,[start,end,travel])=>position-travel*(1-fade(start,end,p)),side?0:3)
}

function rotor(el,axis,signal,takeOver) {
  const [,names]=axis
  const n=names.length, step=2*Math.PI/n
  const disc=el.querySelector('.kp-disc'), rim=el.querySelector('.kp-rim')
  const hub=el.querySelector('.kp-hub b'), marks=[...rim.children]
  let value=0, target=0, speed=0, drag=null, current=0
  function cancelDrag(){
    if(!drag)return
    const id=drag.id
    drag=null
    disc.classList.remove('kp-held')
    if(disc.hasPointerCapture?.(id))disc.releasePointerCapture(id)
    target=Math.round(value)
    speed=0
  }
  on(signal,'abort',cancelDrag,undefined,{once:true})
  function select(next) {
    takeOver()
    target=next
    speed=0
  }
  function stepBy(delta) {
    if(!drag)select(Math.round(target)+delta)
  }
  for(const button of el.querySelectorAll('[data-kp-step]')){
    on(button,'click',()=>stepBy(+button.dataset.kpStep),signal)
  }
  on(disc,'keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||drag)return
    const keys={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,' ':1,Enter:1}
    if(event.key==='Home'||event.key==='End')select(Math.round(value)-current+(event.key==='Home'?0:n-1))
    else if(Object.hasOwn(keys,event.key))stepBy(keys[event.key])
    else return
    event.preventDefault()
  },signal)

  on(disc,'pointerdown',e=>{
    if(drag||e.button!==0)return
    const box=disc.getBoundingClientRect()
    const cx=box.left+box.width/2, cy=box.top+box.height/2
    const x=e.clientX-cx,y=e.clientY-cy
    drag={id:e.pointerId,cx,cy,x,y,start:value,time:e.timeStamp,
      angle:Math.atan2(y,x),arc:e.pointerType==='mouse'&&Math.hypot(x,y)>box.width*.24,
      stride:Math.max(42,box.width*.26),mark:e.target.closest('[data-kp-mark]'),moved:false}
    disc.setPointerCapture(e.pointerId)
  },signal)
  on(disc,'pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return
    const d=drag,x=e.clientX-d.cx,y=e.clientY-d.cy
    if(!d.moved){
      if(Math.hypot(x-d.x,y-d.y)<5)return
      if(e.pointerType==='touch'&&Math.abs(y-d.y)>Math.abs(x-d.x))return

      if(Math.abs(d.y)<d.stride*.8&&Math.abs(x-d.x)>Math.abs(y-d.y)*1.4)d.arc=false
      takeOver()
      d.moved=true
      disc.classList.add('kp-held')
      speed=0
    }
    const angle=Math.atan2(y,x),diff=angle-d.angle
    const next=d.arc
      ? value-(Math.hypot(x,y)<d.stride*.3?0:Math.atan2(Math.sin(diff),Math.cos(diff))/step)
      : d.start-(x-d.x)/d.stride
    const elapsed=Math.max(5,e.timeStamp-d.time)
    speed=lerp(speed,clamp((next-value)*1000/elapsed,-16,16),1-Math.exp(-elapsed/32))
    d.angle=angle
    d.time=e.timeStamp
    value=next
    target=next
  },signal)
  function release(e) {
    if(!drag||drag.id!==e.pointerId)return
    const d=drag
    drag=null
    disc.classList.remove('kp-held')
    if(d.moved){
      speed=e.type==='pointerup'?speed*Math.exp(-Math.max(0,e.timeStamp-d.time)/65):0
      target=Math.round(value+speed*.145)
    }else if(e.type==='pointerup'){
      if(d.mark){
        const delta=cycle(+d.mark.dataset.kpMark-current+Math.floor(n/2),n)-Math.floor(n/2)
        select(Math.round(value)+delta)
      }else stepBy(1)
    }
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(disc,type,release,signal)

  return {
    cancelDrag,
    freeze(){target=Math.round(value);speed=0},
    get goal(){return Math.round(target)},
    spin(delta){
      if(drag)return
      const goal=Math.round(target)+delta
      const start=Math.round(value),dir=Math.sign(delta)
      select(start+dir*(n+cycle(dir*(goal-start),n)))
    },
    update(auto,dt,reduced,tilt){
      if(auto!==null){
        value=target=reduced?Math.round(auto):auto
        speed=0
      }else if(!drag?.moved){

        const offset=value-target
        if(reduced||(Math.abs(offset)<.0002&&Math.abs(speed)<.002)){
          value=target
          speed=0
        }else{
          const fall=Math.exp(-12*dt),sin=Math.sin(9*dt),cos=Math.cos(9*dt)
          value=target+fall*(offset*cos+(speed+12*offset)*sin/9)
          speed=fall*(speed*cos-(12*speed+225*offset)*sin/9)
        }
      }
      const index=cycle(Math.round(value),n)
      if(index!==current){
        marks[current].classList.remove('kp-chosen')
        marks[index].classList.add('kp-chosen')
        hub.textContent=names[index]
        disc.setAttribute('aria-valuenow',index+1)
        disc.setAttribute('aria-valuetext',names[index])
        current=index
      }
      rim.style.transform=`rotate(${-360*value/n}deg)`
      hub.style.transform=`translate(${drag?0:tilt}%,0)`
      return index
    }
  }
}

export function mount(root,plan,api,def) {
  const scene=root.querySelector('.kp-pair')
  const find=selector=>scene.querySelector(selector)
  const {axes,rows}=pairings(plan)
  const lifecycle=new AbortController()
  const {signal}=lifecycle
  if(api.signal.aborted)lifecycle.abort()
  on(api.signal,'abort',()=>lifecycle.abort(),signal,{once:true})
  const intro=find('.kp-intro'),paint=find('.kp-paint'),board=find('.kp-board')
  const type=[...find('.kp-type').children],tools=find('.kp-tools'),ink=find('.kp-ink')
  const summary=find('.kp-summary'),slot=find('.kp-slot'),field=find('.kp-field')
  const copy=find('.kp-copy'),editor=find('.kp-edit'),ending=find('.kp-ending')
  const caption=find('.kp-ending strong'),route=find('.kp-ending p')
  const photo=find('.kp-photo'),images=[...photo.children],spin=find('.kp-spin svg')
  let manual=false,last=-1,front=0,box,disposed=false,phase='',motion=false
  let pending=null,clearLoad=null,spinTarget=0,angle=0
  const rotors=[...scene.querySelectorAll('.kp-dial')].map((el,i)=>
    rotor(el,axes[i],signal,takeOver))
  function takeOver(){
    if(manual)return
    manual=true
    rotors.forEach(r=>r.freeze())
  }
  function go(p){
    takeOver()
    api.go(p)
  }
  on(find('.kp-begin'),'click',()=>api.go(.285),signal)
  on(find('.kp-view'),'click',()=>go(.965),signal)
  on(slot,'click',()=>go(.965),signal)
  on(find('.kp-return'),'click',()=>go(.55),signal)
  on(find('.kp-spin'),'click',()=>{
    takeOver()

    const [a,b]=rotors.map(r=>r.goal)
    const cols=axes[1][1].length,count=rows.length
    const next=cycle(a*cols+cycle(b,cols)+7,rows.length*cols)
    rotors[0].spin(cycle(Math.floor(next/cols)-a,count)||count)
    rotors[1].spin(-(cycle(b-next,cols)||cols))
    spinTarget+=360
  },signal)
  for(const a of scene.querySelectorAll('a[href^="#"]')){
    on(a,'click',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented)return
      e.preventDefault()
      api.jump(a.hash.slice(1))
    },signal)
  }

  function swap(item) {
    clearLoad?.()
    const url=mediaPath(item.file)
    if(images[front].getAttribute('src')===url){
      images[front].loading='eager'
      return
    }
    const back=1-front,img=images[back]
    img.style.objectPosition=item.position
    img.loading='eager'
    const show=()=>{
      if(disposed||signal.aborted||pending!==item||!img.naturalWidth)return
      front=back
      photo.classList.toggle('kp-second',front===1)
      clearLoad()
    }
    pending=item
    clearLoad=()=>{
      img.removeEventListener('load',show)
      pending=null
      clearLoad=null
    }
    img.addEventListener('load',show,{once:true,signal})
    img.src=url
    if(img.complete)show()
  }
  function describe(a,b){
    const row=rows[a],id=a*row.length+b
    if(last===id)return
    const item=row[b]
    copy.firstElementChild.textContent=item.line
    copy.lastElementChild.textContent=item.cut
    route.textContent=axes[0][1][a]+' × '+axes[1][1][b]
    caption.textContent=item.line
    slot.setAttribute('aria-label','待填'+item.alt)
    editor.firstElementChild.textContent=row[cycle(b-1,row.length)].line
    editor.children[1].textContent=item.line
    editor.lastElementChild.textContent=row[cycle(b+1,row.length)].line
    if(last>=0&&motion){
      copy.getAnimations?.().forEach(a=>a.cancel())
      copy.animate?.([{transform:'translateY(.44em)',opacity:.35},{transform:'translateY(0)',opacity:1}],
        {duration:260,easing:'cubic-bezier(.19,1,.22,1)'})
    }
    swap(item)
    if(box.width<=760&&box.width<=box.height)resize()
    last=id
  }
  function resize(){
    const origin=board.getBoundingClientRect(),r=slot.getBoundingClientRect()
    box={x:r.left-origin.left,y:r.top-origin.top,w:r.width,h:r.height,
      width:origin.width,height:origin.height}
  }
  function access(next){
    if(phase===next)return
    if(phase==='choose')rotors.forEach(r=>r.cancelDrag())
    phase=next
    intro.inert=next!=='intro'
    board.inert=next==='intro'
    tools.inert=summary.inert=next!=='choose'
    ending.inert=next!=='full'
  }
  function frame(s){
    if(disposed||signal.aborted)return
    if(!s.view){
      rotors.forEach(r=>r.cancelDrag())
      return
    }
    const {p,reduced}=s,dt=clamp(s.dt??1/60,0,.08)
    motion=!reduced
    const x=motion?s.x||0:0,y=motion?s.y||0:0
    const beat=(a,b)=>motion?fade(a,b,p):Number(p>=(a+b)/2)
    const rise=beat(.115,.245),out=beat(.69,.795),full=beat(.82,.945)
    scene.classList.toggle('kp-quiet',!!reduced)
    access(rise<.72?'intro':out<.42?'choose':full<.68?'edit':'full')
    if(p<.1)manual=false
    if(rise<1){
      paint.style.transform=`translateY(${100*(1-beat(.025,.113))}%)`
      type.forEach((line,i)=>{
        const change=i?beat(.029+.012*i,.076+.012*i):0
        line.style.transform=`translate(${x*(i+1)*.34}%,${-rise*25}%)`
        for(const child of line.children)child.style.transform=`translateY(${-100*change}%)`
      })
    }
    board.style.transform=`translateY(${100*(1-rise)}%)`
    if(rise===0)return
    if(!box?.width||!box.w)resize()
    const a=rotors[0].update(manual?null:score(p,0),dt,reduced,x*2)
    const b=rotors[1].update(manual?null:score(p,1),dt,reduced,y*2)
    describe(a,b)
    angle=motion?lerp(angle,spinTarget,1-Math.exp(-dt*8)):spinTarget
    spin.style.transform=`rotate(${angle+(x-y)*7}deg)`
    ink.style.transform=`translateY(${100*(1-beat(.31,.41)-beat(.55,.65))}%)`
    field.style.transform=`translateY(${100*(1-beat(.684,.775))}%)`
    tools.style.transform=`translateY(${-out*21}%)`
    const {width:w,height:h}=box
    const portrait=w<=760&&h>=w
    const ew=portrait?w*.77:Math.min(w*.315,h*.69)
    const eh=portrait?Math.min(h*.31,ew*.68):ew*.665
    const tween=(start,edit,end)=>lerp(lerp(start,edit,out),end,full)
    const left=tween(box.x,portrait?w*.115:w*.07,0)
    const top=tween(box.y,portrait?h*.31-eh*.5:(h-eh)*.5,0)
    const width=tween(box.w,ew,w),height=tween(box.h,eh,h)
    photo.style.transform=`translate3d(${left}px,${top}px,0)`
    photo.style.width=width+'px'
    photo.style.height=height+'px'
    const parallax=motion?1:0
    photo.style.setProperty('--kp-camera',`translate(${x*1.25}%,${y*1.25}%) scale(${1+parallax*(.035+.045*(1-full))})`)
    photo.style.setProperty('--kp-shade',beat(.855,.945))
    editor.style.opacity=beat(.74,.793)*(1-beat(.818,.872))
    editor.style.transform=`translateY(${(1-out-full)*25}%)`
    ending.style.opacity=beat(.868,.948)
    caption.style.transform=`translateY(${(1-full)*62}%)`
  }
  return {frame,resize,dispose(){
    disposed=true
    lifecycle.abort()
    clearLoad?.()
    copy.getAnimations?.().forEach(a=>a.cancel())
  }}
}
