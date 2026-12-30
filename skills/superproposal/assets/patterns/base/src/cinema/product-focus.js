import {asset,clamp,fade,lerp,mediaPath,ns,on,photo,source} from '../core/ui.js'
import {productDetails} from '../product/details.js'
import {projection} from './projection.js'
import {studioMap} from './flight.js'
import {framingPoints} from '../model/outline.js'

function footage({id,film,alt,x,y}){
  const still=photo(id,film?'':alt,'pf-poster')
  const video=film?`<video muted playsinline loop preload="none" data-off="1" data-film="${mediaPath('assets/film/'+id+'.mp4')}" data-poster="${mediaPath('assets/photo/'+id+'.webp')}" aria-label="${alt}"></video>`:''
  return `<div class="pf-shot" style="--pf-focal:${x}% ${y}%">${still}${video}</div>`
}

function crop({id,alt,box:[x,y,w,h],ratio}){
  return `<span class="pf-crop" style="--pf-ratio:${ratio};aspect-ratio:var(--pf-ratio)">
    ${photo(id,alt,'',`style="width:${100/w}%;height:${100/h}%;left:${-100*x/w}%;top:${-100*y/h}%"`)}
  </span>`
}

function proof({route,app}){
  if(route)return `<div class="pf-route">
    ${asset(route.file,route.title)}
    <div><span>${route.title}</span><div role="group" aria-label="待填">
      ${route.cues.map(([title],i)=>`<button type="button" data-cue="${i}" aria-pressed="false">${title}</button>`).join('')}
    </div></div>
  </div>`
  if(app)return `<button type="button" class="pf-zoom" aria-expanded="false">
    ${crop(app.preview)}${crop(app.compact)}<span>${app.label}<strong>${app.caption}</strong><u>待填</u></span>
  </button>`
  return ''
}

export function markup(plan,def){
  const d=productDetails(plan,def)
  return `<div class="pf-stage">
    <div class="pf-heading"><span>${d.name}</span>${source(d.source,'待填')}</div>
    <div class="pf-index" role="group" aria-label="待填">
      ${d.scenes.map((s,i)=>`<button type="button" aria-pressed="${i===0}">${s.title}</button>`).join('')}
    </div>
    <div class="pf-copy" aria-live="polite" aria-atomic="true">
      ${d.scenes.map((s,i)=>`<article${i?' inert aria-hidden="true"':''}><div class="pf-number">待填${ns(i+1)} / ${ns(d.scenes.length)}　·　${s.label}</div><h2>${s.title}</h2><h3>${s.benefit}</h3><p>${s.body}</p>${proof(s)}</article>`).join('')}
    </div>
    <div class="pf-screen">
      <div class="life-studio pf-studio" inert>
        <div class="pf-shade"></div>
        <div class="pf-instrument" aria-hidden="true">
          <div class="pf-measure"><strong></strong><span></span></div>
          <svg width="100%" height="100%"><path fill="none" stroke="currentColor" stroke-width="1.35"/><circle r="5" fill="#fff" stroke="currentColor" stroke-width="3"/></svg>
        </div>
        ${d.stills.map((id,i)=>photo(id,'','pf-still',i?'hidden':'')).join('')}
        <canvas aria-hidden="true"></canvas>
        <button type="button" class="pf-turn" aria-label="${d.name} ${d.category}，待填"></button>
      </div>
      ${d.scenes.map((s,i)=>`<figure class="pf-film" ${i?'hidden':''}>${s.media.map(footage).join('')}</figure>`).join('')}
      ${d.scenes.map((s,i)=>s.app?`<div class="pf-pages" data-for="${i}" hidden>
        ${s.app.pages.map((page,j)=>`<figure hidden>
          ${crop(page)}${j===0?crop(s.app.preview)+crop(s.app.compact):''}
        </figure>`).join('')}
        <div role="group" aria-label="${d.name} App">
          ${s.app.pages.map((page,i)=>`<button type="button" data-page="${i}">${page.title}</button>`).join('')}
          <button type="button" class="pf-back">待填</button>
        </div>
      </div>`:'').join('')}
      <button type="button" class="pf-play" hidden>待填</button>
      <div class="pf-hint"><span>${d.imageCaption}</span><span class="pf-gesture" hidden>待填</span></div>
    </div>
    <div class="pf-tools">
      <div class="pf-switch" role="group" aria-label="待填">
        <button type="button" data-view="wide">待填</button>
        ${d.scenes.map((s,i)=>`<button type="button" data-view="detail" data-part="${i}">${s.part}</button>`).join('')}
        <button type="button" data-view="media">待填</button>
        <button type="button" data-view="auto" aria-pressed="true">待填</button>
      </div>
    </div>
  </div>`
}

