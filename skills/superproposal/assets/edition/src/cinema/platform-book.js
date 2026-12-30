import {resources} from '../model/cases.js'
import {asset, mediaPath, clamp, fade, ns, on} from '../core/ui.js'

function archive(plan,def) {
  const stops = ['platform','relations','press','creator-proof','field','pepcom']
  const spots = new Map([[def?.id,def?.spot],...(def?.parts||[]).map(([id,,p])=>[id,p])])
  return resources.map((d,i)=>{
    const id=stops[i], {width,height}=d
    return {...d,id,source:d.sourceLabel,spot:spots.get(id)??(.11+i*.16),
      fallback:d.supplement||d.image,extra:d.supplement?'补充资料':'',
      frames:[{width,height,ratio:width/height,style:'left:0;top:0;width:100%;height:100%'}]}
  })
}

const esc = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const button = (name,label,attrs='')=>`<button type="button" data-pbk-${name} ${attrs}>${label}</button>`

export function markup(plan,def) {
  const records = archive(plan,def)
  return `<div class="pbk" role="group" aria-label="迈思营销实录">
    <div class="pbk-spine">
      <h2>迈思营销实录</h2>
      <div class="pbk-type" aria-hidden="true"><span>01</span></div>
      <div class="pbk-index" role="group" aria-label="营销实录目录">
        ${records.map((d,i)=>`<button type="button" data-pbk-stop="${d.id}" aria-current="${i===0}" aria-label="${esc(d.name)}"><span>${ns(i+1)}</span>${d.label}</button>`).join('')}
      </div>
    </div>
    <div class="pbk-projection">
      <div class="pbk-byline">
        <span class="pbk-kind">${esc(records[0].category)}</span>
        <span class="pbk-source">${esc(records[0].source)}</span>
        ${button('open','查看档案 ↗','aria-haspopup="dialog"')}
      </div>
      <button class="pbk-gate" type="button" aria-haspopup="dialog" aria-label="查看营销实录原图">
        ${records.map((d,i)=>`<span class="pbk-print" aria-hidden="true" ${i?'hidden':''}>
          ${d.frames.map(f=>`<span class="pbk-still" style="width:${f.width||990}px;height:${f.height||600}px">${asset(d.image,'','','draggable="false" style="'+f.style+'"')}</span>`).join('')}
        </span>`).join('')}
      </button>
      <div class="pbk-credit" aria-live="polite" aria-atomic="true">
        <h3>${esc(records[0].name)}</h3>
        <p>${esc(records[0].description)}</p>
      </div>
    </div>
    <dialog class="pbk-view atl-modal" aria-label="营销实录档案" data-lenis-prevent>
      <div class="pbk-tools">
        ${button('close','← 返回','autofocus')}
        ${button('prev','←','aria-label="上一项"')}
        <span class="pbk-count"></span>
        ${button('next','→','aria-label="下一项"')}
        ${button('extra','补充图片')}
        ${button('zoom','放大','data-expand')}
        <a data-pbk-image target="_blank" rel="noopener noreferrer">原图 ↗</a>
      </div>
      <div class="pbk-sheet">
        <button type="button" class="pbk-photo" aria-label="放大或还原档案图片"><img alt=""></button>
        <div class="pbk-caption">
          <div><span></span><h3></h3></div>
          <div><p></p><p></p><a data-pbk-link target="_blank" rel="noopener noreferrer" hidden></a></div>
        </div>
      </div>
    </dialog>
  </div>`
}

