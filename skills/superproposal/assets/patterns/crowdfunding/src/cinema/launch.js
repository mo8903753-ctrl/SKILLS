import { clamp, fade, lerp, ns, on, photo } from '../core/ui.js'
import { money, num } from '../model/finance.js'

export const launchStops = Object.freeze([.075, .245, .415, .585, .755, .925])

function launchData(plan) { return patternInput("cinema/launch.launchData", arguments[0]) }

function remaining(start, now = Date.now()) {
  const seconds = Math.max(0, Math.ceil((start-now)/1000))
  return [seconds ? '待填' : '待填', Math.floor(seconds/86400)+'待填',
    ns(Math.floor(seconds/3600)%24)+':'+ns(Math.floor(seconds/60)%60), ':'+ns(seconds%60)]
}

export function markup(plan, def) {
  const d = launchData(plan)
  const [caption,days,hm,sec] = remaining(d.start)
  const hide = i => i ? ' hidden' : ''
  return `<div class="kln-scene">
    <div class="kln-head">
      <h2><span>${d.brand} · ${d.platform}</span>待填</h2>
      <time datetime="${d.dateTime}"><span>待填</span> ${d.stamp}</time>
      <div class="kln-clock">
        <div role="timer" aria-live="off"><span>${caption}</span><b>${days}</b><b>${hm}</b><span>${sec}</span></div>
        <button type="button" aria-label="待填" title="待填" aria-pressed="false"></button>
      </div>
    </div>
    <div class="kln-rail">
      <div class="kln-index" role="group" aria-label="待填">
        ${d.featureSlot.map((m,i)=>`<button type="button" aria-pressed="${i===0}" aria-label="${m.label} ${m.title}">
          <b>${m.label}</b><span>${m.short}</span></button>`).join('')}
      </div>
      <button type="button" class="kln-follow" aria-pressed="true" aria-disabled="true" aria-label="待填">待填</button>
    </div>
    <div class="kln-stage" tabindex="0" role="group" aria-label="待填">
      <div class="kln-aperture">
        ${d.featureSlot.map((m,i)=>`<div class="kln-shot" style="--kln-light:${m.light};--kln-warmth:${m.warmth}"${hide(i)}>
          ${photo(m.file,m.alt,'kln-photo',`style="--kln-focus:${m.focus};--kln-close:${m.close||m.focus}" draggable="false"`)}
        </div>`).join('')}
        <div class="kln-shade"></div>
      </div>
      <div class="kln-scale" aria-hidden="true">
        ${d.featureSlot.map((m,i)=>`<div class="kln-mark" style="top:${m.line}%;--kln-across:${m.across}%"${hide(i)}><span>${m.sign}</span>${m.digits}<span>${m.unit}</span></div>`).join('')}
      </div>
    </div>
    <div class="kln-story" aria-live="polite" aria-atomic="true">
      ${d.featureSlot.map((m,i)=>`<article${hide(i)}>
        <time datetime="${m.iso}">${m.stamp}</time>
        <h3>${m.title}</h3><p>${m.copy}</p>
      </article>`).join('')}
    </div>
    <dl class="kln-totals">
      ${d.figures.map(([label,value,extra])=>`<div><dt>${label}</dt><dd>${value}${extra?`<span>${extra}</span>`:''}</dd></div>`).join('')}
    </dl>
  </div>`
}

function station(p, current) {

  const nearest = launchStops.reduce((a,b,i)=>Math.abs(p-b)<Math.abs(p-launchStops[a])?i:a,0)
  if (current == null || Math.abs(nearest-current)!==1) return nearest
  return Math.abs(p-(launchStops[nearest]+launchStops[current])/2)<.006 ? current : nearest
}

