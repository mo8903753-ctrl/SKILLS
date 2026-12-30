import {creators} from '../model/creators.js'
import {asset, clamp, fade, lerp, on} from '../core/ui.js'
import {creatorSource, escapeText as esc} from './review-records.js'

const stops = [.076,.238,.410,.582,.754,.926]
const cover = c => asset(c.image,'待填'+esc(c.name),'','loading="lazy" draggable="false"')
const credit = c => `<span class="kbc-by">${asset(c.avatar,'','','loading="lazy"')}<b lang="en">${esc(c.name)}</b></span>`
const facts = c => `<dl class="kbc-facts">
  <div><dt>待填</dt><dd>${esc(c.views)}</dd></div>
  <div><dt>待填</dt><dd>${esc(c.subscribers)}</dd></div>
  <div><dt>待填</dt><dd>${esc(c.likes)}</dd></div>
</dl>`
const original = c => `<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">待填</a>`
function details(c,withAngle=false) {
  return `<div class="kbc-detail">
    ${credit(c)}
    <h3 lang="en">${esc(c.title)}</h3>
    <div class="kbc-view-count" aria-hidden="true"><strong>${esc(c.views)}</strong>待填</div>
    ${facts(c)}
    ${withAngle?`<p>待填${esc(c.angle)}</p>`:''}
    <div class="kbc-links"><time datetime="${esc(c.published)}">${esc(c.published)}</time>${original(c)}</div>
  </div>`
}

export function markup() {
  return `<div class="kbc">
    <header class="kbc-top"><div><h2>待填</h2>
      <p>待填</p></div>
      <button class="kbc-follow" type="button" hidden>待填</button>
    </header>
    <div class="kbc-deck" role="group" aria-label="待填">
      ${creators.map((c,i)=>`<section class="kbc-leaf" data-open="${i===0}">
        <button class="kbc-spine" type="button" title="${esc(c.name)}" aria-label="${esc(c.name)}待填${esc(c.views)}"
          aria-controls="kbc-work-${i}" aria-expanded="${i===0}">
          <span aria-hidden="true">+</span><b>${esc(c.views)}</b>${asset(c.avatar,'','','loading="lazy"')}
        </button>
        <div class="kbc-ambient" aria-hidden="true">${cover(c)}</div>
        <div id="kbc-work-${i}" class="kbc-work"${i?' inert':''}>
          <button class="kbc-picture" type="button" aria-haspopup="dialog" aria-label="待填${esc(c.name)} 待填">
            ${cover(c)}<span>待填</span>
          </button>
          ${details(c)}
        </div>
      </section>`).join('')}
    </div>
    <footer class="kbc-bottom"><p>${creatorSource}</p><a href="#platform">待填</a></footer>
    <dialog class="kbc-view" aria-label="待填" data-native>
      <div class="kbc-tools"><b>待填</b><button type="button" class="kbc-close" autofocus>待填</button></div>
      ${creators.map(c=>`<article class="kbc-original" hidden>${cover(c)}${details(c,true)}</article>`).join('')}
      <p>${creatorSource}</p>
    </dialog>
  </div>`
}

export function mount(root,plan,api) {
  const scene = root.querySelector('.kbc')
  const leaves = [...scene.querySelectorAll('.kbc-leaf')]
  const spines = leaves.map(el=>el.querySelector('.kbc-spine'))
  const contents = leaves.map(el=>el.querySelector('.kbc-work'))
  const covers = leaves.map(el=>el.querySelector('.kbc-picture'))
  const follow = scene.querySelector('.kbc-follow')
  const dialog = scene.querySelector('.kbc-view')
  const originals = [...dialog.querySelectorAll('.kbc-original')]
  const {signal} = api
  let weights = stops.map((_,i)=>+(i===0))
  let pinned = null, selected = 0, visible = false, locked = false
  let progress = -1, idle = 0

  function choose(index) {
    pinned = clamp(index,0,leaves.length-1)
    follow.hidden = false
  }
  function reset() {
    pinned = null
    follow.hidden = true
    visible = false
  }
  function show(index) {
    if (index===selected) return
    const restore = contents[selected].contains(document.activeElement)
    leaves[selected].dataset.open = 'false'
    spines[selected].setAttribute('aria-expanded','false')
    contents[selected].inert = true
    leaves[index].dataset.open = 'true'
    spines[index].setAttribute('aria-expanded','true')
    contents[index].inert = false
    selected = index
    if (restore) spines[index].focus({preventScroll:true})
  }
  function unlock() {
    if (!locked) return
    locked = false
    api.lock(false)
  }
  function close() {
    if (dialog.open) dialog.close()
    unlock()
  }
  on(follow,'click',()=>{
    spines[selected].focus({preventScroll:true})
    reset()
  },signal)
  on(scene.querySelector('.kbc-close'),'click',close,signal)
  on(dialog,'cancel',e=>{e.preventDefault();close()},signal)
  on(dialog,'close',()=>{if(!dialog.open)unlock()},signal)
  spines.forEach((button,i)=>{
    on(button,'click',()=>choose(i),signal)
    on(button,'keydown',e=>{
      const key = {ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-1,ArrowDown:i+1,Home:0,End:leaves.length-1}[e.key]
      if (key===undefined) return
      e.preventDefault()
      choose(key)
      spines[pinned].focus({preventScroll:true})
    },signal)
    on(covers[i],'click',()=>{
      originals.forEach((el,j)=>{el.hidden=i!==j})
      dialog.showModal()
      dialog.scrollTop = 0
      locked = true
      api.lock(true)
    },signal)
  })
  function frame(s) {
    if (!s.view) {visible=false;return}
    if (dialog.open) return

    const phase = stops.slice(1).reduce((v,stop,i)=>{
      const mid = (stop+stops[i])/2
      return v+fade(mid-.054,mid+.054,s.p)
    },0)
    const index = pinned ?? Math.round(phase)
    idle = Math.abs(s.p-progress)<.0001 ? idle+(s.dt||.016) : 0
    progress = s.p
    const at = s.reduced||idle>.092 ? index : pinned ?? phase
    const step = s.reduced||!visible ? 1 : 1-Math.exp(-Math.min(s.dt||.016,.07)*25)
    visible = true
    const pose = weights.map((w,i)=>{
      const target = Math.max(0,1-Math.abs(i-at))
      return Math.abs(w-target)<.001 ? target : lerp(w,target,step)
    })
    if (pose.some((w,i)=>w!==weights[i])) {
      weights = pose
      leaves.forEach((el,i)=>{
        el.style.setProperty('--kbc-open',pose[i].toFixed(4))
        el.classList.toggle('kbc-narrow',pose[i]<.91)
      })
    }

    if(index!==selected&&weights[index]>=.91){
      show(index)
      const el=contents[index].querySelector('.kbc-view-count')
      if(!s.reduced)el.animate?.([{transform:'translateY(36%)',opacity:0},{transform:'none',opacity:1}],{duration:390,easing:'cubic-bezier(.17,.84,.18,1)'})
    }
  }
  return {frame,reset,dispose:close}
}
