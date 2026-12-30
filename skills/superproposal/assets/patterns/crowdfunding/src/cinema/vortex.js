import {clamp, fade, lerp, ns, on, photo} from '../core/ui.js'
import {money, plans} from '../model/finance.js'

function materials(plan) { return patternInput("cinema/vortex.materials", arguments[0]) }

const still = i => .222 + i*.16
const spread = .948
const overview = .098
const arrow = '<svg viewBox="0 0 32 20" fill="none" aria-hidden="true"><path d="M1 10H30M21 1L30 10L21 19" stroke="currentColor" stroke-width="2"/></svg>'
const picture = (file,cls='',alt='') => photo(file,alt,cls,'loading="lazy" draggable="false"')

export function markup(plan,def) {
  const {title,core,coreAlt,items} = materials(plan)
  const btn = (i,cls,content,label) => `<button type="button" class="vx-${cls}" data-vx="${i}" aria-label="${label}">${content}</button>`
  return `<div class="vx-scene">
    <div class="vx-field">
      <div class="vx-paper" aria-hidden="true"></div>
      <div class="vx-atlas" role="group" aria-label="待填" inert>
        ${items.map((a,i)=>btn(i,'group vx-'+a.kind,`
          <span class="vx-print">${picture(a.cover)}</span>
          <span class="vx-proof">${picture(a.detail)}</span>
          <span class="vx-extra">${picture(a.extra)}</span>
          <b>${ns(i+1)}</b><strong>${a.name}</strong><i>${arrow}</i>`,a.name)).join('')}
      </div>
      <canvas class="vx-ink" aria-hidden="true"></canvas>
      <div class="vx-orbit">
        ${items.map((a,i)=>btn(i,'leaf',picture(a.detail),a.name)).join('')}
      </div>
      <div class="vx-cut" aria-hidden="true"><i></i><i></i><span>待填</span></div>
      <div class="vx-rail" role="group" aria-label="待填">
        ${items.map((a,i)=>btn(i,'entry',`<small>${ns(i+1)} / ${ns(items.length)}</small><span>${a.name}</span><b>${a.short}</b>`,a.name)).join('')}
      </div>
      <button type="button" class="vx-lens" aria-label="待填">
        ${picture(core,'vx-object',coreAlt)}
        ${items.map(a=>`<span class="vx-still vx-${a.kind}" style="--vx-focus:${a.focus}">${picture(a.cover,'vx-frame',a.alt)}
          ${a.inserts?`<span class="vx-apps">${a.inserts.map(n=>picture(n)).join('')}</span>`:''}</span>`).join('')}
      </button>
      <div class="vx-caption">
        <div class="vx-stories">${items.map(a=>`<article><h3>${a.name}</h3><p>${a.source}<span>${a.use}</span></p></article>`).join('')}</div>
        <div class="vx-steps">
          <button type="button" aria-label="待填">${arrow}</button>
          <output>01 / ${ns(items.length)}</output>
          <button type="button" aria-label="待填">${arrow}</button>
        </div>
      </div>
      <div class="vx-pan" inert><span>待填</span><button type="button">待填</button></div>
      <div class="vx-head"><h2>${title}</h2><button type="button"><span>待填</span>${arrow}</button></div>
    </div>
  </div>`
}

function emulsion(doc,img,blue) {
  const film = doc.createElement('canvas')
  film.width=640
  film.height=96
  const g=film.getContext('2d')
  if(!g)return null
  g.fillStyle=blue?'#0d3acd':'#252530'
  g.fillRect(0,0,640,96)
  if(img?.naturalWidth){
    g.globalAlpha=blue ? .36 : .89
    g.drawImage(img,0,0,640,96)
    g.globalAlpha=1
  }
  const dye=g.createLinearGradient(0,0,0,96)
  const color=blue?'13,58,205':'9,8,12'
  for(const [y,a] of [[0,0],[.38,.12],[.57,.76],[.62,1],[.66,.76],[.8,0],[1,.12]]){
    dye.addColorStop(y,`rgba(${color},${a})`)
  }
  g.fillStyle=dye
  g.fillRect(0,0,640,96)
  g.globalCompositeOperation='destination-in'
  const alpha=g.createLinearGradient(0,0,0,96)
  for(const [y,a] of [[0,0],[.26,.12],[.45,.48],[.59,1],[.69,.97],[.85,.21],[1,0]]){
    alpha.addColorStop(y,`rgba(0,0,0,${a})`)
  }
  g.fillStyle=alpha
  g.fillRect(0,0,640,96)
  return film
}