function viewer(book,records,api,listen,finish) {
  const dialog=book.querySelector('.pbk-view'), q=s=>dialog.querySelector(s)
  const photo=q('.pbk-photo'), zoom=q('[data-expand]'), extra=q('[data-pbk-extra]')
  const original=q('[data-pbk-image]'), link=q('[data-pbk-link]'), sheet=q('.pbk-sheet')
  let at=0,alt=false,locked=false,expanded=false,trigger
  function enlarge(value) {
    expanded=value
    dialog.classList.toggle('atl-full',value)
    zoom.setAttribute('aria-pressed',String(value))
    zoom.textContent=value?'还原':'放大'
    photo.scrollTop=photo.scrollLeft=sheet.scrollTop=0
  }
  function load() {
    const d=records[at], path=alt?d.fallback:d.image
    const img=photo.ownerDocument.createElement('img')
    img.alt=alt?d.extra:d.caption||d.name
    img.onerror=()=>{
      if(img!==photo.firstElementChild)return
      if(!alt && path!==d.fallback){alt=true;load()}
      else img.alt=d.name
    }
    photo.replaceChildren(img)
    img.src=original.href=mediaPath(path)
    original.setAttribute('aria-label','在新窗口打开'+img.alt)
    extra.hidden=d.image===d.fallback
    extra.textContent=alt?'完整档案':'补充图片'
    q('.pbk-caption span').textContent=d.category+'　/　'+d.source+(alt?'　·　'+d.extra:'')
    enlarge(false)
  }
  function paint(i) {
    at=(i+records.length)%records.length
    alt=false
    const d=records[at]
    q('.pbk-count').textContent=ns(at+1)+' / '+ns(records.length)
    q('.pbk-caption h3').textContent=d.name
    q('.pbk-caption p').textContent=d.description
    q('.pbk-caption p+p').textContent=d.detail
    link.hidden=!/^https?:\/\//i.test(d.url)
    if(link.hidden)link.removeAttribute('href')
    else {
      link.href=d.url
      link.textContent=d.linkLabel?d.linkLabel+' ↗':/youtu\.?be/.test(d.url)?'观看视频 ↗':'阅读报道 ↗'
    }
    load()
  }
  function unlock(sync) {
    if(!locked)return
    locked=false
    api.lock(false)
    if(sync){
      trigger?.focus({preventScroll:true})
      finish(at)
    }
  }
  function back() {
    if(expanded)enlarge(false)
    else if(dialog.open){dialog.close();unlock(true)}
  }
  listen(dialog,'cancel',e=>{e.preventDefault();back()})
  listen(dialog,'close',()=>{if(!dialog.open)unlock(true)})
  listen(dialog,'click',e=>{if(e.target===dialog)back()})
  listen(q('[data-pbk-close]'),'click',back)
  listen(q('[data-pbk-prev]'),'click',()=>paint(at-1))
  listen(q('[data-pbk-next]'),'click',()=>paint(at+1))
  listen(extra,'click',()=>{alt=!alt;load()})
  for(const el of [photo,zoom])listen(el,'click',()=>enlarge(!expanded))
  listen(dialog,'keydown',e=>{
    if(expanded||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return
    const i=({ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:records.length-1})[e.key]
    if(i!=null){e.preventDefault();paint(i)}
  })
  return {
    open(i,el){
      if(dialog.open)return
      trigger=el
      paint(i)
      dialog.showModal()
      locked=true
      api.lock(true)
    },
    get active(){return dialog.open},
    dispose(){
      photo.firstElementChild.onerror=null
      if(dialog.open)dialog.close()
      unlock(false)
    }
  }
}

// Each pair opens from a single photograph into a complete spread. On tall
// screens both photographs stay stacked, with no need for a second gesture.
function projection(gate,records,listen) {
  let width=0,height=0,last=''
  const prints=[...gate.querySelectorAll('.pbk-print')].map((node,i)=>{
    const cells=[...node.children]
    const strip={node,cells,frames:records[i].frames}
    const image=cells[0].firstElementChild
    function recover(){
      if(!strip.frames[0].ratio)return
      strip.frames=[{...strip.frames[0],focus:null,ratio:0}]
      cells[0].style.clipPath='none'
      if(cells[1])cells[1].hidden=true
      image.removeAttribute('style')
      image.src=mediaPath(records[i].fallback)
      last=''
    }
    listen(image,'error',recover)
    if(image.complete&&image.getAttribute('src')&&!image.naturalWidth)recover()
    return strip
  })
  function resize(){
    width=gate.clientWidth
    height=gate.clientHeight
    last=''
  }
  resize()
  function expose(strip,offset,spread,x,y,lean) {
    const {node,cells,frames}=strip
    if(Math.abs(offset)>=1){if(!node.hidden)node.hidden=true;return}
    if(node.hidden)node.hidden=false
    const distance=Math.abs(offset)
    // At the splice both pictures are fully inside their own half of the gate.
    const portion=Math.min(.5,distance)
    const center=Math.sign(offset)*(.5*portion+1.54*(distance-portion))
    const W=width*.984,H=height*(1-portion)*.972
    const r=frames[0].ratio||frames[0].width/frames[0].height||1.65, r2=frames[1]?.ratio
    const gutter=Math.min(W,H)*.023
    const vertical=r2 && width/height<1.18
    const open=!r2?0:vertical?1:Math.max(spread,fade(2.12,2.7,W/H))
    const single=Math.min(W/r,H)
    const pair=vertical?Math.min(W/Math.max(r,r2),(H-gutter)/2):r2?Math.min((W-gutter)/(r+r2),H):single
    const h=vertical?pair:Math.min(single+(pair-single)*open,(W-gutter*open)/(r+(r2||0)*open))
    const left=vertical?-h*r/2:-(h*r+(r2?h*r2+gutter:0)*open)/2
    const roll=lean*13+offset*5
    const tx=x*.004*width, ty=center*height+y*.005*H
    node.style.transform=`translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) perspective(${Math.max(width,height)*2.6}px) rotateX(${roll.toFixed(3)}deg) rotateY(${(-x*.85).toFixed(3)}deg)`
    // Travel from the photograph in a clipping to the surrounding article.
    // Keep the whole page on portrait displays and when motion is disabled.
    if(frames[0].focus){
      const {width:w,height:h,focus:[l,t,cw,ch]}=frames[0]
      const crop=(1-spread)*fade(1.02,1.5,width/height)
      const right=(w-l-cw)*crop,bottom=(h-t-ch)*crop
      const vw=w-l*crop-right,vh=h-t*crop-bottom
      const scale=Math.min(W/vw,H/vh)
      cells[0].style.clipPath=`inset(${t*crop}px ${right}px ${bottom}px ${l*crop}px)`
      cells[0].style.transform=`translate3d(${-(l*crop+vw/2)*scale}px,${-(t*crop+vh/2)*scale}px,0) scale(${scale})`
      return
    }
    for(let j=0;j<frames.length;j++){
      const cell=cells[j]
      if(j&&cell.hidden!==(open===0))cell.hidden=open===0
      if(cell.hidden)continue
      const w=h*(frames[j].ratio||r)
      const a=vertical?-w/2:j?left+h*r+gutter:left
      const b=vertical?(j?gutter/2:-h-gutter/2):-h/2
      // Transform one source-pixel plane per print, without resampling the
      // original or setting the dimensions of the page on every scroll tick.
      cell.style.transform=`translate3d(${a.toFixed(2)}px,${b.toFixed(2)}px,0) scale(${w/(frames[j].width||990)},${h/(frames[j].height||600)})`
      if(j)cell.style.clipPath=open===1?'none':`inset(0 ${(1-open)*100}% 0 0)`
    }
  }
  function draw(position,spread,x,y,lean){
    if(!width||!height)return
    const key=[position,spread,x,y,lean].map(v=>v.toFixed(4)).join('/')
    if(key===last)return
    last=key
    prints.forEach((strip,i)=>expose(strip,i-position,spread,x,y,lean))
  }
  return {draw,resize}
}

export function mount(root,plan,api,def){
  const book=root.querySelector('.pbk'), q=s=>book.querySelector(s)
  const records=archive(plan,def), count=records.length
  const stops=records.map(d=>d.spot)
  const edges=stops.slice(1).map((spot,i)=>+((spot+stops[i])/2).toFixed(5))
  const rows=[...book.querySelectorAll('[data-pbk-stop]')]
  const gate=q('.pbk-gate'), numeral=q('.pbk-type span'), open=q('[data-pbk-open]')
  const ctrl=new AbortController()
  const listen=(el,name,fn,opts)=>on(el,name,fn,ctrl.signal,opts)
  const film=projection(gate,records,listen)
  const modal=viewer(book,records,api,listen,i=>{
    if(i!==current||pin)seek(i)
  })
  let lastMove='',quiet=false,current=-1, pin=null, drag=null, skipClick=false, previous=null, disposed=false
  const wrap=i=>(i+count)%count
  function select(i){
    if(i===current)return
    if(current>=0)rows[current].setAttribute('aria-current','false')
    else for(const row of rows)row.setAttribute('aria-current','false')
    current=i
    const d=records[i]
    rows[i].setAttribute('aria-current','true')
    numeral.textContent=ns(i+1)
    q('.pbk-kind').textContent=d.category
    q('.pbk-source').textContent=d.source
    q('.pbk-credit h3').textContent=d.name
    q('.pbk-credit p').textContent=d.description
    gate.setAttribute('aria-label','查看原图，'+d.name)
  }
  function seek(i) {
    const k=wrap(i)
    pin={goal:stops[k],from:previous??stops[current],settled:false,idle:0}
    select(k)
    film.draw(k,quiet?1:0,0,0,0)
    lastMove=numeral.style.transform='none'
    api.go(stops[k])
  }
  // Freeze the selected record through the host's smooth seek. A fresh scroll
  // can interrupt the seek without scrolling backwards through the skipped stops.
  function pinned(p,dt){
    if(!pin)return false
    const gap=Math.abs(p-pin.goal)
    if(gap<.004)pin.settled=true
    if(pin.settled){
      if(gap<.022)return true
    }else{
      const delta=p-(previous??p)
      pin.idle=delta===0?pin.idle+dt:0
      if(delta===0||((pin.goal-pin.from)*delta>=0 && (pin.goal-pin.from)*(pin.goal-p)>=0 && !pin.stalled)){
        if(pin.idle>.35)pin.stalled=true
        return true
      }
    }
    pin=null
    return false
  }
  select(0)
  for(const [i,row] of rows.entries()){
    listen(row,'click',()=>i===current?modal.open(i,row):seek(i))
  }
  for(const el of [gate,open]){
    listen(el,'click',e=>{
      if(el===gate&&skipClick&&e.detail){skipClick=false;return}
      modal.open(current,el)
    })
  }
  listen(book,'keydown',e=>{
    if(modal.active||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
    const index=rows.indexOf(e.target)
    const base=index<0?current:index
    const next=({ArrowLeft:base-1,ArrowRight:base+1,ArrowDown:base+1,ArrowUp:base-1,Home:0,End:count-1})[e.key]
    if(next==null)return
    e.preventDefault()
    seek(next)
    if(index>=0)rows[current].focus({preventScroll:true})
  })
  listen(gate,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    skipClick=false
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:current,dx:0}
    gate.setPointerCapture(e.pointerId)
  })
  listen(gate,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    const x=e.clientX-drag.x,y=e.clientY-drag.y
    if(Math.abs(y)>Math.max(8,Math.abs(x))&&!drag.dx){drag=null;return}
    if(Math.abs(x)>8||drag.dx){
      drag.dx=x
      skipClick=true
    }
  })
  function release(e){
    if(!drag||drag.id!==e.pointerId)return
    const {dx,start}=drag
    drag=null
    if(e.type==='pointerup'&&Math.abs(dx)>Math.min(76,gate.clientWidth*.13))seek(start-Math.sign(dx))
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(gate,name,release)
  function frame({view,p,x=0,y=0,dt=0,reduced,mobile}){
    if(disposed||modal.active)return
    if(!view){pin=drag=previous=null;return}
    quiet=!!reduced
    const fixed=pinned(p,dt)||!!drag?.dx
    if(!fixed){
      const next=edges.reduce((n,edge)=>n+Number(p>=edge),0)
      // Reject sub-pixel rebound at the splice without delaying direct seeks.
      if(previous===null||next>=current||p<edges[current-1]-.002)select(next)
    }
    previous=p
    const px=reduced||mobile?0:clamp(x,-1,1),py=reduced||mobile?0:clamp(y,-1,1)
    let position=current,spread=reduced?1:0,turn=0,lift=0
    if(!reduced&&!fixed){
      const step=stops[1]-stops[0]
      const u=clamp((p-stops[current])/step,-.72,.72)
      lift=u
      spread=fade(.07,.37,Math.abs(u))
      const edge=u<0?edges[current-1]:edges[current]
      if(edge!=null){
        const t=fade(edge-step*.23,edge+step*.23,p)
        position=(u<0?current-1:current)+t
        turn=Math.sin(t*Math.PI)*.32
      }
    }
    const pull=!reduced&&drag?clamp(-drag.dx/Math.max(1,gate.clientWidth),-.3,.3):0
    if(pull)position=clamp(position+pull,0,count-1)
    film.draw(position,spread,px,py,turn+pull)
    const move=`translate3d(${(-px*1.6).toFixed(2)}%,${(-lift*16-py*1.8).toFixed(2)}%,0)`
    if(lastMove!==move){numeral.style.transform=move;lastMove=move}
  }
  function dispose(){
    if(disposed)return
    disposed=true
    ctrl.abort()
    modal.dispose()
    if(drag&&gate.hasPointerCapture(drag.id))gate.releasePointerCapture(drag.id)
    api.signal.removeEventListener('abort',dispose)
  }
  api.signal.addEventListener('abort',dispose,{once:true})
  return {frame,resize:film.resize,dispose,reset(){pin=drag=previous=null}}
}
