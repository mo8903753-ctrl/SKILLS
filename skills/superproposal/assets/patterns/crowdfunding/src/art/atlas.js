import {dotProjector} from './orbit-points.js'
import {mediaPath} from '../core/ui.js'
import {resources} from '../model/cases.js'
import {width, mapBits} from './atlas-points.js'

const rad = Math.PI / 180
const clamp = (a,l=0,r=1) => Math.min(r,Math.max(l,a))
const smooth = a => clamp(a)**2*(3-2*clamp(a))
const stops = [.11,.27,.43,.59,.75,.91]
const edges = stops.slice(1).map((t,j)=>Number(((t+stops[j])/2).toFixed(3)))
const indexAt = p => edges.reduce((i,t)=>i+Number(p>=t),0)
const num = i => String(i+1).padStart(2,'0')
const attr = s => String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const excerpts = patternInput('art/atlas.excerpts')
function record(d){
  const [page,caption]=excerpts[d.image.split('/').pop()]||[]
  return {
    source:d.sourceLabel||'待填'+(d.page||page)+'待填',
    caption:(d.sourceLabel||d.page ? d.description : caption)||d.description
  }
}
export function markup(plan){
  return `<div class="atl-stage">
    <div class="atl-glow"></div>
    <div class="atl-title">
      <h2>待填</h2>
      <p>待填</p>
      <div class="atl-orbit"><span>待填</span><button type="button" class="atl-globe" aria-label="待填"><canvas aria-hidden="true"></canvas></button></div>
    </div>
    <figure class="atl-feature">
      <button class="atl-screen" type="button" aria-haspopup="dialog">
        ${resources.map((d,i)=>`<img src="${attr(mediaPath(d.image))}" alt="" class="atl-shot" data-state="${i?'next':'current'}" decoding="async" loading="lazy">`).join('')}
      </button>
      <figcaption>
        <div class="atl-meta"><span></span><small></small><button type="button" data-open aria-haspopup="dialog">待填</button></div>
        <h3 aria-live="polite"></h3><p></p>
      </figcaption>
    </figure>
    <div class="atl-list" role="group" aria-label="待填">
      ${resources.map((d,i)=>`<button type="button" data-atl="${i}">
        <span>${num(i)}</span><img alt="" loading="lazy" src="${attr(mediaPath(d.image))}">
        <strong>${attr(d.name)}</strong><i aria-hidden="true"></i></button>`).join('')}
    </div>
    <dialog class="atl-modal" data-lenis-prevent aria-label="待填">
      <div class="atl-bar">
        <button type="button" data-close autofocus>待填</button>
        <button type="button" data-expand>待填</button>
        <a data-image target="_blank" rel="noopener noreferrer">待填</a>
        <a data-url target="_blank" rel="noopener noreferrer" hidden>待填</a>
      </div>
      <div class="atl-detail"><button type="button" class="atl-photo" aria-label="待填"><img alt=""></button>
        <div><small></small><h3></h3><p></p></div>
      </div>
    </dialog>
  </div>`
}

function sphere(){
  const bits = atob(mapBits), points = []
  for(let row=0; row<width/2; row++){
    const lat = Math.PI*(.5-(row+.5)*2/width), c = Math.cos(lat)
    const cols = Math.round(width*c)
    for(let j=0;j<cols;j++){
      const u=(j+.5)/cols, k=row*width+Math.floor(width*u)
      const id = bits.charCodeAt(k>>2) >> ((k%4)*2) & 3
      if(!id) continue
      const lon=(u-.5)*Math.PI*2
      points.push(Math.sin(lon)*c, Math.sin(lat), Math.cos(lon)*c, id-1)
    }
  }
  return new Float32Array(points)
}

