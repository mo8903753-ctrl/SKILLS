import {cases,caseGroups,caseTitle} from '../model/cases.js'
import {asset, mediaPath, on, ns, fade, lerp, clamp} from '../core/ui.js'

function catalogue() {
  const groups = caseGroups
  const entries=cases.map((c,i)=>({...c,ratio:c.ratio||1.5,crop:{left:0,top:0,width:1,height:1},
    group:groups.findIndex(g=>g.ids.includes(i))}))
  return {title:caseTitle,groups,entries}
}

function tabs(groups) {
  return `<div class="prf-tabs" role="group" aria-label="案例分类">${groups.map((g,i)=>
    `<button type="button" data-prf-group="${i}">${g.title}</button>`).join('')}</div>`
}

function dossier(c,i) {
  return `<article class="prf-story" data-dossier="${i}" ${i?'hidden':''}>
    <div class="prf-kind">${c.platform}　/　${c.category}</div>
    <h3>${c.name}</h3>
    <div class="prf-result">
      <span>${c.metric}</span><strong aria-label="${c.metric}${c.focus}">${c.focus}</strong>
      <button type="button" data-ledger="${i}" aria-haspopup="dialog" aria-label="查看项目资料，${c.ledger}">${c.ledger} ↗</button>
    </div>
    <p class="prf-note">${c.description}</p>
    <div class="prf-links">
      <a href="${c.url}" target="_blank" rel="noopener noreferrer">查看原页 ↗</a>
      <button type="button" data-see="${i}" aria-haspopup="dialog">查看原始资料 ＋</button>
    </div>
  </article>`
}

function thumbnail(c,i) {
  const {left,top,width,height} = c.crop
  const style = `width:${100/width}%;height:${100/height}%;left:${-100*left/width}%;top:${-100*top/height}%`
  return `<button type="button" data-prf-pick="${i}" title="${c.name}" aria-label="选择 ${c.name}">
    <span>${asset(c.image,'','',`draggable="false" style="${style}"`)}</span>
  </button>`
}

export function markup(plan,def) {
  const {title,groups,entries} = catalogue(plan)
  const viewer = `<dialog class="ca-modal" aria-label="项目原始资料" data-native>
     <header><button class="ca-back" type="button" autofocus>← 返回</button><h3></h3><button type="button" class="ca-size">放大</button></header>
     <div class="ca-compare"><div class="ca-file"><img alt=""></div><figure class="ca-record"><img alt=""><figcaption>项目资料</figcaption></figure></div>
     <footer><div><strong></strong><p></p></div><button type="button" class="ca-more"></button><a target="_blank" rel="noopener noreferrer">查看原页 ↗</a></footer>
    </dialog>`
  return `<div class="prf" role="group" aria-label="${title}">
    <div class="prf-wall">
      <div class="prf-heading"><h2>${title}</h2>${tabs(groups)}</div>
      ${entries.map(()=>'<div class="prf-slot"></div>').join('')}
    </div>
    <div class="prf-page" inert>
      <div class="prf-top">
        <button type="button" class="prf-home">← 全部案例</button>
        <div class="prf-pager">
          <button type="button" aria-label="上一个项目" data-project-prev>←</button>
          <output>01 / ${ns(entries.length)}</output>
          <button type="button" aria-label="下一个项目" data-project-next>→</button>
        </div>
      </div>
      <div class="prf-spread">
        <figure class="prf-figure">
          <button type="button" class="prf-target" aria-haspopup="dialog" aria-label="放大项目原图"></button>
          <figcaption><span></span><span></span></figcaption>
        </figure>
        <div class="prf-text" aria-live="polite">${entries.map(dossier).join('')}</div>
      </div>
      <div class="prf-foot">
        <div class="prf-context">${tabs(groups)}
          ${groups.map(g=>`<p hidden>${g.copy}</p>`).join('')}
        </div>
        <div class="prf-strip" role="group" aria-label="${entries.length} 个项目案例">${entries.map(thumbnail).join('')}</div>
      </div>
    </div>
    <div class="prf-prints">${entries.map((c,i)=>`<button type="button" class="prf-print" data-case="${i}" title="${c.name}" aria-label="查看 ${c.name}">
      ${asset(c.image,c.caption,'','draggable="false"')}
    </button>`).join('')}</div>
    ${viewer}
  </div>`
}