function release(model){
  const resources=new Set()
  model?.traverse(mesh=>{
    if(!mesh.isMesh)return
    resources.add(mesh.geometry)
    for(const material of [].concat(mesh.material)){
      resources.add(material)
      for(const value of Object.values(material))if(value?.isTexture)resources.add(value)
    }
  })
  for(const item of resources)item.dispose()
}

function prepare(T,model,d,renderer){
  const box=new T.Box3().setFromObject(model,true),center=box.getCenter(new T.Vector3())
  const size=box.getSize(new T.Vector3()),unit=Math.max(size.x,size.y,size.z)
  if(!(unit>0&&Number.isFinite(unit)))throw Error('Empty model')
  const body=new T.Group()
  body.add(model)
  body.scale.setScalar(1/unit)
  body.position.copy(center).multiplyScalar(-1/unit)
  body.updateMatrixWorld(true)
  const anchors={center:new T.Vector3()},outline=[],point=new T.Vector3()

  const profile=d.profile
  const matches=profile?.aabb&&['min','max'].every(k=>profile.aabb[k].every((v,i)=>Math.abs(v-box[k].getComponent(i))<unit*1e-4))
  if(matches)for(const [key,xyz] of Object.entries(profile.anchors||{})){
    if(!Array.isArray(xyz)||xyz.length!==3)continue
    const target=new T.Vector3(...xyz)
    if(box.clone().expandByScalar(unit*1e-4).containsPoint(target))anchors[key]=target.sub(center).divideScalar(unit)
  }
  const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  const custom=!matches||profile.profile==='generic'
  let count=0
  if(!custom)model.traverse(mesh=>{if(mesh.isMesh)count++})
  body.traverse(mesh=>{
    if(!mesh.isMesh)return
    for(const material of [].concat(mesh.material)){
      for(const tex of [material.map,material.normalMap,material.emissiveMap]){
        if(tex)tex.anisotropy=anisotropy
      }
      if(matches&&material.emissiveMap&&d.accents?.[material.name]!=null)material.emissiveIntensity=d.accents[material.name]
    }
    if(custom)return
    const pos=mesh.geometry.attributes.position
    const step=Math.max(1,Math.ceil(pos.count*count/5400))
    for(let j=0;j<pos.count;j+=step){
      point.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld)
      outline.push(point.x,point.y,point.z)
    }
  })
  return {body,anchors,outline:custom?framingPoints(body,T):outline}
}