const tau=Math.PI*2, {sin,cos}=Math

const paths=[
  [.048,.41,1.24,1.87,.82,.078],
  [.12,.67,.87,4.43,.61,.105],
  [.22,.96,.65,2.37,.92,.076],
  [.08,.72,.91,.28,.53,.09],
  [.32,1.12,.69,5.1,.83,.12],
  [.22,1.22,.78,1.2,.28,.023],
  [.42,1.5,.9,3.6,.39,.016],
  [.14,.98,.84,2.2,.48,.036]
]

function brush(canvas,images) {
  const g=canvas.getContext('2d'), cache=new Map()
  const count=144, nodes=new Float32Array((count+1)*4)
  let width,height,scale
  function texture(index){
    const img=images[Math.max(index-1,0)]
    const key=img?.naturalWidth ? index+images.length+1 : index
    if(!cache.has(key))cache.set(key,emulsion(canvas.ownerDocument,img,!index))
    return cache.get(key)
  }
  function draw({w,h,cx,cy,unit,turn,tilt,wet,shutter,selected,mobile}){
    if(!g)return
    if(w!==width||h!==height){
      width=w;height=h
      scale=Math.min(globalThis.devicePixelRatio||1,2,Math.sqrt(4400000/(w*h)))
      canvas.width=Math.round(w*scale)
      canvas.height=Math.round(h*scale)
    }
    g.setTransform(1,0,0,1,0,0)
    g.clearRect(0,0,canvas.width,canvas.height)
    g.setTransform(scale,0,0,scale,cx*scale,cy*scale)
    const hair=Math.max(.7,unit*.0012)
    const steps=mobile?84:count
    for(let i=paths.length-1;i>=0;i--){
      const [r0,r1,turns,az,flat,breadth]=paths[i]
      const a=az+turn*(.18+i*.019)+tilt*.34
      const ca=cos(a), sa=sin(a), pitch=flat+sin(turn*.53+i)*.117
      const start=turn*(.38+i*.024)+i*1.31
      const ink=i===2||i===7?0:1+(i+selected)%images.length
      const film=wet>0?texture(ink):null
      for(let j=0;j<=steps;j++){
        const u=j/steps, b=start+tau*u*turns
        const r=unit*(r0+(r1-r0)*u**1.36)*(1+.063*sin(3*b+i))
        const z=sin(b)*(.94-flat)
        const x=r*(cos(b)+.17*sin(a+b*.38)), y=r*(sin(b)*pitch+.08*cos(b*2+a))
        const k=1/(1+.55*z)
        const size=unit*breadth*k*(.45+.68*u)*(.035+.965*Math.abs(cos(b*1.21+a)))
        const off=j*4
        nodes[off]=(ca*x-sa*y)*k
        nodes[off+1]=(sa*x+ca*y)*k
        nodes[off+2]=size
        nodes[off+3]=.84+.16*cos(2*b)
      }

      for(const edge of [-1,1]){
        if(edge===1&&wet===1&&i<5)continue
        g.beginPath()
        for(let j=0;j<=steps;j++){
          const n=j*4, p=Math.max(0,n-4), q=Math.min(steps*4,n+4)
          const dx=nodes[q]-nodes[p], dy=nodes[q+1]-nodes[p+1]
          const d=nodes[n+2]*edge*lerp(.29,.035,wet)/Math.max(.001,Math.hypot(dx,dy))
          g.lineTo(nodes[n]-dy*d,nodes[n+1]+dx*d)
        }
        g.lineWidth=hair*(i>=5?1.04:.84)
        g.strokeStyle=ink?'#09090f':'#0d3acd'
        g.globalAlpha=(1-shutter)*lerp(.28,i>=5 ? .93:.56,wet)
        g.stroke()
      }
      if(!film)continue
      for(let j=0;j<steps;j++){
        const n=j*4,x=nodes[n],y=nodes[n+1],dx=nodes[n+4]-x,dy=nodes[n+5]-y
        const size=(nodes[n+2]+nodes[n+6])*.5
        if(size<1||x+cx < -size-60||x+cx>w+size+60||y+cy< -size-60||y+cy>h+size+60)continue
        const len=Math.max(.01,Math.hypot(dx,dy)),tx=dx/len,ty=dy/len
        g.setTransform(tx*scale,ty*scale,-ty*scale,tx*scale,(cx+x)*scale,(cy+y)*scale)
        g.globalAlpha=wet*(1-shutter)*nodes[n+3]

        const bleed=.24/scale
        g.drawImage(film,640*j/steps,0,640/steps,96,-bleed,-size*.62,len+2*bleed,size)
      }
      g.setTransform(scale,0,0,scale,cx*scale,cy*scale)
    }

    if(shutter>0){
      const band=texture(1+selected)
      if(!band)return
      for(let i=0;i<32;i++){
        const a=i*tau/32+.2*turn
        const k=unit*(.22+.035*cos(turn+i*.3927))
        const b=unit*(.006+.019*(1-shutter))
        g.setTransform(cos(a)*scale,sin(a)*scale,-sin(a)*scale,cos(a)*scale,cx*scale,cy*scale)
        g.globalAlpha=shutter
        g.beginPath()
        g.lineTo(k,0)
        g.lineTo(k+unit*.046,-b*.62)
        g.lineTo(k+unit*.078,0)
        g.lineTo(k+unit*.042,b*.41)
        g.fillStyle=i%6===0?'#0d3acd':'#191919'
        g.fill()
        g.drawImage(i%6===0?texture(0):band,i*20,0,20,96,k,-b,.072*unit,2*b)
      }
    }
  }
  return {draw,dispose(){cache.clear();canvas.width=canvas.height=1}}
}

