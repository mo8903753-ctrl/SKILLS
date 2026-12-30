import {mediaPath} from '../core/ui.js'
import { money, num } from '../model/finance.js'

const events=p=>p.weeks
const clamp = (n, max = 1) => Math.min(max, Math.max(0, n))
const serial = i => 'W'+String(i+1).padStart(2,'0')

function graduations(row) {
  return '<div>'+row.days.map((_,i)=>`<i style="--kc-day:${i/row.days.length}"></i>`).join('')+'</div>'
}

function leaf(row,i) {
  const dates = row.days.map(({day,weekday,spend,ratio})=>`<span style="--kc-amount:${ratio}" role="img" aria-label="第 ${day} 天${spend?'，广告预算 '+money(spend):''}">
    <small>D</small><i aria-hidden="true"></i><b>${day}</b></span>`).join('')
  return `<button type="button" data-week="${i}" class="kc-card" tabindex="-1">
    <span class="kc-folio">${row.phase}<b>${serial(i)}</b></span>
    <span class="kc-period">${row.range}</span>
    <span class="kc-days">${dates}</span>
    <b class="kc-task">${row.title}</b><small>${row.action}</small>
    <span class="kc-result">本周交付　${row.output}</span>
    <span class="kc-sum">${row.budget}<b aria-hidden="true">↗</b></span>
  </button>`
}

export function markup(plan) {
  const rows = events(plan)
  return `<div class="kclock" role="region" aria-label="项目执行计划">
    <div class="kc-context"><span>${plan.market} <b>执行周历</b></span><a href="#gantt" style="pointer-events:auto">甘特图 ↘</a></div>
    <div class="kc-switch" role="group" aria-label="执行计划视图">
      <button type="button" aria-pressed="false">周历</button><button type="button" aria-pressed="true">时间轴</button>
    </div>
    <div class="kc-sky">
      <div class="kc-ring" aria-hidden="true"></div>
      <div class="kc-ticks" aria-hidden="true">${rows.map(graduations).join('')}</div>
      <div class="kc-dates">${rows.map((r,i)=>`<button type="button" data-week="${i}" tabindex="-1" aria-label="${r.phase}，${r.title}"><b>${serial(i)}</b></button>`).join('')}</div>
      <i class="kc-index" aria-hidden="true"></i>
    </div>
    <div class="kc-tabs" aria-label="关键日期">
      ${plan.pins.map((n,i)=>`<button type="button" data-pin="${n}"><time>${rows[n].stamp}</time><span>${plan.phases[i].name}</span></button>`).join('')}
    </div>
    <div class="kc-main">
      <div class="kc-stack" aria-hidden="true"><i></i><i></i><i></i></div>
      <button type="button" class="kc-open" aria-haspopup="dialog">
        <span class="kc-range"></span>
        <span class="kc-title"></span>
        <span class="kc-line"></span>
        <span class="kc-ledger">
          <span class="kc-output"><small>本周交付</small><b></b></span>
          <span class="kc-budget"></span>
          <span class="kc-more">本周安排 ↗</span>
        </span>
      </button>
      <div aria-hidden="true" class="kc-spine">${'<span><i></i><i></i><i></i></span>'.repeat(2)}</div>
    </div>
    <div class="kc-list" inert><div class="kc-roll">${rows.map(leaf).join('')}</div></div>
    <div class="kc-bar">
      <button type="button" aria-label="上一周">←<span> 上一周</span></button>
      <div class="kc-rail" role="slider" aria-label="浏览执行周" tabindex="0" aria-valuemin="1" aria-valuemax="${rows.length}" aria-valuenow="1">
        <span class="kc-hint" aria-hidden="true">${rows.map(()=>'<i></i>').join('')}</span><div class="kc-knob"></div>
      </div>
      <button type="button" aria-label="下一周"><span>下一周 </span>→</button>
    </div>
    <div class="kc-story" role="dialog" aria-modal="true" aria-label="本周执行计划" inert>
      <button type="button" class="kc-back"><span>←</span><span>返回</span></button>
      <div class="kc-left"><strong></strong><h3></h3><p></p></div>
      <div class="kc-scroll" tabindex="0" aria-label="查看本周任务与交付内容">
        <div class="kc-page"><figure><img alt="" decoding="async"><figcaption><span>本周交付</span><b></b></figcaption></figure><div class="kc-text"><p></p><p></p></div><p class="kc-stats"></p></div>
      </div>
      <button class="kc-read" type="button">查看任务 ↓</button>
    </div>
  </div>`
}