function optics(T,cam,{body,anchors,outline}){
  const aim=new T.Vector3(),point=new T.Vector3(),matrix=new T.Matrix4()
  const ray=new T.Raycaster(),ndc=new T.Vector2()
  const origin=anchors.center
  const last={aim:new T.Vector3()},start={aim:new T.Vector3()}
  let change=0,elapsed=1
  function pick(x,y){
    ray.setFromCamera(ndc.set(x*2-1,1-y*2),cam)
    return ray.intersectObject(body,true)[0]?.point
  }
  function camera(aspect,control,s){
    const {from,to,mix,yaw,pitch,zoom,hit,orbit}=control
    const a=anchors[from.anchor],b=anchors[to.anchor]
    const wa=a?from.width:0,wb=b?to.width:0
    const close=lerp(+!!wa,+!!wb,mix)*(1-orbit)
    const macro=lerp(wa||1,wb||1,mix)
    let tight=lerp(close,1,zoom)
    const x=s.reduced?0:s.x,y=s.reduced?0:s.y
    let az=lerp(from.yaw,to.yaw,mix)+yaw+x*lerp(.17,.046,tight)
    let el=clamp(lerp(from.pitch,to.pitch,mix)+pitch+y*lerp(.125,.05,tight),-1.5,1.5)
    let bank=lerp(from.roll,to.roll,mix)-x*.028
    aim.copy(a||origin).lerp(b||origin,mix).lerp(origin,orbit)
    if(hit)aim.lerp(hit,zoom)
    let span=lerp(lerp(macro,1,orbit),Math.min(.216,macro*.51),zoom)

    if(change!==control.change){
      change=control.change
      if(control.cut)elapsed=1
      else if(last.span&&control.reveal<.98){
        start.aim.copy(last.aim)
        start.az=last.az;start.el=last.el;start.bank=last.bank
        start.span=last.span;start.tight=last.tight
        elapsed=0
      }
    }
    if(s.reduced||control.reveal>=.98)elapsed=1
    if(elapsed<1){
      elapsed=Math.min(1,elapsed+s.dt/.29)
      const k=fade(0,1,elapsed)
      aim.lerp(start.aim,1-k)
      az=start.az+Math.atan2(Math.sin(az-start.az),Math.cos(az-start.az))*k
      el=lerp(start.el,el,k);bank=lerp(start.bank,bank,k)
      span=lerp(start.span,span,k);tight=lerp(start.tight,tight,k)
    }
    last.aim.copy(aim)
    last.az=az;last.el=el;last.bank=bank;last.span=span;last.tight=tight
    const distance=lerp(2.55,.78,tight)
    cam.aspect=aspect
    cam.fov=2*Math.atan(.22/aspect)*180/Math.PI
    cam.position.set(Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az))
    cam.position.multiplyScalar(distance).add(aim)
    cam.lookAt(aim)
    cam.rotateZ(bank)
    cam.updateMatrixWorld()
    cam.updateProjectionMatrix()
    let fit=1,cx=0,cy=0
    if(tight<1){
      matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
      let l=Infinity,r=-Infinity,t=-Infinity,bottom=Infinity
      for(let j=0;j<outline.length;j+=3){
        point.fromArray(outline,j).applyMatrix4(matrix)
        if(point.z>1)continue
        l=Math.min(l,point.x);r=Math.max(r,point.x)
        bottom=Math.min(bottom,point.y);t=Math.max(t,point.y)
      }
      fit=Math.min(1.92/(r-l),1.824/(t-bottom))
      cx=(l+r)*.5;cy=(t+bottom)*.5
    }
    const e=cam.projectionMatrix.elements
    const scale=lerp(fit,.44*distance/(span*Math.max(1,aspect*.57)),tight)
    e[0]*=scale;e[5]*=scale
    e[8]=cx*fit*(1-tight);e[9]=cy*fit*(1-tight)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    const anchor=anchors[control.focus]
    if(anchor){
      point.copy(anchor).project(cam)
      control.fx=clamp(.5+point.x*.5,.09,.91)
      control.fy=clamp(.5-point.y*.5,.09,.91)
    }
  }
  return {camera,pick}
}