function projector(canvas,pts){
  const ctx=canvas.getContext('2d')
  const bins=Array.from({length:24},()=>[])
  const layers=bins.map((_,i)=> {
    const z=(i%12+.5)/12
    return [(.0015+.00094*z)*(i>=12?1.18:1),i>=12?
      'rgba(255,139,227,'+(.34+.65*z)+')':'rgba(178,148,221,'+(.114+.29*z)+')']
  })
  let last=[]
  return (lon,lat,size) => {
    if(last[2]===size && Math.abs(lon-last[0])+Math.abs(lat-last[1])<.018) return
    last=[lon,lat,size]
    if(canvas.width!==size) canvas.width=canvas.height=size
    const mid=size/2, cs=Math.cos(lon*rad), sn=Math.sin(lon*rad), up=Math.cos(lat*rad), tilt=Math.sin(lat*rad)
    ctx.clearRect(0,0,size,size)
    for(const b of bins) b.length=0
    for(let j=0;j<pts.length;j+=4){
      const a=pts[j], b=pts[j+1], c=pts[j+2], d=a*sn+c*cs
      const z=d*up+b*tilt
      if(z<=0) continue
      const x=(a*cs-c*sn), y=d*tilt-b*up
      bins[Math.min(11,z*12|0)+12*pts[j+3]].push(mid*(1+x),mid*(1+y))
    }
    for(let i=0;i<bins.length;i++){
      const bucket=bins[i], radius=layers[i][0]*size
      ctx.fillStyle=layers[i][1]
      ctx.beginPath()
      for(let k=0;k<bucket.length;k+=2){
        ctx.moveTo(bucket[k]+radius,bucket[k+1])
        ctx.arc(bucket[k],bucket[k+1],radius,0,Math.PI*2)
      }
      ctx.fill()
    }
  }
}