export function mount(root, plan, api, def) {
  const scene = root.querySelector('.kln-scene')
  const get = key => scene.querySelector('.kln-'+key)
  const index = get('index'), stage = get('stage'), gate = get('aperture')
  const tabs = [...index.children], stories = [...get('story').children]
  const marks = [...get('scale').children], shots = [...gate.querySelectorAll('.kln-shot')]
  const shade = get('shade'), follow = get('follow')
  const clock = get('clock'), pause = clock.lastElementChild, timer = clock.firstElementChild
  const {start,featureSlot} = launchData(plan)
  const ctrl = new AbortController()
  const listen = (el,type,fn) => on(el,type,fn,ctrl.signal)
  let active = 0, visible = false, reduced = false, paused = false, lastSecond
  let progress = 0, manual = false, drag = null, wipe = null, lastPose = null
  let ownTravel = false, jumpId, width = 0, lastX = 0, lastY = 0, edges = [0,2.1,0]

  function tick() {
    const now = Date.now(), second = Math.floor(now/1000)
    if (paused || second===lastSecond || lastSecond*1000>=start) return
    lastSecond = second
    remaining(start,now).forEach((value,i)=>{
      if (timer.children[i].textContent!==value) timer.children[i].textContent = value
    })
  }
  listen(pause,'click',()=>{
    paused = !paused
    pause.setAttribute('aria-pressed',String(paused))
    pause.title = paused ? '待填' : '待填'
    pause.setAttribute('aria-label',pause.title)
    if (!paused) tick()
  })

  function finishWipe() {
    if (!wipe) return
    shots[wipe.from].hidden = true
    shots[wipe.from].style.transform = ''
    shots[active].style.clipPath = ''
    shots[active].style.zIndex = ''
    wipe = null
  }
  function select(next, animate) {
    if (active===next) return
    finishWipe()
    const from = active
    active = next

    for (const i of [from,next]) {
      tabs[i].setAttribute('aria-pressed',String(i===next))
      stories[i].hidden = marks[i].hidden = i!==next
    }
    shots[next].hidden = false
    if (animate && !reduced) {

      wipe = {from, direction:featureSlot[next].line<50 ? -1 : 1, elapsed:0, edges}
      shots[next].style.zIndex = '1'
    } else shots[from].hidden = true
    lastPose = null
  }

  function pose(dt,x,y) {
    if (wipe && reduced) { finishWipe(); lastPose = null }
    const phase = reduced || manual ? 0 : clamp((progress-launchStops[active])/.085,-1,1)
    const depth = fade(-1,1,phase)
    const pull = reduced ? 0 : drag?.pull || 0
    const px = reduced ? 0 : clamp(x,-1,1)
    const py = reduced ? 0 : clamp(y,-1,1)
    if (!wipe && lastPose && phase===lastPose.phase && pull===lastPose.pull &&
        Math.abs(px-lastPose.px)<.0005 && Math.abs(py-lastPose.py)<.0005) return
    lastPose = {phase,px,py,pull}

    let entry = 0
    if (wipe) {
      wipe.elapsed += dt
      const u = fade(0,.38,wipe.elapsed)
      entry = wipe.direction*(1-u)
      shots[wipe.from].style.transform = `translate3d(0,${-wipe.direction*u*21}%,0)`
      const crop = ((1-u)*49).toFixed(3)+'%'
      shots[active].style.clipPath = wipe.direction>0 ? 'inset('+crop+' 0 0)' : 'inset(0 0 '+crop+')'
      if (u===1) finishWipe()
    }

    const rim = Math.abs(phase)
    const side = (featureSlot[active].hour===0 ? 0 : 2.1) + rim*rim*3.5
    const target = [Math.max(0,-phase)*6,side,Math.max(0,phase)*6]
    edges = wipe ? target.map((edge,i)=>lerp(edge,wipe.edges[i],Math.abs(entry))) : target
    gate.style.clipPath = `inset(${edges[0]}% ${edges[1]}% ${edges[2]}%)`
    const dx = -px*.93 + pull*3.6
    const dy = -py*.7 - phase*1.65 + entry*2.1
    const zoom = 1.056 + .06*depth + Math.abs(entry)*.074 + Math.abs(pull)*.082
    const shot = shots[active]
    shot.firstElementChild.style.transform = `translate3d(${dx}%,${dy}%,0) scale(${zoom})`

    shot.style.setProperty('--kln-drift',`translate3d(${px*1.4-pull*2}%,${py*.84+phase*2.5}%,0)`)
    shade.style.top = featureSlot[active].line+'%'
  }

  function pin(value) {
    if (manual===value) return
    manual = value
    if (!manual) ownTravel = false
    follow.setAttribute('aria-pressed',String(!manual))
    follow.setAttribute('aria-disabled',String(!manual))
    follow.setAttribute('aria-label',manual ? '待填' : '待填')
    lastPose = null
  }
  function choose(i) {
    const next = clamp(i,0,tabs.length-1)
    pin(true)
    select(next,true)
    pose(0,lastX,lastY)
    ownTravel = true
    api.go(launchStops[next])
  }
  function reset() {
    release()
    finishWipe()
    pin(false)
    lastPose = null
    visible = false
  }
  listen(follow,'click',()=>{
    if (!manual) return
    release()
    pin(false)
    select(station(progress,null),true)
    pose(0,lastX,lastY)
  })

  const section = root.closest?.('section')
  const doc = root.ownerDocument
  listen(section,'focus',reset)
  listen(doc,'click',e=>{
    if (!manual || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const anchor = e.target.closest?.('a[href^="#"]')
    if (anchor && anchor.hash==='#'+(def?.id || section?.id)) reset()
  })
  for (const event of ['pagehide','popstate','hashchange']) listen(doc?.defaultView,event,reset)
  tabs.forEach((tab,i)=>listen(tab,'click',()=>choose(i)))
  function key(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
    const step = {ArrowRight:1, ArrowDown:1, ArrowLeft:-1, ArrowUp:-1}[e.key]
    if (!step) return
    e.preventDefault()
    e.stopPropagation()
    if (e.repeat) return
    const next = clamp(active+step,0,tabs.length-1)
    if (e.currentTarget===index) tabs[next].focus({preventScroll:true})
    choose(next)
  }
  listen(index,'keydown',key)
  listen(stage,'keydown',key)

  function release() {
    const id = drag?.id
    drag = null
    if (id!=null && stage.hasPointerCapture(id)) stage.releasePointerCapture(id)
  }
  listen(stage,'pointerdown',e=>{
    if (drag || !e.isPrimary || e.button!==0) return
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,from:active,pull:0}
    stage.setPointerCapture(e.pointerId)
  })
  function track(e) {
    if (!drag || e.pointerId!==drag.id) return
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y
    if (!drag.pull && Math.abs(dy)>8 && Math.abs(dy)>Math.abs(dx)) return release()
    if (Math.abs(dx)>8 || drag.pull) drag.pull = clamp(dx/Math.max(1,width*.22),-1,1)
  }
  listen(stage,'pointermove',track)
  listen(stage,'pointerup',e=>{
    track(e)
    if (!drag || drag.id!==e.pointerId) return
    const {x,from,pull} = drag
    release()
    if (pull && Math.abs(e.clientX-x)>=clamp(width*.09,24,60)) choose(from-Math.sign(pull))
  })
  for (const type of ['pointercancel','lostpointercapture']) {
    listen(stage,type,e=>{ if (drag?.id===e.pointerId) release() })
  }

  function resize() {
    release()
    width = stage.clientWidth
    lastPose = null
  }
  function frame({p,view=1,x=0,y=0,dt=1/60,reduced:quiet=false,navigating=false,jumpId:jump}) {
    if (ctrl.signal.aborted) return
    if (view<=0) {
      if (visible || manual || drag) reset()
      return
    }
    progress = clamp(p)
    reduced = quiet
    tick()

    if (!navigating) ownTravel = false
    if (manual && ((navigating && !ownTravel) || (jump!==undefined && jump!==jumpId))) reset()
    if (jump!==undefined) jumpId = jump
    if (!manual && !drag?.pull) select(station(progress,visible?active:null),visible)
    visible = true
    lastX = x
    lastY = y
    pose(dt,x,y)
  }
  function dispose() {
    release()
    finishWipe()
    ctrl.abort()
  }
  if (api.signal?.aborted) dispose()
  else if (api.signal) listen(api.signal,'abort',dispose)
  resize()
  tick()
  return {frame,resize,dispose,reset}
}