export function mount(root,plan,api) {
  const stage = root.querySelector('.kclock')
  const find = s => stage.querySelector('.kc-'+s)
  const rows = events(plan), n = rows.length, last = n-1
  const sky = find('sky'), dots = [...find('dates').children], ticks = [...find('ticks').children]
  const stack = find('stack'), spine = find('spine'), main = find('main')
  const title = find('title'), range = find('range'), line = find('line'), output = find('output b'), budget = find('budget')
  const tabs = [...find('switch').children], list = find('list'), roll = find('roll')
  const cards = [...roll.children], open = find('open'), bar = find('bar'), rail = find('rail'), knob = find('knob')
  const story = find('story'), back = find('back'), scroll = find('scroll'), read = find('read')
  const controller = new AbortController()
  const on = (el,name,fn) => el.addEventListener(name,fn,{signal:controller.signal})
  let index = -1, position = 0, progress = 0, mode = false, modal = false, reduced = false
  let width, height, radius, angle, step, travel, inset, track, drag, pending, returnFocus
  let offset = 0, lastOffset = -1, blockClick = 0, lastPosition, lastKnob, lastLift, lastLight
  function resize() {
    width = stage.clientWidth || root.clientWidth
    height = stage.clientHeight || root.clientHeight
    // Solve the radius from a fixed edge drop, including panoramic screens.
    const rise = Math.min(width*.125,height*.087)
    radius = width*width/(8*Math.max(1,rise))+rise/2 || 1
    const pitch = width*(width<=600 ? .305 : .207)
    angle = Math.asin(Math.min(.95,pitch/radius))
    sky.style.setProperty('--kc-angle',angle+'rad')
    if(mode && !modal) {
      step = cards[1].getBoundingClientRect().left-cards[0].getBoundingClientRect().left || cards[0].offsetWidth+8
      inset = roll.offsetLeft
      travel = Math.max(0,n*step-8-list.clientWidth+2*inset)
    }
    track = Math.max(0,rail.clientWidth-knob.offsetWidth)
    sky.style.setProperty('--kc-r',radius+'px')
    lastPosition = lastKnob = undefined
    lastOffset = -1
    if(modal) syncReading()
    else if(index>=0) {
      position = index
      if(mode) {
        offset = lastOffset = shift(index)
        roll.style.transform = 'translate3d('+(-offset)+'px,0,0)'
        lastPosition = position
      } else turn(position)
      placeKnob(index)
    }
  }
  const gates=find('tabs'), pins=Array.from(gates.children)
  for(const pin of pins)on(pin,'click',()=>go(Number(pin.dataset.pin)))
  let flip
  function select(i) {
    if(index===i) return
    const prev=index
    index = i
    const row = rows[i]
    for(const pin of pins)pin.setAttribute('aria-current',String(i===Number(pin.dataset.pin)))
    if(prev>=0&&!mode&&!reduced&&!drag&&Math.abs(i-prev)===1){
      flip?.cancel()
      flip=stack.lastElementChild.animate([
        {transform:'perspective(1200px) rotateX(0deg)'},
        {transform:'perspective(1200px) translateY(5%) rotateX('+ (i>prev?-21:21)+'deg)',offset:.36},
        {transform:'perspective(1200px) rotateX(0deg)'}
      ],{duration:490,easing:'cubic-bezier(.25,.65,.22,1)'})
    }
    range.textContent = row.range
    title.textContent = row.title
    line.textContent = row.action
    output.textContent = row.output
    output.parentElement.hidden=row.title===row.output
    budget.textContent = row.budget
    budget.hidden = !row.budget
    open.setAttribute('aria-label',row.phase+'，'+row.range+'，'+row.title+'，'+row.action+'，本周交付，'+row.output+'，'+row.budget+'，查看本周安排')
    knob.textContent = row.phase
    if(!drag?.moved) placeKnob(i)
    rail.setAttribute('aria-valuenow',i+1)
    rail.setAttribute('aria-valuetext',row.phase+' '+row.range+' '+row.title)
    cards.forEach((c,j)=>{
      c.tabIndex=j===i?0:-1
      c.setAttribute('aria-current',String(j===i))
      dots[j].classList.toggle('kc-now',j===i)
      dots[j].setAttribute('aria-current',String(j===i))
    })
    bar.firstElementChild.disabled = i===0
    bar.lastElementChild.disabled = i===last
  }
  function go(i) {
    const next = clamp(Math.round(i),last)
    pending = {next,remaining:Math.abs(progress-next)}
    select(next)
    api.go(next/last)
  }
  function switchView(show) {
    mode = show
    stage.classList.toggle('kc-calendar',mode)
    api.remember?.('clock-view',mode)
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(mode===(i===0))))
    list.inert = !mode
    sky.inert = main.inert = open.inert = mode
    resize()
  }
  function showDetail(i,button) {
    if(modal) return
    returnFocus = button
    modal = true
    const row = rows[i]
    find('left strong').textContent = row.stamp
    find('left h3').textContent = row.title
    find('left p').textContent = row.phase
    find('page figcaption b').textContent = row.output
    const image = find('page img')
    image.removeAttribute('src')
    image.src = mediaPath(row.image)
    find('text p').textContent = row.timing+'　'+row.summary
    find('text p:last-child').textContent = row.detail
    find('stats').textContent = row.stats
    story.inert = false
    stage.classList.add('kc-detail')
    scroll.scrollTop = 0
    syncReading()
    api.lock(true)
    back.focus({preventScroll:true})
    for(const element of [sky,open,list,bar,find('switch')]) element.inert = true
  }
  function closeDetail() {
    if(!modal) return
    modal = false
    stage.classList.remove('kc-detail')
    story.inert = true
    bar.inert = find('switch').inert = false
    switchView(mode)
    api.lock(false)
    returnFocus?.focus({preventScroll:true})
  }
  on(back,'click',closeDetail)
  on(read,'click',()=>{
    scroll.focus({preventScroll:true})
    scroll.scrollTo({top:scroll.scrollHeight,behavior:reduced?'instant':'smooth'})
  })
  function syncReading() {
    const reading = scroll.scrollTop>30
    story.classList.toggle('kc-reading',reading)
    read.hidden = reading || scroll.scrollHeight<=scroll.clientHeight+1
  }
  on(scroll,'scroll',syncReading)
  on(story,'keydown',e=>{
    if(!modal) return
    if(e.key==='Escape') {e.preventDefault();closeDetail();return}
    if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key) && document.activeElement!==scroll){
      scroll.focus({preventScroll:true})
      e.preventDefault()
      const page = scroll.clientHeight*.8
      const delta = {ArrowDown:60,ArrowUp:-60,PageDown:page,PageUp:-page,Home:-scroll.scrollHeight,End:scroll.scrollHeight}
      scroll.scrollTop += delta[e.key]
    }
    if(e.key==='Tab'){
      const first = back, final = read.hidden ? scroll : read
      if(e.shiftKey && document.activeElement===first || !e.shiftKey && document.activeElement===final){
        e.preventDefault()
        ;(e.shiftKey?final:first).focus({preventScroll:true})
      }
    }
  })
  tabs.forEach((tab,i)=>on(tab,'click',()=>switchView(i===0)))
  on(open,'click',e=>{if(!e.detail || performance.now()>blockClick) showDetail(index,open)})
  on(bar.firstElementChild,'click',()=>go(index-1))
  on(bar.lastElementChild,'click',()=>go(index+1))
  dots.forEach((dot,i)=>on(dot,'click',e=>{if(!e.detail || performance.now()>blockClick) i===index?showDetail(i,open):go(i)}))
  cards.forEach((card,i)=>on(card,'click',e=>{
    if(!e.detail || performance.now()>blockClick) showDetail(i,card)
  }))
  function keys(e) {
    if(e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
    const target = {ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:last}[e.key]
    if(typeof target!=='number') return
    e.preventDefault()
    go(target)
    if(e.currentTarget===list) cards[index].focus({preventScroll:true})
  }
  on(open,'keydown',keys)
  on(rail,'keydown',keys)
  on(list,'keydown',keys)

  // A shared Schmitt threshold keeps text, rail, and release on the same week.
  const weekAt = value => Math.abs(value-index)<.59 ? index : clamp(Math.round(value),last)
  const shift = i => clamp(i*step-(width-step)/2+inset,travel)
  function pointer(el) {
    const isList = el===list, isArc = el!==rail && !isList
    on(el,'pointerdown',e=>{
      if(e.button!==0 || !e.isPrimary || modal) return
      const left = rail.getBoundingClientRect().left
      const grab = knob.contains(e.target)?e.clientX-knob.getBoundingClientRect().left:knob.offsetWidth/2
      drag = {el,id:e.pointerId,start:e.clientX,base:isArc?position:offset,left:left+grab,startWeek:index,i:index,moved:false}
      if(el===rail) {
        el.setPointerCapture(e.pointerId)
        if(!knob.contains(e.target)) move(e)
      }
    })
    function move(e) {
      if(drag?.el!==el || drag.id!==e.pointerId) return
      const dx = e.clientX-drag.start
      if(e.type!=='pointerdown' && !drag.moved && Math.abs(dx)<5) return
      pending = null
      drag.moved = true
      if(isArc) {
        el.setPointerCapture(e.pointerId)
        drag.i = clamp(drag.base-dx/(radius*angle),last)
      } else if(isList) {
        el.setPointerCapture(e.pointerId)
        offset = clamp(drag.base-dx,travel)
        // Several edge leaves can be visible at once. Measure the drag from
        // the selected leaf, not the visual centre of a clamped strip.
        drag.i = clamp(drag.startWeek-dx/step,last)
      } else {
        drag.i = clamp((e.clientX-drag.left)/Math.max(1,track))*last
      }
      select(weekAt(drag.i))
    }
    function finish(e) {
      if(e.type==='lostpointercapture' && e.target!==el) return
      if(drag?.el!==el || drag.id!==e.pointerId) return
      const old = drag
      drag = null
      if(old.moved && e.type!=='pointercancel') {
        if(el!==rail) blockClick=performance.now()+250
        go(index)
      }
    }
    on(el,'pointermove',move)
    on(el,'pointerup',finish)
    on(el,'pointercancel',finish)
    on(el,'lostpointercapture',finish)
  }
  pointer(rail)
  pointer(list)
  pointer(sky)
  pointer(open)
  function placeKnob(value) {
    const knobX = Math.round(clamp(value/last)*track)
    if(knobX===lastKnob) return
    knob.style.transform = 'translate3d('+knobX+'px,0,0)'
    lastKnob = knobX
  }
  function turn(value) {
    if(value===lastPosition) return
    lastPosition = value
    dots.forEach((dot,i)=>{
      // Recycle sectors only beyond both edges, never under the pointer.
      let distance = i-value
      if(distance>n/2) distance-=n
      if(distance< -n/2) distance+=n
      const hidden = Math.abs(distance)>3.75
      if(dot.hidden!==hidden) dot.hidden = ticks[i].hidden = hidden
      if(hidden) return
      const rotation = 'rotate('+(distance*angle)+'rad)'
      dot.style.transform = ticks[i].style.transform = rotation
    })
  }
  function frame({p,x=0,y=0,dt=.016,view=1,reduced:quiet=false,navigating}) {
    if(view<=0) {
      if(modal) closeDetail()
      pending = drag = null
      lastPosition = undefined
      return
    }
    if(modal) return
    reduced = quiet
    progress = clamp(p)*last
    // Keep an explicit selection through api.go, including long traversals.
    // Release on arrival or an actual interruption, never on an idle timer.
    if(pending) {
      const remaining = Math.abs(progress-pending.next)
      const reversed = !navigating && remaining>pending.remaining+.12
      // The master reports false after manual interruption. A stationary
      // pointer-down must not roll back a selected week.
      if(navigating===false) pending.pausedAt ??= progress
      else pending.pausedAt = undefined
      const resumed = pending.pausedAt!=null && Math.abs(progress-pending.pausedAt)>.12
      if(remaining<.045 || reversed || resumed) pending = null
      else pending.remaining = navigating ? remaining : Math.min(pending.remaining,remaining)
    }
    const moving = drag?.moved
    const value = moving ? drag.i : pending?.next ?? progress
    select(weekAt(value))
    const target = moving ? value : index
    const ease = quiet || moving || lastPosition===undefined || Math.abs(position-target)>1.5
      ? 1 : 1-Math.exp(-Math.min(.09,dt)*17)
    const drift = quiet || moving || pending ? 0 : .42*(progress-index)
    position += (target+drift-position)*ease
    if(Math.abs(position-target-drift)<.0002) position = target+drift
    if(mode) lastPosition = position
    else {
      turn(position)
      // Only the free paper edges and metal reflections respond to the hand.
      const lift = quiet ? 0 : Math.sin(2*Math.PI*position)
      const bend = (lift*5+x*(quiet?0:.85)).toFixed(2)
      if(lastLift!==bend) {
        stack.style.setProperty('--kc-bend',bend+'deg')
        lastLift = bend
      }
      const light = (quiet?50:50+x*15+y*6+lift*6).toFixed(1)
      if(light!==lastLight) {
        spine.style.setProperty('--kc-glint',light+'%')
        lastLight = light
      }
    }
    placeKnob(moving ? value : index)
    if(mode && drag?.el!==list) {
      const dest = shift(index)
      offset += (dest-offset)*(pending || quiet || Math.abs(dest-offset)>1.5*step ? 1 : ease)
      if(Math.abs(dest-offset)<.1) offset=dest
    }
    if(mode && lastOffset!==offset){
      roll.style.transform = 'translate3d('+(-offset)+'px,0,0)'
      lastOffset = offset
    }
  }
  resize()
  select(0)
  turn(0)
  if(api.value?.('clock-view',false)) switchView(true)
  function dispose() {
    controller.abort()
    if(modal) closeDetail()
  }
  api.signal?.addEventListener('abort',dispose,{once:true,signal:controller.signal})
  return {frame,resize,dispose}
}