export function mount(root,plan,api){
  const stage=root.querySelector('.atl-stage'), $=s=>stage.querySelector(s)
  const globe=$('.atl-globe'), glow=$('.atl-glow'), screen=$('.atl-screen')
  const draw=dotProjector($('.atl-globe canvas'),sphere(),projector)
  const rows=[...stage.querySelectorAll('[data-atl]')], images=[...screen.querySelectorAll('img')]
  const dialog=$('.atl-modal'), expand=$('[data-expand]'), photo=$('.atl-photo')
  const events=new AbortController()
  const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:events.signal})
  let diameter,size,chosen=-1,lon,lat,dx=0,dy=0,vx=0,vy=0,drag=null,at=0,target=null
  function resize(){
    diameter=globe.offsetWidth
    size=Math.round(diameter*Math.min(3,window.devicePixelRatio||1))
  }
  resize()
  function select(i){
    if(i===chosen)return
    chosen=i
    const d=resources[i], {caption,source}=record(d)
    rows.forEach((row,j)=>{
      row.setAttribute('aria-current',String(i===j))
      row.setAttribute('aria-label',resources[j].name+(i===j?'待填':'待填'))
      images[j].dataset.state=j===i?'current':j<i?'prev':'next'
    })
    screen.setAttribute('aria-label','待填'+d.name)
    $('.atl-meta span').textContent=num(i)+' / '+num(rows.length-1)+'　'+d.category
    $('.atl-meta small').textContent=source
    $('.atl-feature h3').textContent=d.name
    $('.atl-feature p').textContent=caption
    glow.style.setProperty('--shift',(i-2)*4+'%')
  }
  for(const image of images)image.loading='eager'
  select(0)
  function enlarge(full){
    dialog.classList.toggle('atl-full',full)
    expand.textContent=full?'待填':'待填'
    expand.setAttribute('aria-pressed',String(full))
    photo.scrollTop=photo.scrollLeft=$('.atl-detail').scrollTop=0
  }
  function show(){
    if(dialog.open)return
    const d=resources[chosen], {source,caption}=record(d)
    $('.atl-detail small').textContent=d.category+'  /  '+source
    $('.atl-detail h3').textContent=d.name
    $('.atl-detail p').textContent=caption
    $('.atl-photo img').src=$('[data-image]').href=mediaPath(d.image)
    $('.atl-photo img').alt=d.name
    const link=$('[data-url]')
    link.hidden=!/^https?:\/\//i.test(d.url)
    if(link.hidden)link.removeAttribute('href')
    else {
      link.href=d.url
      link.textContent=/youtu\.?be/.test(d.url)?'待填':'待填'
    }
    enlarge(false)
    dialog.showModal()
    api.lock(true)
  }
  function back(){
    if(dialog.classList.contains('atl-full')) enlarge(false)
    else if(dialog.open){dialog.close();api.lock(false)}
  }
  on(dialog,'cancel',e=>{e.preventDefault();back()})
  on($('[data-close]'),'click',back)
  on(dialog,'click',e=>{if(e.target===dialog)back()})
  for(const el of [expand,photo])on(el,'click',()=>enlarge(!dialog.classList.contains('atl-full')))
  for(const el of [screen,$('[data-open]')])on(el,'click',show)
  function seek(i){
    select(i)
    target=stops[i]
    api.go(target)
  }

  for(const name of ['wheel','touchmove','pointerdown','keydown']){
    window.addEventListener(name,e=>{
      if(dialog.open || (name==='pointerdown' && stage.contains(e.target)) || (name==='touchmove' && drag))return
      if(name==='keydown' && !/^(PageDown|PageUp|Home|End|Arrow.*| )$/.test(e.key))return
      target=null
    },
      {signal:events.signal,capture:true,passive:true})
  }
  rows.forEach((row,i)=>{
    on(row,'click',()=>i===chosen?show():seek(i))
    on(row,'focus',()=>{
      if(row.matches(':focus-visible') && i!==chosen && !dialog.open)seek(i)
    })
    on(row,'keydown',e=>{
      const j=({ArrowDown:i+1,ArrowRight:i+1,ArrowLeft:i-1,ArrowUp:i-1,Home:0,End:rows.length-1})[e.key]
      if(j==null)return
      e.preventDefault()
      const k=(j+rows.length)%rows.length
      seek(k)
      rows[k].focus({preventScroll:true})
    })
  })
  let origin=0,original=0,turning=false,until=0
  on(globe,'click',e=>{
    if(e.detail&&performance.now()<until)return
    seek((chosen+1)%rows.length)
  })
  on(globe,'keydown',e=>{
    const by=({ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1})[e.key]
    if(!by)return
    e.preventDefault()
    seek((chosen+rows.length+by)%rows.length)
  })
  on(globe,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!diameter)return
    globe.setPointerCapture(e.pointerId)
    origin=e.clientX;original=chosen;turning=false
    vx=vy=0
    drag=e
  })
  on(globe,'pointermove',e=>{
    if(!drag||drag.pointerId!==e.pointerId)return
    const dist=(origin-e.clientX)/Math.max(36,diameter*.64)
    if(Math.abs(dist)>.16)turning=true
    if(turning){
      const next=((original+Math.round(dist))%rows.length+rows.length)%rows.length
      select(next);target=stops[next];until=performance.now()+350
    }
    const a=(drag.clientX-e.clientX)*130/diameter,b=(e.clientY-drag.clientY)*130/diameter
    const rate=1000/Math.max(8,e.timeStamp-drag.timeStamp)
    dx+=a;dy=clamp(dy+b,-98,60)
    vx=clamp(a*rate,-190,190);vy=clamp(b*rate,-130,130)
    drag=e
  })
  function endTurn(e){
    if(!drag||e.pointerId!==drag.pointerId)return
    if(e.timeStamp-drag.timeStamp>100)vx=vy=0
    drag=null
    if(e.type==='pointercancel'){
      turning=false;target=null;vx=vy=0
      return
    }
    if(turning){until=performance.now()+440;turning=false;seek(chosen)}
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])on(globe,name,endTurn)
  function frame({p,x,y,dt,view,reduced}){
    if(!view){target=null;return}
    if(!size||dialog.open)return
    if(target!==null && Math.abs(p-target)<.003)target=null
    if(target===null&&!drag)select(indexAt(p))
    if(!drag && at!==p){
      const decay=Math.exp(-18*Math.abs(p-at))
      dx=((dx%360+540)%360-180)*decay
      dy*=decay;vx*=decay;vy*=decay
    }
    at=p
    const s=clamp(dt,0,.05), ease=reduced||lon==null?1:1-Math.exp(-7*s)
    if(!drag){
      if(reduced)vx=vy=0
      dx+=vx*s;dy=clamp(dy+vy*s,-98,60)
      vx*=Math.exp(-5*s);vy*=Math.exp(-5*s)
    }
    if(reduced)x=y=0
    const enter=reduced?1:smooth(p/.11)
    const focus=-28-64*enter-120*p+x*3
    lon=lon==null?focus:lon+(focus-lon)*ease
    lat=(lat??20)+(20+8*Math.sin(p*6)-y*2-(lat??20))*ease
    draw(lon+dx,clamp(lat+dy,-86,86),size)
    globe.style.transform='scale('+(1+.42*(1-enter)+(drag && !reduced ? .29 : 0))+')'
    glow.style.transform='translate3d('+x*2+'%,'+(y*2-enter*4)+'%,0)'
    if(stage.style.getPropertyValue('--arrival')!==String(1-enter))stage.style.setProperty('--arrival',1-enter)
  }
  return {frame,resize,dispose(){events.abort();draw.dispose?.();if(dialog.open){dialog.close();api.lock(false)}}}
}