function timing(p,reduced){
  const beat=clamp((p-.11)/.16,0,3.999999)
  const index=Math.floor(beat), u=beat-index
  const open=fade(.38,.59,u)*(1-fade(.83,1,u))
  const cut=fade(.745,.788,p), reveal=fade(.791,.861,p)
  if(reduced)return {index,u:.3,open:Number(open>.5),cut:Number(p>=.8),reveal:Number(p>=.8)}
  return {index,u,open,cut,reveal}
}

export function mount(root,plan,api,def) {
  const {items}=materials(plan), {signal}=api
  const q=sel=>root.querySelector(sel), all=sel=>[...root.querySelectorAll(sel)]
  const field=q('.vx-field'), lens=q('.vx-lens'), object=q('.vx-object')
  const frames=all('.vx-still'), leaves=all('.vx-leaf'), entries=all('.vx-entry')
  const bar=q('.vx-cut'), [left,right]=all('.vx-cut i'), middle=q('.vx-cut span')
  const rail=q('.vx-rail'), orbit=q('.vx-orbit'), cap=q('.vx-caption'), stories=all('.vx-stories article')
  const head=q('.vx-head'), toggle=q('.vx-head button'), label=q('.vx-head button span')
  const [prev,next]=all('.vx-steps button'), counter=q('.vx-steps output')
  const atlas=q('.vx-atlas'), groups=all('.vx-group'), pan=q('.vx-pan'), paper=q('.vx-paper')
  const canvas=q('.vx-ink'), ink=brush(canvas,all('.vx-frame'))
  const listen=(el,event,fn)=>on(el,event,fn,signal)
  const move=(x,y)=>`translate3d(${x}px,${y}px,0)`
  let selected=-1, hover=-1, overAt=0, current=0, enlarged=false, fromSide=1
  let preview=-1, archive=false, drag=null, blockClick=false, disposed=false
  let dx=0,dy=0,px=0,py=0,limitX=0,limitY=0, zoom=0
  let w=0,h=0,cy=0,mobile=false,room=0,barH=0,land=0,lastW,lastH,dirty=true
  const reset=()=>{dx=dy=0}
  function cancelDrag(){
    const id=drag?.id
    drag=null
    if(id!=null&&atlas.hasPointerCapture(id))atlas.releasePointerCapture(id)
    atlas.classList.remove('vx-moving')
  }
  function seek(p){
    hover=preview=-1
    zoom=0
    cancelDrag()
    reset()
    api.go(p)
  }
  for(const button of [...entries,...leaves,...groups]){
    const i=Number(button.dataset.vx)
    if(!button.classList.contains('vx-group')){
      listen(button,'pointerenter',e=>{
        if(e.pointerType==='mouse'&&!archive&&!enlarged){
          if(selected===i&&current>=.145&&preview<0)return
          if(preview!==i)zoom=0
          hover=preview=i
          overAt=current
          fromSide=e.clientX<w*.5?-1:1
        }
      })
      listen(button,'pointerleave',()=>{if(hover===i)hover=-1})
    }
    listen(button,'click',e=>{
      if(blockClick&&e.detail&&archive)return
      seek(still(i))
    })
  }
  listen(lens,'click',()=>seek(enlarged?still(selected)-.066:still(selected)))
  listen(toggle,'click',()=>seek(archive?overview:spread))
  listen(prev,'click',()=>seek(still((selected+items.length-1)%items.length)))
  listen(next,'click',()=>seek(still((selected+1)%items.length)))
  listen(q('.vx-pan button'),'click',reset)
  listen(atlas,'pointerdown',e=>{
    if(!archive||!e.isPrimary||e.button!==0)return
    blockClick=false
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx,dy}
  })
  listen(atlas,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const x=e.clientX-drag.x, y=e.clientY-drag.y
    if(!blockClick){
      if(Math.hypot(x,y)<6)return
      blockClick=true
      atlas.setPointerCapture(e.pointerId)
      atlas.classList.add('vx-moving')
    }
    dx=clamp(drag.dx+x,-limitX,limitX)
    dy=clamp(drag.dy+y,-limitY,limitY)
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture','pointerleave'])
    listen(atlas,event,e=>{if(drag?.id===e.pointerId)cancelDrag()})

  function resize(){
    dirty=true
    cancelDrag()
  }
  function measure(s){
    w=field.clientWidth||s.w
    h=field.clientHeight||s.h
    lastW=s.w;lastH=s.h
    mobile=rail.clientHeight>0
    const top=head.offsetTop+head.offsetHeight
    const low=h-cap.offsetHeight-(mobile?rail.clientHeight:0)
    cy=clamp((top+low)*.5,h*.32,h*.49)
    room=Math.max(low-top,h*.26)
    barH=bar.offsetHeight
    land=h-top-pan.offsetHeight
    rail.style.setProperty('--vx-foot',cap.offsetHeight+'px')
    limitX=w*(mobile ? .58:.35)
    limitY=h*(mobile ? .57:.36)
    dx=clamp(dx,-limitX,limitX);dy=clamp(dy,-limitY,limitY)
    dirty=false
  }
  function choose(i,full,showArchive){
    if(selected!==i||enlarged!==full)lens.setAttribute('aria-label',(full?'待填':'待填')+items[i].name)
    if(selected!==i){
      selected=i
      counter.textContent=ns(i+1)+' / '+ns(items.length)
      entries.forEach((entry,k)=>{
        entry.setAttribute('aria-pressed',String(i===k))
        stories[k].setAttribute('aria-hidden',String(i!==k))
        stories[k].classList.toggle('vx-current',i===k)
        frames[k].style.zIndex=i===k?'2':'1'
      })
    }
    if(archive!==showArchive){
      archive=showArchive
      label.textContent=archive?'待填':'待填'
      field.classList.toggle('vx-browsing',archive)
      atlas.inert=pan.inert=!archive
      if(!archive){cancelDrag();reset();px=py=0}
    }
    enlarged=full
  }

  function prints(s,reveal,x,y){
    const drift=s.reduced?0:1-fade(.858,spread,s.p)
    const amount=s.reduced ? 1 : drag ? .7 : 1-Math.exp(-s.dt*11)
    px=lerp(px,dx,amount)
    py=lerp(py,dy,amount)
    const z=1+drift*.51
    const center=h*.5
    const bw=mobile?Math.min(.636*w,land*.47):Math.min(w*.37,land*.745)
    const spanX=mobile?w*.142:w*.232
    const spanY=mobile?land*.234:land*.235
    const tx=px+(s.reduced?0:x*w*.023)+drift*w*.115
    const ty=py+(s.reduced?0:y*h*(mobile ? .009:.022))-drift*h*.089
    paper.style.backgroundPositionX=(tx*.32)+'px'
    atlas.style.setProperty('--vx-print',bw+'px')
    atlas.style.setProperty('--vx-fill',reveal)
    for(let i=0;i<groups.length;i++){
      const gx=mobile?[-1,.92,-.84,1][i]:[-1.1,.91,-.89,1.03][i]
      const gy=mobile?[-1.52,-.5,.52,1.53][i]:[-1.12,-.89,.92,1.09][i]
      const sx=w*.5+tx+gx*spanX*z, sy=center+ty+gy*spanY*z
      groups[i].style.transform=move(sx,sy)+' translate(-50%,-50%) scale('+z+')'
    }
  }

  function frame(s){
    if(disposed||!s.view){
      if(drag)cancelDrag()
      hover=preview=-1
      zoom=0
      return
    }
    if(dirty||lastW!==s.w||lastH!==s.h)measure(s)
    const {p,reduced}=s
    const {index,u,open,cut,reveal}=timing(p,reduced)
    current=p
    if(Math.abs(p-overAt)>.009||open>.1||cut>0||!s.active){
      hover=preview=-1
      zoom=0
    }
    const decay=reduced?1:1-Math.exp(-s.dt*16)
    zoom=lerp(zoom,hover<0?0:1,decay)
    if(hover<0&&zoom<.002)preview=-1
    const i=hover<0?index:hover
    choose(i,open>.62,reveal>.44)
    const t=reduced?0:s.t, x=reduced?0:s.x, y=reduced?0:s.y
    const velocity=reduced?0:clamp(s.vel??s.v??0,-3,3)
    const opacity=reduced?1-cut:1-fade(.748,.779,p)
    cap.style.opacity=opacity
    cap.inert=opacity<.52
    const white=1-fade(.04,.72,open)
    const buttons=white*opacity
    rail.style.opacity=orbit.style.opacity=buttons
    rail.inert=orbit.inert=buttons<.6
    lens.inert=opacity<.5
    field.classList.toggle('vx-full',open>.68)
    atlas.style.opacity=paper.style.opacity=reduced?cut:fade(.747,.782,p)
    pan.style.opacity=reveal
    if(p>.746)prints(s,reveal,x,y)
    const turning=fade(.776,.829,p)
    const split=fade(.795,.855,p)
    const angle=7*sin(turning*Math.PI*.75)
    const axis=lerp(cy,h*.5,cut)
    const offset=(mobile ? .11:.075)*h*turning+split*split*h*.65
    const push=(mobile ? .24:.112)*w*cut-.19*w*turning
    bar.style.opacity=(reduced?1-cut:fade(.012,.062,p)*(1-reveal))*white
    bar.style.top=axis+'px'
    left.style.transform=move(-push,-offset)+` rotate(${angle}deg)`
    right.style.transform=move(push,offset)+` rotate(${angle}deg)`
    middle.style.opacity=cut*(1-turning)
    middle.style.transform=`rotate(${-18*(1-cut)+32*turning}deg)`
    canvas.style.opacity=1-reveal
    lens.style.opacity=opacity
    if(reveal===1)return

    const gather=reduced?1:fade(.005,.102,p)
    const enter=reduced?1:fade(0,.24,u)
    const exit=reduced?0:fade(.87,1,u)
    const pulse=sin(Math.PI*enter)+sin(Math.PI*exit)
    const unit=Math.min(w*(mobile ? .93:.68),h*(mobile ? .59:1.04))
    const cx=w*.5+x*unit*.027
    const turn=reduced ? .9:p*13.2+.135*t+.25*x+velocity*.054
    if(open<1)ink.draw({
      w,h,cx,cy:axis+y*unit*.022,unit:unit*(.75+.27*gather+.18*pulse+.39*open),
      turn,tilt:y,wet:gather,shutter:cut,selected:i,mobile
    })
    const gap=clamp(h*.064,barH*1.08,Math.min(room*.148,barH*1.86))
    const seat=index-(index>0?(1-enter)*.5:0)+(index<items.length-1?exit*.5:0)
    for(let j=0;j<items.length;j++){
      const delta=j-seat
      const row=entries[j]
      row.classList.toggle('vx-index',j===index)
      if(!mobile){
        row.style.top=(cy+delta*gap)+'px'
        row.style.setProperty('--vx-bow',(Math.pow(Math.abs(delta),1.7)*1.22)+'%')
      }else row.style.top=''
      const a=(j%2?1:-1), b=j<2?-1:1
      const disperse=fade(.008+j*.01,.107+j*.008,p)
      const r=reduced?1:.37+.63*disperse+.083*sin(t*.47+j*2+p*22)+.16*pulse
      const lx=w*(.5+a*(mobile ? .34:(j===2 ? .25:.28))*r)+x*w*.027
      const ly=cy+b*room*(.332+.043*cos(p*11+t*.37+j))*r+y*room*.043
      const leaf=leaves[j]
      leaf.style.transform=move(lx,ly)+` translate(-50%,-50%) rotate(${reduced?0:a*(3+sin(j+t*.36+p*12)*5)}deg) scale(${.64+.36*r})`
      leaf.style.opacity=(reduced?1:disperse)*(1-open)
      leaf.inert=!reduced&&disperse<.35
    }
    const model=(reduced?Number(p<.11):1-fade(.109,.14,p))
    const compact=Math.min(w*(mobile ? .56:.268),room*(mobile?1.05:.69))
    const size=compact*(1+.21*model*(1-zoom)+.14*zoom)
    const focusY=cy+y*unit*.018+(reduced?0:sin(t*.86)*unit*.006)

    const bias=[.21,-.12,-.24,.17][index]*sin(Math.PI*open)
    const across=clamp(open+bias), down=clamp(open-bias)
    const lw=lerp(size,w,across), lh=lerp(size*.595,h,down)
    lens.style.width=lw+'px'
    lens.style.height=lh+'px'
    lens.style.transform=move(lerp(cx,w*.5,across)-lw*.5,lerp(focusY,h*.5,down)-lh*.5)+
      ` rotate(${(1-open)*(x*1.45+velocity*.26)}deg)`
    object.style.opacity=model*(1-zoom)
    object.style.transform=`rotate(${reduced?0:-9+gather*8+y*6}deg) scale(${.8+.2*model})`

    for(let j=0;j<frames.length;j++){
      const print=frames[j]
      const currentFrame=j===index, picked=j===preview
      const route=(1-enter-exit)*(j%2?1:-1)
      const drift=picked?(1-zoom)*fromSide:route
      const amount=currentFrame?(1-model)*(1-exit):0
      print.style.opacity=picked?zoom:amount*(1-zoom)
      print.style.transform=drift&&!reduced?
        move(drift*w*.46,-Math.abs(drift)*room*.115)+` rotate(${drift*11}deg)`:'none'
    }
    lens.style.setProperty('--vx-fx',(x*1.5)+'%')
    lens.style.setProperty('--vx-fy',(y*1.5)+'%')
  }
  function dispose(){
    if(disposed)return
    disposed=true
    cancelDrag()
    ink.dispose()
  }
  signal.addEventListener('abort',dispose,{once:true})
  return {frame,resize,dispose}
}
