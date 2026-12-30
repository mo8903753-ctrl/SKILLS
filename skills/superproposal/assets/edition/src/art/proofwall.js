import {mediaPath,ns} from '../core/ui.js'

import {data} from '../data.js'

export const wallItems=data.wall
const labels={all:'全部',offer:'首发',feature:'功能',scene:'场景',detail:'细节',film:'视频'}
const groups=Object.fromEntries(Object.entries(labels).filter(([key])=>key==='all'||wallItems.some(a=>a.group===key)))
const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}
const escapeText=value=>String(value).replace(/[&<>"']/g,c=>entities[c])
export const wallLead=wallItems[0]
const hero=0
const path=file=>typeof window==='undefined'?file:mediaPath(file)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const landing=.72
export function markup(p){
  return `<div class="pw-wall">
    <div class="pw-head" aria-hidden="true">${escapeText(data.product)} <span>${escapeText(data.heading)}</span></div>
    <div class="pw-stage"><div class="pw-grid" role="group" aria-label="产品与广告素材">
      ${wallItems.map((a,i)=>`<button type="button" data-wall-item="${i}" data-kind="${escapeText(a.group)}" style="--pw-color:${escapeText(a.color)};--pw-pos:${escapeText(a.position)}" aria-label="${ns(i+1)} · ${escapeText(a.title)}，${escapeText(a.source)}" aria-haspopup="dialog">
        <img draggable="false" alt="" decoding="async" loading="lazy" src="${escapeText(path(a.photo))}">
        ${a.film?'<span class="pw-play" aria-hidden="true">▶</span>':''}</button>`).join('')}
    </div></div>
    <div class="pw-bar">
      <h2>广告素材 <output aria-live="polite">${wallItems.length}</output></h2>
      <nav class="pw-layout" aria-label="画幅与排列">${[['full','满版'],['square','1:1'],['wide','16:9'],['fold','折页']].map(([key,text],i)=>`<button data-layout="${key}" aria-pressed="${i===1}" type="button">${text}</button>`).join('')}</nav>
      <div role="group" aria-label="按类别查看">${Object.entries(groups).map(([k,v])=>`<button type="button" data-wall-filter="${k}" aria-pressed="${k==='all'}">${v}</button>`).join('')}</div>
    </div>
    <dialog class="pw-view" aria-labelledby="pw-title" data-native>
      <div class="pw-tools"><span></span><button type="button" data-wall-close autofocus aria-label="关闭">×</button></div>
      <div class="pw-media"></div>
      <div class="pw-flight" aria-hidden="true" hidden></div>
      <div class="pw-caption"><button type="button" data-wall-step="-1" aria-label="上一件素材">←</button>
      <div aria-live="polite" aria-atomic="true"><h3 id="pw-title"></h3><p></p></div>
      <button type="button" data-wall-step="1" aria-label="下一件素材">→</button></div>
    </dialog>
  </div>`
}

export function mount(root,p,api){
  const wall=root.querySelector('.pw-wall')
  const find=s=>wall.querySelector(s)
  const grid=find('.pw-grid'),stage=find('.pw-stage'),dialog=find('dialog'),media=find('.pw-media'),flight=find('.pw-flight')
  const tiles=[...grid.children],filters=[...wall.querySelectorAll('[data-wall-filter]')]
  const ctrl=new AbortController()
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:ctrl.signal})
  let visible=tiles.map((_,i)=>i),current=0,cols=1,filter='all',drag=null,blockClick=false
  let locked=false,reduced=false,last=-1,still=0,progress=0,forced=false,painted='',active=false
  let aperture=[.75,.5],viewerMotion,closing=false,geometry
  const modes=[...wall.querySelectorAll('[data-layout]')]
  let layout='square'
  function resize(){
    const w=stage.clientWidth||1,h=stage.clientHeight||1
    const narrow=wall.clientWidth/wall.clientHeight<.9
    const n=visible.length
    cols=Math.max(1,Math.min(n,Math.round(Math.sqrt(n*(narrow ? .43 : 1.5)))))
    const ratio=layout==='square'?1:layout==='wide'?16/9:0
    if(ratio){
      // Maximise usable area for arbitrary category sizes, including primes.
      const fit=c=>Math.min(w*.976/c,h*.972*ratio/Math.ceil(n/c))
      cols=1
      for(let c=2;c<=n;c++){
        if(filter==='all'&&n%c)continue
        if(fit(c)>fit(cols)||fit(c)===fit(cols)&&n%c===0)cols=c
      }
      const width=fit(cols)*cols
      grid.style.width=width+'px';grid.style.height=fit(cols)*Math.ceil(n/cols)/ratio+'px'
      grid.style.margin='auto';grid.style.inset='0';grid.style.gap='0'
    }else for(const k of ['width','height','margin','inset','gap'])grid.style.removeProperty(k)
    grid.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))'
    grid.style.gridTemplateRows='repeat('+Math.ceil(visible.length/cols)+',minmax(0,1fr))'
    stage.style.perspective=Math.max(w,h)*1.65+'px'
    geometry={w:grid.clientWidth||w,h:grid.clientHeight||h,stageW:w,stageH:h,top:stage.offsetTop,wallHeight:wall.clientHeight}
    painted=''
  }
  function paint(q,x=0,y=0){
    if(reduced||filter!=='all'||forced)q=1
    const key=q===1?'flat':[q,x,y].map(a=>a.toFixed(4)).join('/')
    if(key===painted)return
    painted=key
    wall.toggleAttribute('data-overview',q===1)
    if(q===1){
      grid.style.transform=''
      grid.style.transformStyle=''
      for(const tile of tiles)tile.style.transform=''
      for(const key of ['width','height','z-index'])tiles[hero].style.removeProperty(key)
      return
    }
    const rows=tiles.length/cols,c=hero%cols,r=Math.floor(hero/cols)
    const {w,h,top,wallHeight}=geometry,tw=w/cols,th=h/rows
    const srcW=Math.min(w*(aperture[0]===.5?.62:.274),wallHeight*(aperture[0]===.5?.27:.438))
    const srcH=srcW*4/3
    const srcX=aperture[0]*w-(geometry.stageW-w)/2,srcY=aperture[1]*wallHeight-top-(geometry.stageH-h)/2
    const dx=srcX-tw*(c+.5),dy=srcY-th*(r+.5)
    grid.style.transformStyle='flat'
    // The lead image has a changing crop at its native aspect, not a stretched
    // screenshot. The remaining prints fan away from that exact focal point.
    const flow=ease((q-.275)/.715),wave=Math.sin(Math.PI*flow)
    const spread=ease(q/.88)
    // A shared camera tilts the contact sheet. Stacking the prints on
    // this plane prevents intersecting CSS 3D faces on slow reverse scrolls.
    grid.style.transform=`rotateX(${wave*(10-y*6)}deg) rotateY(${wave*(-13+x*7)}deg) rotateZ(${wave*-4}deg)`
    for(let i=0;i<tiles.length;i++){
      const tile=tiles[i],col=i%cols,row=Math.floor(i/cols)
      if(i===hero){
        const u=srcW+(tw-srcW)*flow+wave*tw*.09
        const v=srcH+(th-srcH)*flow+wave*th*.11
        tile.style.width=u+'px';tile.style.height=v+'px';tile.style.zIndex=3
        const tx=(1-flow)*dx+(tw-u)/2+x*wave*tw*.19,ty=(1-flow)*dy+(th-v)/2
        tile.style.transform=`translate3d(${tx}px,${ty}px,0) rotateZ(${-7.7*(1-flow)}deg) rotateY(${wave*(12+x*7)}deg)`
      }else{
        const side=col%2?1:-1,fan=Math.sin(Math.PI*spread)
        const tx=(srcX-(col+.5)*tw)*(1-spread)
        const ty=(srcY-(row+.5)*th)*(1-spread)
        const tilt=side*fan*24
        const size=.34+.66*spread
        tile.style.transform=`translate3d(${tx}px,${ty}px,0) perspective(${w+h}px) rotateY(${tilt}deg) rotateX(${-8*fan}deg) scale(${size})`
      }
    }
  }
  function settle(){forced=true;progress=1;paint(1)}
  function select(k,animate=true,nextLayout=layout){
    if(k===filter&&nextLayout===layout)return
    release()
    const before=new Map(),launch=animate&&!reduced&&active
    if(launch)for(const tile of tiles){
      if(!tile.hidden)before.set(tile,tile.getBoundingClientRect())
      tile.getAnimations().forEach(motion=>motion.cancel())
    }
    filter=k;layout=nextLayout;wall.dataset.layout=layout
    modes.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.layout===layout)))
    wall.dataset.show=k
    visible=[]
    tiles.forEach((tile,i)=>{
      tile.hidden=k!=='all'&&wallItems[i].group!==k
      if(!tile.hidden)visible.push(i)
    })
    filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.wallFilter===k)))
    find('output').textContent=ns(visible.length)
    resize();settle()
    if(launch){
      const coords=visible.map(n=>tiles[n].getBoundingClientRect())
      visible.forEach((n,i)=>{
        const tile=tiles[n],r=coords[i],old=before.get(tile)
        if(!r.width||!r.height||!tile.animate)return
        const scale=old?Math.min(old.width/r.width,old.height/r.height):.82
        const dx=old?old.left+old.width/2-r.left-r.width/2:0
        const dy=old?old.top+old.height/2-r.top-r.height/2:r.height*.12
        tile.animate([
          {transform:`translate3d(${dx}px,${dy}px,0) rotateY(${i%2?15:-15}deg) scale(${scale})`,opacity:old ? .94 : 0},
          {transform:'none',opacity:1}
        ],{duration:520,delay:(i%cols)*20+Math.floor(i/cols)*14,easing:'cubic-bezier(.18,.74,.23,1)',fill:'backwards'})
      })
    }
  }
  function clearMedia(){
    const video=media.querySelector('video')
    if(video){video.pause();video.removeAttribute('src');video.load()}
    media.replaceChildren()
  }
  function stopFlight(){
    viewerMotion?.cancel()
    viewerMotion=null
    flight.hidden=true
    flight.replaceChildren()
    dialog.removeAttribute('data-flight')
    dialog.removeAttribute('data-returning')
  }
  function box({left,top,width,height}){
    return {left:left+'px',top:top+'px',width:width+'px',height:height+'px'}
  }
  function mediaBox(rect,img,thumbnail){
    const style=getComputedStyle(img)
    const fit=thumbnail?style.objectFit:'contain'
    const [x,y]=thumbnail?style.objectPosition.split(' ').map(v=>parseFloat(v)/100):[.5,.5]
    const pad=key=>thumbnail?(parseFloat(style[key])||0):0
    const l=pad('paddingLeft'),t=pad('paddingTop')
    const w=Math.max(1,rect.width-l-pad('paddingRight'))
    const h=Math.max(1,rect.height-t-pad('paddingBottom'))
    const scale=Math[fit==='cover'?'max':'min'](w/img.naturalWidth,h/img.naturalHeight)
    const width=scale*img.naturalWidth,height=scale*img.naturalHeight
    return box({left:l+(w-width)*(x??.5),top:t+(h-height)*(y??.5),width,height})
  }
  function fly(from,to,returning,done){
    const img=tiles[current].querySelector('img')
    if(reduced||!flight.animate||!img.naturalWidth||!from.width||!to.width){done();return}
    const poster=img.cloneNode()
    poster.removeAttribute('loading')
    flight.replaceChildren(poster)
    flight.style.backgroundColor=wallItems[current].color
    flight.hidden=false
    dialog.toggleAttribute('data-flight',true)
    dialog.toggleAttribute('data-returning',returning)
    const timing={duration:returning?280:360,easing:'cubic-bezier(.22,.7,.18,1)',fill:'both'}
    poster.animate([mediaBox(from,img,!returning),mediaBox(to,img,returning)],timing)
    viewerMotion=flight.animate([box(from),box(to)],timing)
    viewerMotion.onfinish=()=>{stopFlight();done()}
  }
  function show(i){
    if(closing)return
    stopFlight()
    release()
    const a=wallItems[i],opening=!dialog.open
    current=i
    clearMedia()
    const el=document.createElement(a.film?'video':'img')
    if(a.film){
      el.controls=true;el.playsInline=true;el.poster=path(a.photo);el.muted=true
      el.setAttribute('aria-label',a.title)
    }else{
      el.alt=a.title;el.draggable=false;el.style.touchAction='pan-y pinch-zoom'
    }
    el.src=path(a.film||a.photo)
    media.style.backgroundColor=a.color
    media.append(el)
    find('.pw-tools span').textContent=ns(visible.indexOf(i)+1)+' / '+ns(visible.length)+'　'+a.source
    find('h3').textContent=a.title
    find('.pw-caption p').textContent=a.note
    const play=()=>{if(a.film&&!reduced)el.play()?.catch(()=>{})}
    if(opening){
      const tile=tiles[i]
      const origin=tile.getBoundingClientRect()
      settle()
      tile.getAnimations().forEach(motion=>motion.cancel())
      dialog.showModal();api.lock(true);locked=true
      fly(origin,media.getBoundingClientRect(),false,play)
    }else play()
  }
  function step(by){show(visible[(visible.indexOf(current)+by+visible.length)%visible.length])}
  function finishClose(restore){
    stopFlight()
    closing=false
    if(dialog.open)dialog.close()
    if(!locked)return
    locked=false;clearMedia();api.lock(false)
    if(restore)tiles[current].focus({preventScroll:true})
  }
  function close(restore=true){
    release()
    if(!restore||!dialog.open||reduced){finishClose(restore);return}
    if(closing)return
    closing=true
    const from=flight.hidden?media.getBoundingClientRect():flight.getBoundingClientRect()
    stopFlight()
    media.querySelector('video')?.pause()
    fly(from,tiles[current].getBoundingClientRect(),true,()=>finishClose(restore))
  }
  on(dialog,'cancel',e=>{e.preventDefault();if(e.isTrusted)close();else finishClose(false)})
  on(dialog,'close',()=>{if(!dialog.open)close()})
  on(dialog,'keydown',e=>{
    if(e.target.tagName==='VIDEO'||e.altKey||e.ctrlKey||e.metaKey)return
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
  })
  function release(cancel=true){
    const d=drag
    if(!d)return
    drag=null
    d.events.abort()
    if(d.target.hasPointerCapture?.(d.id))d.target.releasePointerCapture(d.id)
    if(d.viewer){
      if(!cancel&&d.moved&&Math.abs(d.dx)>Math.max(40,Math.abs(d.dy)*1.5)&&dialog.open)step(Math.sign(d.dx))
      return
    }
    blockClick=cancel||d.moved
    if(!d.moved)return
    if(cancel){
      progress=d.start;forced=d.forced
      paint(progress)
    }else still=.25
  }
  function begin(e,viewer){
    if(!e.isPrimary||e.button!==0||drag)return
    if(viewer&&e.target.tagName!=='IMG')return
    if(!viewer)blockClick=false
    const d=drag={viewer,id:e.pointerId,target:e.target,x:e.clientX,y:e.clientY,
      start:progress,forced,moved:false,events:new AbortController()}
    const watch=(el,type,fn)=>el.addEventListener(type,fn,{capture:true,signal:d.events.signal})
    const cancel=()=>release()
    function update(ev){
      if(ev.pointerId!==d.id||drag!==d)return
      const up=ev.type==='pointerup'
      if(up?ev.button!==0:ev.pointerType==='mouse'&&!(ev.buttons&1))return cancel()
      d.dx=d.x-ev.clientX;d.dy=d.y-ev.clientY
      const ax=Math.abs(d.dx),ay=Math.abs(d.dy)
      if(!d.moved&&Math.max(ax,ay)>=10){
        if(ax<=ay*1.35||!viewer&&(reduced||filter!=='all'))return cancel()
        d.moved=true
      }
      if(d.moved&&!viewer){
        forced=false
        progress=clamp(d.start+d.dx/Math.max(1,stage.clientWidth*.55))
        if(up)paint(progress)
      }
      if(up)release(false)
    }
    watch(window,'pointermove',update)
    watch(window,'pointerup',update)
    watch(window,'pointercancel',ev=>{if(ev.pointerId===d.id)cancel()})
    watch(d.target,'lostpointercapture',ev=>{if(ev.pointerId===d.id)cancel()})
    watch(window,'blur',ev=>{if(ev.target===window)cancel()})
    watch(document,'visibilitychange',()=>{if(document.hidden)cancel()})
    if(d.target.isConnected)d.target.setPointerCapture?.(d.id)
  }
  stage.style.touchAction='pan-y pinch-zoom'
  on(stage,'pointerdown',e=>begin(e,false))
  on(media,'pointerdown',e=>begin(e,true))
  on(find('[data-wall-close]'),'click',()=>close())
  for(const b of dialog.querySelectorAll('[data-wall-step]'))on(b,'click',()=>step(+b.dataset.wallStep))
  for(const b of modes)on(b,'click',()=>select(filter,true,b.dataset.layout))
  for(const b of filters)on(b,'click',()=>select(b.dataset.wallFilter))
  on(grid,'click',e=>{
    const b=e.target.closest('[data-wall-item]')
    if(b&&(e.detail===0||!blockClick))show(+b.dataset.wallItem)
  })
  on(grid,'focusin',e=>{if(e.target.matches(':focus-visible'))settle()})
  on(grid,'keydown',e=>{
    const diff={ArrowLeft:-1,ArrowRight:1,ArrowDown:cols,ArrowUp:-cols}[e.key]
    if(!diff||e.altKey||e.ctrlKey||e.metaKey)return
    e.preventDefault();settle()
    const pos=visible.indexOf(+e.target.dataset.wallItem)
    tiles[visible[(pos+diff+visible.length)%visible.length]].focus({preventScroll:true})
  })
  function frame({p,x=0,y=0,dt=.016,reduced:quiet,active:inside,view,origin=aperture}){
    aperture=origin
    if(quiet&&!reduced&&viewerMotion){
      if(closing)finishClose(true)
      else stopFlight()
    }
    reduced=!!quiet
    if(view===0){
      release()
      if(dialog.open)finishClose(false)
      if(filter!=='all'||layout!=='square')select('all',false,'square')
      forced=false;last=-1;active=false;still=0
      return
    }
    if(drag?.moved&&!drag.viewer){
      if(reduced)release()
      else{paint(progress);return}
    }
    const moved=Math.abs(last-p)>.0001
    // Carry an idle reveal forward. On reversal, unwind it over the
    // remaining scroll distance instead of cutting back to the hero.
    const target=clamp(p/landing)
    if(last<0||!inside){
      still=0;progress=target
      if(!inside)forced=false
    }else if(moved){
      still=0
      if(p<last){
        forced=false
        progress=Math.max(target,progress*clamp(p/Math.min(last,landing)))
      }else progress=Math.max(progress,target)
    }else if(active){
      still+=dt
      if(still>.24)progress=clamp(progress+dt*1.12)
    }
    active=inside;last=p
    if(reduced||forced||filter!=='all')progress=1
    paint(progress,x,y)
  }
  resize()
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null
  observer?.observe(stage)
  function dispose(){ctrl.abort();observer?.disconnect();close(false)}
  if(api.signal?.aborted)dispose()
  else api.signal?.addEventListener('abort',dispose,{once:true,signal:ctrl.signal})
  return {resize,frame,dispose}
}