function studio({T,renderer,GLTFLoader},node,d,control){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(24,1,.003,12)
  const env=studioMap(T)
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=1.02
  scene.environment=env
  scene.environmentIntensity=.71
  const light=(color,power,x,y,z)=>{
    const l=new T.DirectionalLight(color,power)
    l.position.set(x,y,z);scene.add(l)
    return l
  }
  const key=light(0xfffcf3,1.85,2.3,3.1,4.8)
  light(0xf3f6ff,1.2,-3.8,-3.1,2.6)
  const rim=light(0xcbdcff,2.35,-2.3,2.7,-2.8)
  scene.add(new T.HemisphereLight(0xfffdf8,0xd9e1f1,.62))
  const scan={value:-2}
  let model,lens,retired=false,ready=false
  new GLTFLoader().loadAsync(mediaPath(d.model)).then(async gltf=>{
    if(retired){release(gltf.scene);return}
    model=gltf.scene
    const data=prepare(T,model,d,renderer)
    const seen=new Set()
    model.traverse(mesh=>{
      if(!mesh.isMesh)return
      for(const mat of [].concat(mesh.material)){
        if(seen.has(mat)||!mat.isMeshStandardMaterial)continue
        seen.add(mat)
        mat.onBeforeCompile=shader=>{
          shader.uniforms.inspection=scan
          shader.vertexShader='varying vec3 studioSpace;\n'+shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n studioSpace=(modelMatrix*vec4(transformed,1.)).xyz;')
          shader.fragmentShader='varying vec3 studioSpace;uniform float inspection;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            float offset=abs(studioSpace.x + studioSpace.y*.22 - inspection);
            float rim=1.-smoothstep(.0008,.005,offset);
            float wash=1.-smoothstep(.008,.092,offset);
            outgoingLight+=vec3(.045,.27,.73)*wash + vec3(.36,.81,1.)*rim;
            #include <opaque_fragment>
          `)
        }
      }
    })
    scene.add(data.body)
    lens=optics(T,cam,data)
    cam.position.set(0,-1.8,1.8);cam.lookAt(0,0,0)
    try{await renderer.compileAsync?.(scene,cam)}catch{}
    if(!retired)ready=true
  }).catch(()=>{if(!retired)node.classList.add('s-fallback')})
  return {
    resize(w,h){control.aspect=w/h},
    render(s){
      if(!ready||retired||!s.view||control.reveal===1)return false
      lens.camera(control.aspect,control,s)
      scan.value=s.reduced?-2:control.scan
      control.cut=false
      key.position.x=2.3+(s.reduced?0:s.x*.78)
      rim.position.z=-2.8+Math.sin(cam.rotation.y)*.73
      renderer.render(scene,cam)
      if(!control.pick){
        control.pick=lens.pick
        node.classList.remove('s-fallback')
        node.classList.add('s-ready')
      }
      return true
    },
    dispose(){
      retired=true
      control.pick=null
      node.classList.remove('s-ready')
      release(model);env.dispose();scene.clear()
    }
  }
}

function direct(control,path,p,pose){
  if(pose){
    control.from=control.to=pose
    control.mix=0
    return
  }
  let i=1
  while(i<path.length-1&&p>path[i].at)i++
  control.from=path[i-1];control.to=path[i]
  control.mix=fade(control.from.at,control.to.at,p)
}

export function mount(root,plan,api,def){
  const d=productDetails(plan,def),el=root.querySelector('.pf-stage')
  const one=s=>el.querySelector(s),all=s=>Array.from(el.querySelectorAll(s))
  const node=one('.pf-studio'),canvas=one('canvas'),turn=one('.pf-turn')
  const stills=all('.pf-still'),tabs=all('.pf-index button'),articles=all('.pf-copy article')
  const rolls=all('.pf-film'),modes=all('.pf-switch button'),play=one('.pf-play')
  const videos=rolls.map(f=>Array.from(f.querySelectorAll('video')))
  const gesture=one('.pf-gesture'),caption=one('.pf-hint>span')
  const pages=all('.pf-pages'),follow=one('[data-view="auto"]'),media=one('[data-view="media"]')
  const signal=api.signal
  const readout=one('.pf-instrument'),measure=one('.pf-measure')
  const line=readout.querySelector('path'),dot=readout.querySelector('circle')
  let metric=-1
  const c={change:0,fx:.5,fy:.5,from:d.overview,to:d.overview,mix:0,aspect:1,zoom:0,orbit:0,yaw:0,pitch:0,reveal:1,pick:null}
  const rig=projection(canvas,api,kit=>studio(kit,node,d,c))
  let savedScroll=0,current=-1,manual=null,drag=null,travel=0,tilt=0,zoomed=false,orbiting=false
  let progress=0,frameMode='',visible=0,playing=-1,still=-1,paused=false
  let part=0,cue=null,openPage=null
  let width=1,height=1,dead=false,reduced=false,autoPlay=false
  function resize(){
    width=Math.max(1,node.clientWidth);height=Math.max(1,node.clientHeight)
    c.aspect=width/height
    rig.resize?.()
  }
  resize()

  function reset(){
    c.change++
    c.cut=c.reveal===1
    travel=tilt=c.yaw=c.pitch=c.orbit=c.zoom=0
    orbiting=zoomed=false
    c.hit=null
    if(cue){
      cue.button.setAttribute('aria-pressed','false')
      cue=null
    }
    if(openPage){
      openPage.hidden=true
      openPage=null
      const zoom=one('.pf-zoom[aria-expanded="true"]')
      zoom.setAttribute('aria-expanded','false')
      zoom.querySelector('u').textContent='待填'
    }
    paused=autoPlay=false
    drag=null
    turn.classList.remove('pf-drag')
  }
  function pin(index,mode,angle=index){
    reset()
    const scene=d.scenes[index]

    const pose=mode==='wide'?scene.wide:mode==='detail'?d.scenes[angle].detail:null

    if(current!==index&&mode==='media')c.reveal=1
    manual={index,mode,pose,angle,p:scene.at}
    if(current!==index)api.go(scene.at)
    else manual.p=savedScroll
  }
  function freeze(){
    if(!manual)manual={index:current,mode:frameMode,angle:part,p:progress}
  }
  tabs.forEach((button,i)=>on(button,'click',()=>pin(i,'media'),signal))
  modes.forEach(button=>on(button,'click',()=>{
    if(button===follow){
      manual=null;reset()
    }else pin(Math.max(0,current),button.dataset.view,Number(button.dataset.part??current))
  },signal))
  pages.forEach(sheet=>{
    const index=Number(sheet.dataset.for),zoom=articles[index].querySelector('.pf-zoom')
    const screens=Array.from(sheet.querySelectorAll('figure'))
    const buttons=Array.from(sheet.querySelectorAll('[data-page]'))
    function select(i){
      screens.forEach((screen,j)=>{
        screen.hidden=i!==j
        buttons[j].setAttribute('aria-pressed',String(i===j))
      })
    }
    function close(){
      pin(index,'media')
      zoom.focus({preventScroll:true})
    }
    on(zoom,'click',()=>{
      if(openPage===sheet){close();return}
      pin(index,'app')
      openPage=sheet;sheet.hidden=false
      zoom.setAttribute('aria-expanded','true')
      zoom.querySelector('u').textContent='待填'
      select(0)
      buttons[0].focus({preventScroll:true})
    },signal)
    buttons.forEach((btn,i)=>on(btn,'click',()=>select(i),signal))
    on(sheet.querySelector('.pf-back'),'click',close,signal)
  })
  articles.forEach((article,i)=>{
    const video=videos[i][0],route=d.scenes[i].route
    if(!route||!video)return
    function seek(){
      if(cue?.video!==video||!video.readyState||!Number.isFinite(video.duration))return
      video.currentTime=Math.min(cue.time,video.duration)
    }
    on(video,'loadedmetadata',seek,signal)

    const stops=Array.from(article.querySelectorAll('[data-cue]'))
    on(video,'timeupdate',()=>{
      const at=route.cues.findLastIndex(([,time])=>time<=video.currentTime)
      stops.forEach((button,j)=>button.classList.toggle('pf-location',j===at))
    },signal)
    stops.forEach((button,j)=>on(button,'click',()=>{
      pin(i,'media')
      cue={button,video,time:route.cues[j][1]}
      button.setAttribute('aria-pressed','true')
      paused=true
      syncFilms(-1)
      video.pause()
      if(!video.getAttribute('src')){
        video.preload='auto'
        video.src=mediaPath(video.dataset.film)
      }
      seek()
    },signal))
  })
  function magnify(x,y){
    if(current<0||c.reveal>.5)return
    if(zoomed){zoomed=false;return}
    const hit=c.pick?.(x,y)
    if(!hit){
      if(!c.pick)pin(current,frameMode==='detail'?'wide':'detail')
      return
    }
    freeze();c.hit=hit;zoomed=true
  }
  on(turn,'pointerdown',e=>{
    if(e.button!==0||e.isPrimary===false||drag||current<0)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:travel,pitch:tilt,moved:false}
    turn.setPointerCapture?.(e.pointerId)
  },signal)
  on(turn,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved){
      if(Math.hypot(dx,dy)<6||(e.pointerType==='touch'&&Math.abs(dy)>Math.abs(dx)))return
      freeze();drag.moved=true;orbiting=true;zoomed=false
      turn.classList.add('pf-drag')
    }
    travel=drag.yaw-dx*5.3/width
    tilt=clamp(drag.pitch+dy*2.4/height,-1.45,2.3)
  },signal)
  function end(e){
    if(!drag||drag.id!==e.pointerId)return
    const tap=e.type==='pointerup'&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7
    drag=null
    turn.classList.remove('pf-drag')
    if(tap){
      const rect=turn.getBoundingClientRect()
      magnify((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(turn,event,end,signal)
  on(turn,'click',e=>{if(!e.detail&&current>=0)pin(current,frameMode==='detail'?'wide':'detail')},signal)
  on(turn,'dblclick',()=>{if(current>=0)pin(current,'wide')},signal)
  function syncFilms(index){
    if(index===playing)return
    playing=index
    videos.forEach((group,i)=>group.forEach(video=>{
      video.dataset.off=i===index?'0':'1'
      video.dataset.manual=i===index&&autoPlay?'1':'0'
    }))
  }
  on(play,'click',()=>{
    if(visible<0)return
    freeze()
    if(cue){cue.button.setAttribute('aria-pressed','false');cue=null}
    const group=videos[visible]
    const enable=paused||(reduced&&!autoPlay)||group.some(v=>v.dataset.blocked)
    paused=!enable;autoPlay=enable
    if(enable)for(const video of group){
      delete video.dataset.blocked
      if(!video.getAttribute('src'))video.src=mediaPath(video.dataset.film)
      video.muted=true
      video.play()?.catch(err=>{if(!dead&&err.name!=='AbortError')video.dataset.blocked='1'})
    }
    playing=-2
    syncFilms(enable?visible:-1)
  },signal)

  function choose(index){
    current=index
    el.classList.toggle('pf-paired',d.scenes[index].media.length>1)
    articles.forEach((article,i)=>{
      article.inert=i!==index
      article.setAttribute('aria-hidden',String(i!==index))
      tabs[i].setAttribute('aria-pressed',String(i===index))
    })
    media.textContent='待填'
  }
  function expose(index,amount,s){
    const next=amount>0&&!openPage?index:-1
    if(next!==visible){
      if(visible>=0)rolls[visible].hidden=true
      if(next>=0){
        rolls[next].hidden=false
        if(!s.reduced&&visible>=0)rolls[next].animate([{opacity:.35},{opacity:1}],{duration:300,easing:'ease-out'})
      }
      visible=next
    }
    const unavailable=amount>.5||!!openPage
    if(node.inert!==unavailable)node.inert=unavailable
    syncFilms(visible>=0&&!paused&&(!reduced||autoPlay)?visible:-1)
    const conceal=!!openPage||amount<.97||!videos[index].length
    if(play.hidden!==conceal)play.hidden=conceal
    if(visible<0)return
    const roll=rolls[index],k=1-amount

    const vertical=index%2===1
    const strike=(vertical?c.fy:c.fx)*100
    const lower=strike*k,upper=100-(100-strike)*k
    roll.style.clipPath=k?(vertical
      ?`inset(${lower}% 0 ${100-upper}% 0)`
      :`inset(0 ${100-upper}% 0 ${lower}%)`):'none'
    roll.style.opacity=fade(.014,.32,amount)
    roll.style.setProperty('--pf-seam',fade(1,.73,amount))
    const scene=d.scenes[index]
    const move=s.reduced?0:fade(scene.start,scene.at,progress)
    roll.style.setProperty('--pf-scale','1')

    if(scene.media.length>1){
      const split=s.reduced?1:fade(scene.start,lerp(scene.start,scene.at,.33),progress)
      roll.style.setProperty('--pf-pair',String(split*(.83+move*.32)))
    }
    roll.style.setProperty('--pf-x',(0)+'%')
    roll.style.setProperty('--pf-y',(0)+'%')
    const label=paused||(reduced&&!autoPlay)||videos[index].some(v=>v.dataset.blocked)?'待填':'待填'
    if(play.textContent!==label)play.textContent=label
  }
  function frame(s){
    if(dead)return
    savedScroll=s.p
    if(!s.view){
      if(manual){manual=null;reset()}
      syncFilms(-1);rig.frame(s);return
    }

    if(manual&&!s.navigating&&!drag&&Math.abs(s.p-manual.p)>.045){
      manual=null;reset()
    }
    reduced=!!s.reduced
    progress=manual?.p??s.p

    let index=manual?.index??Math.max(0,current)
    if(!manual){
      const margin=current<0?0:.025
      while(index+1<d.scenes.length&&progress>=d.scenes[index+1].start+margin)index++
      while(index>0&&progress<d.scenes[index].start-margin)index--
    }
    if(current!==index)choose(index)
    const scene=d.scenes[index]
    const bridge=d.bridges.find(b=>progress>=b.start&&(b.end==null||progress<b.end))
    const cover=bridge?fade(bridge.start,bridge.in,progress)*(bridge.end==null?1:1-fade(bridge.out,bridge.end,progress)):0
    const settle=reduced?1:1-Math.exp(-Math.max(0,s.dt)*23)
    const approach=(from,to)=>Math.abs(from-to)<.001?to:lerp(from,to,settle)
    const desired=manual?+(manual.mode==='media'||!!openPage):1
    c.reveal=reduced?+(desired>=.5):manual&&!openPage&&!cue?approach(c.reveal,desired):desired

    if(!desired)direct(c,d.path,progress,manual?.pose)
    c.yaw=approach(c.yaw,travel);c.pitch=approach(c.pitch,tilt)
    c.zoom=approach(c.zoom,+zoomed);c.orbit=approach(c.orbit,+orbiting)
    const detail=lerp(+!!c.from.width,+!!c.to.width,c.mix)>.5&&!orbiting
    const anchor=c.mix<.5?c.from.anchor:c.to.anchor
    const found=d.scenes.findIndex(item=>item.detail.anchor===anchor)
    part=manual?.angle??(desired>=.5||found<0?index:found)
    frameMode=openPage?'app':desired>=.5?'media':zoomed||detail?'detail':'wide'
    const status=frameMode+(manual?'-locked':'')+(zoomed?'-zoom':'')+index+'-'+part
    if(status!==el.dataset.state){
      el.dataset.state=status
      modes.forEach(btn=>{
        const match=btn.dataset.view===frameMode&&(frameMode!=='detail'||+btn.dataset.part===part)
        btn.setAttribute('aria-pressed',String(btn===follow?!manual:match))
      })
      follow.textContent=manual?'待填':'待填'
      const isMedia=frameMode==='media'
      caption.textContent=isMedia?(videos[index].length?d.imageCaption:d.stillCaption):d.label
      caption.parentElement.hidden=!!openPage
      gesture.hidden=isMedia
      gesture.textContent=zoomed?'待填':'待填'
    }
    c.focus=manual?d.scenes[part].detail.anchor:bridge?.focus||scene.detail.anchor
    c.fx=c.fy=.5
    const phase=bridge?clamp((progress-bridge.start)/((bridge.end||1)-bridge.start)):0
    c.scan=manual||!bridge?-2:lerp(-.49,.54,phase)
    rig.frame(s)
    readout.style.opacity=(1-fade(.025,.33,c.reveal))*(manual||reduced?1:1-fade(.915,.962,progress))
    if(!manual&&bridge&&d.scenes[index].detail.anchor!==bridge.focus)readout.style.opacity=0
    if(c.reveal<.42){
      if(metric!==index){
        metric=index
        const info=d.evidence[index]
        measure.firstElementChild.textContent=info[0];measure.lastElementChild.textContent=info[1]
      }
      const side=index%2===0
      measure.style.left=side?'auto':'4.5%';measure.style.right=side?'4.5%':'auto'
      const x=c.fx*width,y=c.fy*height,elbow=height*(side?.27:.79)
      const u=width*(side?.80:.20)
      measure.style.top=elbow+'px'
      line.setAttribute('d','M'+(side?.955:.045)*width+' '+elbow+'H'+u+'L'+x+' '+y)
      dot.setAttribute('cx',x);dot.setAttribute('cy',y)
    }
    expose(index,c.reveal,s)
    const close=lerp(+!!c.from.width,+!!c.to.width,c.mix)*(1-c.orbit)
    node.style.setProperty('--pf-close',String(close))
    if(!c.pick&&c.reveal<1){
      const preview=orbiting?Math.round(Math.abs(c.yaw)*stills.length/(2*Math.PI))%stills.length:close>.03?1:0
      if(preview!==still){
        still=preview
        stills.forEach((img,i)=>img.hidden=i!==still)
      }
      const img=stills[preview],ratio=img.naturalWidth/img.naturalHeight||c.aspect
      const [u,v,macro]=d.scenes[part].crop
      const scale=lerp(preview===1?1.06:1.18,macro,close)
      const dx=(.5-u)*Math.min(width,height*ratio)*scale*close
      const dy=(.5-v)*Math.min(height,width/ratio)*scale*close
      img.style.transform=`translate3d(${dx}px,${dy}px,0) scale(${scale}) rotate(${(s.reduced?0:s.x*-2)+c.pitch*4}deg)`
    }
    el.classList.toggle('pf-live',!!c.pick)
  }
  function dispose(){
    if(dead)return
    dead=true;syncFilms(-1);rig.dispose()
  }
  return {frame,resize,dispose,reset(){manual=null;reset()}}
}