// The host's history observer tracks dialog[open] and .ca-zoom. Both a native
// cancel and the host's synthetic cancel must unwind exactly one level.
function bindViewer(host, entries, api) {
  const dlg = host.querySelector('.ca-modal')
  const q = s=>dlg.querySelector(s)
  let file = q('.ca-file img'), receipt = q('.ca-record img')
  const more = q('.ca-more'), size = q('.ca-size')
  const listen = (el,event,fn)=>on(el,event,fn,api.signal)
  let index = 0, supplement = false, opener, locked = false
  function zoom(value) {
    dlg.classList.toggle('ca-zoom',value)
    size.textContent = value?'适应窗口':'放大'
    file.parentElement.scrollTo(0,0)
  }
  // Replacing the node prevents the previous receipt from staying painted
  // under a new project name while the next JPEG decodes.
  function replaceImage(img,path,alt) {
    const next = img.ownerDocument.createElement('img')
    next.alt = alt
    next.src = mediaPath(path)
    img.replaceWith(next)
    return next
  }
  function paint() {
    const c = entries[index]
    file = replaceImage(file,supplement?c.record:c.image,supplement?c.recordCaption:c.caption)
    if (receipt.alt!==c.name+' · 项目资料') {
      receipt = replaceImage(receipt,c.evidence,c.name+' · 项目资料')
    }
    q('.ca-record figcaption').textContent = c.receipt
    receipt.hidden = c.evidence===c.image
    q('header h3').textContent = c.name
    q('footer strong').textContent = file.alt
    q('footer p').textContent = (supplement?c.recordLabel:c.sourceLabel)+'　/　历史存档，页面可能已更新。'
    q('footer a').href = c.url
    more.hidden = !c.record
    more.textContent = supplement?'查看主图':'补充资料'
    zoom(false)
  }
  function open(i,button) {
    index = i
    opener = button
    supplement = false
    paint()
    if (!dlg.open) {
      dlg.showModal()
      api.lock(true)
      locked = true
    }
  }
  function close(restore = true) {
    if (dlg.open) dlg.close()
    if (!locked) return
    locked = false
    api.lock(false)
    if (restore) opener?.focus({preventScroll:true})
  }
  const back = ()=>dlg.classList.contains('ca-zoom')?zoom(false):close()
  const toggle = ()=>zoom(!dlg.classList.contains('ca-zoom'))
  listen(q('.ca-back'),'click',back)
  listen(size,'click',toggle)
  listen(file.parentElement,'click',e=>{if(e.target===file)toggle()})
  listen(more,'click',()=>{if(entries[index].record){supplement = !supplement; paint()}})
  listen(dlg,'cancel',e=>{e.preventDefault(); back()})
  listen(dlg,'close',()=>{if(!dlg.open)close()})
  listen(dlg,'keydown',e=>{
    if (e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return
    if (dlg.classList.contains('ca-zoom')) return
    e.preventDefault()
    e.stopPropagation()
    index = (index + (e.key==='ArrowLeft'?-1:1) + entries.length)%entries.length
    supplement = false
    paint()
  })
  return {open, dispose:()=>close(false)}
}

// One DOM print travels from its cropped gallery position to the uncropped
// original. Read rectangles only after a layout change, never on pointer motion.
function measure(host, slots, target, papers, entries) {
  const bounds = host.getBoundingClientRect()
  const rect = el=>{
    const b = el.getBoundingClientRect()
    return {x:b.left-bounds.left+b.width/2,y:b.top-bounds.top+b.height/2,w:b.width,h:b.height}
  }
  const area = rect(target)
  area.cx = bounds.width/2
  area.cy = bounds.height/2
  const cells = slots.map(rect)
  return entries.map(({ratio,crop},i)=>{
    const cell = cells[i]
    const w = Math.max(1,Math.min(area.w,area.h*ratio)), h = w/ratio
    const scale = Math.min(cell.w/(w*crop.width),cell.h/(h*crop.height))
    const paper = papers[i]
    paper.style.width = w+'px'
    paper.style.height = h+'px'
    return {cell,area,scale,w,h,crop}
  })
}

function place(paper,box,i,gather,focus,chosen,x,y,hover,accent) {
  const {cell,area,w,h,crop,scale} = box
  const open = chosen?focus:0
  const out = chosen?0:fade(0,.48,focus)
  if (out===1) {
    if (paper.style.visibility!=='hidden') paper.style.visibility = 'hidden'
    return
  }
  paper.style.visibility = 'visible'
  const loose = 1-fade(0,.83+.055*(i%4),gather)
  const depth = [.91,.69,1.12,.84,.76,1.14,.78,1.03][i]
  const lift = (1-open)*(1-out)
  const zoom = lerp(scale*(1+(depth-1)*loose+.055*hover),1,open)*(1+accent*.035)
  const dx = cell.x-area.cx, dy = cell.y-area.cy
  const cx = lerp(cell.x+dx*(loose*.22+out*.21),area.x,open)+cell.w*(x*.046*depth+loose*(i%2?.12:-.12))*lift
  const cy = lerp(cell.y+dy*(loose*.19+out*.24),area.y,open)+cell.h*(y*.068*depth+loose*(i%3-1)*.16)*lift
  const mask = 1-open
  const tx = cx-w/2-(crop.left+crop.width/2-.5)*w*zoom*mask
  const ty = cy-h/2-(crop.top+crop.height/2-.5)*h*zoom*mask
  paper.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${zoom})`
  paper.style.opacity = 1-out
  const clip = mask===0?'none':`inset(${100*crop.top*mask}% ${100*(1-crop.left-crop.width)*mask}% ${100*(1-crop.top-crop.height)*mask}% ${100*crop.left*mask}%)`
  if (paper.style.clipPath!==clip) paper.style.clipPath = clip
}

export function mount(root,plan,api,def) {
  const {entries,groups} = catalogue(plan)
  const host = root.querySelector('.prf')
  const q = s=>host.querySelector(s), all = s=>Array.from(host.querySelectorAll(s))
  const listen = (el,event,fn)=>on(el,event,fn,api.signal)
  const viewer = bindViewer(host,entries,api)
  const wall = q('.prf-wall'), page = q('.prf-page'), prints = q('.prf-prints')
  const target = q('.prf-target'), captions = all('.prf-figure figcaption span')
  const output = q('.prf-pager output'), angles = all('.prf-context p')
  const papers = all('.prf-print'), slots = all('.prf-slot'), stories = all('.prf-story')
  const thumbs = all('[data-prf-pick]'), tabs = all('[data-prf-group]')
  const valid = i=>Number.isInteger(i) && i>=0 && i<entries.length
  const initial = api.caseIndex?.()
  // null follows the scroll, true keeps an explicit choice, false holds the
  // gallery while the host moves back to its overview stop.
  let current = -1, detail = false, pinned = null, lastP = 0
  let layout, focus = 0, accent = 0, first = true, hover = -1, disposed = false
  let width, height, lastDraw
  const lifts = papers.map(()=>0)

  function setEntry(i) {
    if (current===i) return
    const c = entries[i]
    const departing=current>=0&&detail?papers[current]:null
    current = i
    stories.forEach((story,j)=>story.hidden = j!==i)
    output.textContent = ns(i+1)+' / '+ns(entries.length)
    captions[0].textContent = c.caption
    captions[1].textContent = c.sourceLabel
    target.setAttribute('aria-label','放大 '+c.caption)
    angles.forEach((angle,j)=>angle.hidden = j!==c.group)
    thumbs.forEach((button,j)=>button.setAttribute('aria-pressed',j===i))
    tabs.forEach(button=>{
      if (page.contains(button)) button.setAttribute('aria-pressed',Number(button.dataset.prfGroup)===c.group)
    })
    papers.forEach((paper,j)=>paper.style.zIndex = j===i?'2':'1')
    // A new caption can wrap at another width. Position the new print in the
    // same paint as its amount, even if a click occurred after the last RAF.
    resize()
    if(departing){
      layout=measure(host,slots,target,papers,entries)
      place(papers[i],layout[i],i,1,1,true,0,0,0,accent)
      departing.style.visibility='hidden'
    }
  }
  function display(next) {
    if (next===detail) return
    detail = next
    hover = -1
    wall.inert = prints.inert = next
    page.inert = !next
    host.classList.toggle('prf-detail',next)
    lastDraw = null
  }
  function choose(i,write) {
    if (disposed || !valid(i)) return
    if (detail && current!==i) {
      focus = 1
      accent = 1
    }
    pinned = true
    setEntry(i)
    display(true)
    if (write) api.setCase?.(i)
  }
  function backToWall() {
    api.wall?.()
    pinned = lastP>.29?false:null
    display(false)
    if (lastP>.29) api.go(.21)
  }
  setEntry(valid(initial)?initial:0)
  listen(q('.prf-home'),'click',backToWall)
  listen(q('[data-project-prev]'),'click',()=>choose((current+entries.length-1)%entries.length,true))
  listen(q('[data-project-next]'),'click',()=>choose((current+1)%entries.length,true))
  listen(target,'click',()=>viewer.open(current,target))
  all('[data-see],[data-ledger]').forEach(b=>listen(b,'click',()=>viewer.open(Number(b.dataset.see??b.dataset.ledger),b)))
  tabs.forEach(b=>listen(b,'click',()=>{
    const ids = groups[Number(b.dataset.prfGroup)].ids
    choose(ids.includes(current)?current:ids[0],true)
  }))
  thumbs.forEach((b,i)=>listen(b,'click',()=>choose(i,true)))
  papers.forEach((b,i)=>{
    listen(b,'click',()=>choose(i,true))
    listen(b,'pointerenter',e=>{if(e.pointerType==='mouse')hover=i})
    listen(b,'pointerleave',()=>{if(hover===i)hover=-1})
  })
  function resize() {
    layout = null
    lastDraw = null
  }
  function frame(s) {
    if (disposed || !s.view) return
    const {p,reduced,w,h} = s
    lastP = p
    if (p<=.29 && pinned===false) pinned = null
    display(pinned??(detail?p>.29:p>=.39))
    if (!layout || w!==width || h!==height) {
      width = w
      height = h
      layout = measure(host,slots,target,papers,entries)
      lastDraw = null
    }
    const dt = clamp(s.dt??1/60,0,.07)
    const instant = first || reduced
    first = false
    focus = instant?Number(detail):clamp(focus+(detail?1:-1)*dt/.55)
    accent = reduced?0:Math.max(0,accent-dt/.38)
    // Scroll can carry the print all the way in or out in a single frame.
    // A paused gesture still lands on a complete, operable page.
    if (pinned===null && !instant) {
      focus = detail?Math.max(focus,clamp((p-.39)/.17)):Math.min(focus,clamp((p-.12)/.17))
    }
    const exposure = fade(0,1,focus)
    const gather = reduced?1:clamp(p/.215)
    const x = reduced || s.mobile || exposure===1?0:s.x||0
    const y = reduced || s.mobile || exposure===1?0:s.y||0
    let changed = false
    for (let i=0;i<lifts.length;i++) {
      const goal = !reduced && i===hover?1:0
      if (lifts[i]===goal) continue
      lifts[i] = lerp(lifts[i],goal,1-Math.exp(-dt*16))
      if (Math.abs(lifts[i]-goal)<.001) lifts[i] = goal
      changed = true
    }
    if (!changed && lastDraw && lastDraw.exposure===exposure && lastDraw.accent===accent &&
        lastDraw.gather===gather && lastDraw.x===x && lastDraw.y===y) return
    lastDraw = {exposure,accent,gather,x,y}
    // Keep text at native scale. No crossfade between dossiers, even on rapid picks.
    host.classList.toggle('prf-readable',detail && exposure>=.93)
    wall.style.opacity = 1-fade(0,.2,exposure)
    for (let i=0;i<papers.length;i++) {
      place(papers[i],layout[i],i,gather,exposure,i===current,x,y,lifts[i],i===current?accent:0)
    }
  }
  function dispose() {
    if (disposed) return
    disposed = true
    viewer.dispose()
  }
  api.signal?.addEventListener('abort',dispose,{once:true})
  return {frame,resize,dispose,selectCase(i){choose(i,false)},returnToWall(){pinned=null;display(false);setEntry(0)}}
}
