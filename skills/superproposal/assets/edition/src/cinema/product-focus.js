import {data} from '../settings.js'
import {asset,clamp,fade,lerp,mediaPath,ns,on,ringArrow} from '../core/ui.js'
const safe=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
import {projection} from './projection.js'
function productDetails(){
  const poses=[[-.53,.22],[.74,.16],[2.45,.27],[3.91,-.13]]
  const overview={at:0,anchor:'center',yaw:-.94,pitch:.27,roll:0,width:0}
  const path=[overview],bridges=[]
  const scenes=data.features.map((f,i)=>{
    const start=i/4,[yaw,pitch]=poses[i]
    const wide={anchor:'center',yaw:yaw-.24,pitch,roll:0,width:0,at:start+.033}
    const detail={anchor:'surface'+i,yaw,pitch,roll:0,width:.62,at:start+.102}
    path.push(wide,detail)
    bridges.push({start,in:start+.031,out:start+.105,end:start+.153,focus:detail.anchor})
    return {start,at:start+.206,wide,detail,part:'视角 '+(i+1),title:safe(f.title),body:safe(f.body),
      media:[{id:safe(f.photo),alt:safe(f.title)}],crop:[.5,.5,1.12]}
  })
  return {scenes,path,bridges,overview,model:'assets/model/product.glb',name:safe(data.product),
    category:'产品模型',label:'产品模型',stillCaption:'场景图',imageCaption:'场景图',
    stills:scenes.map(s=>s.media[0].id),evidence:scenes.map((s,i)=>[ns(i+1),'观察视角'])}
}
function footage({id,alt}){
  return `<div class="pf-shot" style="--pf-focal:50% 50%">${asset(id,alt,'pf-poster')}</div>`
}
export function studioMap(T,blackStage=false){
 const w=384,h=192,texels=new Uint16Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const a=(i+.5)/w,b=(j+.5)/h,index=(j*w+i)*4
   const emit=(x,y,rx,ry,f)=>Math.exp(-Math.min(50,Math.pow(Math.abs(a-x)/rx,f)+Math.pow(Math.abs(b-y)/ry,f)))
   // Keep the detail chapter's original environment. Only the cover uses white flags.
   if(blackStage){
     const canopy=emit(.55,.735,.17,.043,6)*5.6
     const sides=emit(.062,.5,.017,.26,8)*9+emit(.455,.47,.018,.24,6)*7.5
     const panel=emit(.795,.742,.105,.071,4)*3.4
     const bounce=emit(.66,.215,.16,.039,4)*1.35
     const white=T.DataUtils.toHalfFloat(.018+canopy+sides+panel+bounce+emit(.285,.67,.09,.11,2)*.43)
     texels[index]=texels[index+1]=texels[index+2]=white
     texels[index+3]=15360
     continue
   }
   const strip=emit(.52,.70,.185,.038,8)*6.5+emit(.046,.45,.024,.24,8)*7
   const edge=emit(.269,.57,.022,.28,6)*6+emit(.77,.44,.13,.028,6)*5
   const rear=emit(.605,.213,.125,.081,4)*3.8
   const floor=.08+.1*Math.pow(Math.cos(b*6),2)
   const r=floor+strip+edge*.29+rear*.69
   const g=floor+strip*.99+edge*.48+rear*.79
   const z=floor*1.27+strip*.988+edge+rear
   texels[index]=T.DataUtils.toHalfFloat(r)
   texels[index+1]=T.DataUtils.toHalfFloat(g)
   texels[index+2]=T.DataUtils.toHalfFloat(z)
   texels[index+3]=15360
 }
 const env=new T.DataTexture(texels,w,h,T.RGBAFormat,T.HalfFloatType)
 env.mapping=T.EquirectangularReflectionMapping
 env.minFilter=env.magFilter=T.LinearFilter
 env.needsUpdate=true
 return env
}
export function markup(plan,def){
  const d=productDetails(plan,def)
  return `<div class="pf-stage">
    <div class="pf-heading"><span>${d.name}</span></div>
    <div class="pf-index" role="group" aria-label="四大核心卖点">
      ${d.scenes.map((s,i)=>`<button type="button" aria-pressed="${i===0}">${ns(i+1)}</button>`).join('')}
    </div>
    <div class="pf-copy" aria-live="polite" aria-atomic="true">
      ${d.scenes.map((s,i)=>`<article${i?' inert aria-hidden="true"':''}><div class="pf-number">核心卖点 ${ns(i+1)} / ${ns(d.scenes.length)}</div><h2 style="white-space:normal;text-wrap:balance;font-size:clamp(19px,min(5.1vw,7.6svh,${Math.max(1.65,57/Math.max(1,Array.from(s.title).length))}vw),90px)">${s.title}</h2><p>${s.body}</p></article>`).join('')}
    </div>
    <div class="pf-screen">
      <div class="life-studio pf-studio" inert>
        <div class="pf-shade"></div>
        <div class="pf-instrument" aria-hidden="true">
          <div class="pf-measure"><strong></strong><span></span></div>
          <svg width="100%" height="100%"><path fill="none" stroke="currentColor" stroke-width="1.35"/><circle r="5" fill="#fff" stroke="currentColor" stroke-width="3"/></svg>
        </div>
        ${d.stills.map((id,i)=>asset(id,'','pf-still',i?'hidden':'')).join('')}
        <canvas aria-hidden="true"></canvas>
        <button type="button" class="pf-turn" aria-label="${d.name} ${d.category}，拖动旋转，点按查看细节"></button>
      </div>
      ${d.scenes.map((s,i)=>`<figure class="pf-film" ${i?'hidden':''}>${s.media.map(footage).join('')}</figure>`).join('')}
      <button type="button" class="pf-play" hidden>暂停</button>
      <div class="pf-hint"><span>${d.imageCaption}</span><span class="pf-gesture" hidden>拖动旋转 · 点按放大</span></div>
    </div>
    <div class="pf-tools">
      <div class="pf-switch" role="group" aria-label="观察方式">
        <button type="button" data-view="wide">3D 整体</button>
        ${d.scenes.map((s,i)=>`<button type="button" data-view="detail" data-part="${i}">${s.part}</button>`).join('')}
        <button type="button" data-view="media">场景</button>
        <button type="button" data-view="auto" aria-pressed="true">随滚动</button>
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
  let count=0
  body.traverse(mesh=>{if(mesh.isMesh)count+=mesh.geometry.attributes.position.count})
  const stride=Math.max(1,Math.ceil(count/7000))
  body.traverse(mesh=>{
    if(!mesh.isMesh)return
    const pos=mesh.geometry.attributes.position
    for(let j=0;j<pos.count;j+=stride){
      point.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld)
      outline.push(point.x,point.y,point.z)
    }
  })
  if(!outline.length)throw Error('No mesh')
  // Anchor to visible surfaces without assuming node names or component functions.
  for(const {detail} of d.scenes){
    const {pitch,yaw,anchor}=detail
    const dir=new T.Vector3(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw))
    const ray=new T.Raycaster(dir.clone().multiplyScalar(2),dir.clone().negate())
    const hit=ray.intersectObject(body,true)[0]
    anchors[anchor]=hit?.point.clone()||anchors.center.clone()
  }
  return {body,anchors,outline}
}

// Keep a perspective lens and dolly toward the measured surface. For whole-object shots
// fit the projected silhouette again after orbiting, including at portrait aspect ratios.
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
    // Manual cuts ease directly between lens settings. Scroll never passes through a
    // time filter or intermediate scenes, even on the return trip.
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
      zoom.querySelector('u').textContent='放大查看'
    }
    paused=autoPlay=false
    drag=null
    turn.classList.remove('pf-drag')
  }
  function pin(index,mode,angle=index){
    reset()
    const scene=d.scenes[index]
    // Inspect any physical part without switching the use case or its evidence.
    const pose=mode==='wide'?scene.wide:mode==='detail'?d.scenes[angle].detail:null
    // A newly selected film should never uncover the previous chapter's model.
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
    media.textContent='场景'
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
    // Resolve the small frame into a full photograph without stretching the footage.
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
    // Pull the two sides of a simultaneous shot into balance, never seek on scroll.
    if(scene.media.length>1){
      const split=s.reduced?1:fade(scene.start,lerp(scene.start,scene.at,.33),progress)
      roll.style.setProperty('--pf-pair',String(split*(.83+move*.32)))
    }
    roll.style.setProperty('--pf-x',(0)+'%')
    roll.style.setProperty('--pf-y',(0)+'%')
    const label=paused||(reduced&&!autoPlay)||videos[index].some(v=>v.dataset.blocked)?'播放':'暂停'
    if(play.textContent!==label)play.textContent=label
  }
  function frame(s){
    if(dead)return
    savedScroll=s.p
    if(!s.view){
      if(manual){manual=null;reset()}
      syncFilms(-1);rig.frame(s);return
    }
    // Once the programmatic jump ends, scrolling out of a pinned shot resumes the tour.
    if(manual&&!s.navigating&&!drag&&Math.abs(s.p-manual.p)>.045){
      manual=null;reset()
    }
    reduced=!!s.reduced
    progress=manual?.p??s.p
    // Keep text, video and evidence on the same side of a boundary during
    // tiny reverse scrolls. Direct entry at a deep link always uses its own scene.
    let index=manual?.index??Math.max(0,current)
    if(!manual){
      const margin=current<0?0:.005
      while(index+1<d.scenes.length&&progress>=d.scenes[index+1].start+margin)index++
      while(index>0&&progress<d.scenes[index].start-margin)index--
    }
    if(current!==index)choose(index)
    const scene=d.scenes[index]
    const bridge=d.bridges.find(b=>progress>=b.start&&(b.end==null||progress<b.end))
    const cover=bridge?fade(bridge.start,bridge.in,progress)*(bridge.end==null?1:1-fade(bridge.out,bridge.end,progress)):0
    const settle=reduced?1:1-Math.exp(-Math.max(0,s.dt)*23)
    const approach=(from,to)=>Math.abs(from-to)<.001?to:lerp(from,to,settle)
    const unavailable=node.classList.contains('s-fallback')||canvas.dataset.fallback==='true'
    if(unavailable&&!el.classList.contains('pf-photo-only')){
      el.classList.add('pf-photo-only')
      for(const btn of modes)if(['wide','detail'].includes(btn.dataset.view))btn.hidden=true
    }
    const desired=unavailable?1:manual?+(manual.mode==='media'||!!openPage):1-cover
    c.reveal=reduced?+(desired>=.5):manual&&!openPage&&!cue?approach(c.reveal,desired):desired
    // On the way back to a film, hold the selected surface under the wipe.
    if(!manual||!desired)direct(c,d.path,progress,manual?.pose)
    c.yaw=approach(c.yaw,travel);c.pitch=approach(c.pitch,tilt)
    c.zoom=approach(c.zoom,+zoomed);c.orbit=approach(c.orbit,+orbiting)
    const detail=lerp(+!!c.from.width,+!!c.to.width,c.mix)>.5&&!orbiting
    const anchor=c.mix<.5?c.from.anchor:c.to.anchor
    const found=d.scenes.findIndex(item=>item.detail.anchor===anchor)
    part=manual?.angle??(desired>=.5||found<0?index:found)
    frameMode=openPage?'app':desired>=.5?'media':zoomed||detail?'detail':'wide'
    const status=String(!!c.pick)+frameMode+(manual?'-locked':'')+(zoomed?'-zoom':'')+index+'-'+part
    if(status!==el.dataset.state){
      el.dataset.state=status
      modes.forEach(btn=>{
        const match=btn.dataset.view===frameMode&&(frameMode!=='detail'||+btn.dataset.part===part)
        btn.setAttribute('aria-pressed',String(btn===follow?!manual:match))
      })
      follow.textContent=manual?'恢复跟随':'随滚动'
      const isMedia=frameMode==='media'
      caption.textContent=isMedia||!c.pick?(videos[index].length?d.imageCaption:d.stillCaption):d.label
      caption.parentElement.hidden=!!openPage
      gesture.hidden=isMedia||!c.pick
      gesture.textContent=zoomed?'点按还原':'拖动旋转 · 点按放大'
    }
    c.focus=manual?d.scenes[part].detail.anchor:bridge?.focus||scene.detail.anchor
    c.fx=c.fy=.5
    const phase=bridge?clamp((progress-bridge.start)/((bridge.end||1)-bridge.start)):0
    c.scan=manual||!bridge?-2:lerp(-.49,.54,phase)
    rig.frame(s)
    readout.style.opacity=Number(!!c.pick)*(1-fade(.025,.33,c.reveal))*(manual||reduced?1:1-fade(.915,.962,progress))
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
      const preview=index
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
