import {clamp,lerp,fade,on,mediaPath} from '../core/ui.js'
import {money,num} from '../model/finance.js'
import {product} from '../product/identity.js'
import {data} from '../settings.js'
import {previewRig} from './worker-view.js'

export function coverMetrics(plan){
 return [
  ['overview',data.goalLabel,money(plan.target)],
  ['budget','营销预算',money(plan.marketing)],
  ['orders','订单目标',num(plan.orders)+' 单'],
  ['pricing','加权客单价',money(plan.aov)]
 ]
}
export function flightMarkup(plan){
  return `<div class="flight">
    <div class="flight-studio">
    ${data.secondProduct?`<div class="flight-necklace"><img class="flight-poster-chain" src="assets/photo/second.webp" alt="${product.name}" fetchpriority="high"></div>`:""}
    <div class="flight-shell" style="${data.secondProduct?'':'left:calc(50% - var(--size)*.42)'}">
      <img class="flight-poster" src="${mediaPath(product.poster)}" ${!globalThis.__MEDIA__&&product.posters?'srcset="'+product.posters.map((src,i)=>src+' '+[888,1215,1818][i]+'w').join(', ')+'" sizes="'+product.posterSizes+'"':''} fetchpriority="high" alt="">
      <canvas class="flight-film" aria-label="${product.name} 三维外观" role="img"></canvas>
      <div class="flight-track" role="group" tabindex="0" aria-label="旋转产品，方向键调整视角，回车复位"></div>
    </div>
    </div>
    <div class="flight-aside">
      <h1 aria-label="${product.name} ${product.heading}">
        <span class="flight-kicker">${product.heading}</span>
        <svg viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true" class="flight-title">
          <text x="-17" y="186" font-size="247" textLength="1216" lengthAdjust="spacingAndGlyphs">${product.name}</text>
          <text class="flight-dtc" x="-13" y="412" font-size="300" textLength="431" lengthAdjust="spacingAndGlyphs">${data.coverCode}</text>
          <text class="flight-plan" x="780" y="412" font-size="300" textLength="425" lengthAdjust="spacingAndGlyphs">PLAN</text>
        </svg>
      </h1>
    </div>
    <div class="flight-math">
      ${coverMetrics(plan).map(([id,label,value])=>`<a href="#${id}"><span>${label}</span><strong>${value}</strong></a>`).join('')}
    </div>
  </div>`
}
const tau=Math.PI*2
// Analytic soft boxes in a wide HDR studio. The lights are captured once per context.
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
function prepareObject(model,T){
 const bounds=new T.Box3().setFromObject(model)
 const longest=Math.max(...bounds.getSize(new T.Vector3()).toArray())||1
 const mid=bounds.getCenter(new T.Vector3())
 const carrier=new T.Group()
 carrier.scale.setScalar(1/longest)
 carrier.position.copy(mid).multiplyScalar(-1/longest)
 carrier.add(model)
 carrier.updateMatrixWorld(true)
 const match=false
 model.traverse(o=>{
   if(!o.isMesh)return
   for(const m of [].concat(o.material)){
     if(m.map)m.map.anisotropy=8
     if(m.name==='Obsidian_Glass')m.envMapIntensity=.58
     if(m.normalMap)m.normalMap.anisotropy=8
     if(m.emissiveMap&&match)m.emissiveIntensity=product.accents?.[m.name]??1.3
   }
 })
 return {carrier}
}

export function flyModel({T,renderer,GLTFLoader,canvas,modelURL,onFault},control){
 let scene=new T.Scene(),cam=new T.PerspectiveCamera(24,1,.005,40)
 let eyes=[],body=null,ready=false,retired=false
 const key=new T.DirectionalLight(0xfff9f3,1.65)
 const rim=new T.DirectionalLight(0xe0e8ff,3.7)
 const strip=new T.DirectionalLight(0xfff0de,1.9)
 key.position.set(4.4,3.5,3)
 rim.position.set(-2.9,3.15,-1.8)
 scene.add(key,rim,strip,new T.HemisphereLight(0xffffff,0xfff6f0,.28))
 const aim=new T.Vector3(),dir=new T.Vector3()
 renderer.toneMapping=T.NeutralToneMapping
 renderer.toneMappingExposure=.87
 const env=studioMap(T,true)
 scene.environment=env
 scene.environmentIntensity=.88
 const releaseModel=g=>g?.traverse(o=>{
   if(o.isMesh){o.geometry.dispose();for(const mat of [].concat(o.material)){for(const v of Object.values(mat))if(v?.isTexture)v.dispose();mat.dispose()}}
 })
 const readyPromise=new GLTFLoader().loadAsync(modelURL||mediaPath(product.model))
 readyPromise.then(async({scene:model})=>{
   if(retired){releaseModel(model);return}
   body=prepareObject(model,T)
   scene.add(body.carrier)
   cam.position.set(0,-1.5,1.8);cam.lookAt(0,0,0)
   if(renderer.compileAsync)try{await renderer.compileAsync(scene,cam)}catch{}
   if(!retired)ready=true
 }).catch(()=>{if(onFault)onFault();else canvas.dataset.fallback='true'})
 let silhouette=[]
 const probe=new T.Vector3(),matrix=new T.Matrix4()
 function confine(narrow){

   if(!silhouette.length){
     body.carrier.updateMatrixWorld(true)
     body.carrier.traverse(m=>{
       if(!m.isMesh)return
       let geo=m.geometry.attributes.position,skip=Math.max(1,Math.floor(geo.count/148))
       for(let j=0;j<geo.count;j+=skip) {
         probe.fromBufferAttribute(geo,j).applyMatrix4(m.matrixWorld)
         silhouette.push(probe.x,probe.y,probe.z)
       }
     })
   }
   matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   let l=1e5,r=-1e5,b=1e5,t=-1e5
   for(let j=0;j<silhouette.length;j+=3){
     probe.fromArray(silhouette,j).applyMatrix4(matrix)
     l=Math.min(l,probe.x);r=Math.max(r,probe.x);b=Math.min(b,probe.y);t=Math.max(t,probe.y)
   }
   const zoom=Math.min(1.88/(r-l),1.92/(t-b))
   const ux=.5,uy=.5
   const e=cam.projectionMatrix.elements
   e[0]*=zoom;e[5]*=zoom
   e[8]+=((l+r)*.5-(ux*2-1))*zoom
   e[9]+=((b+t)*.5-(1-uy*2))*zoom
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
 }
 // Keep the first pose and the poster crop identical. Reproject only for drags and resizes.
 const pose=new Float32Array(product.poses[0].slice(0,4))
 let lastW,lastH,lastYaw,lastPitch,lastNarrow
 function frameCamera({w,h,mobile}){
   const ratio=w/h,narrow=mobile||ratio<.99
   const {yaw,pitch}=control
   if(lastW===w&&lastH===h&&lastYaw===yaw&&lastPitch===pitch&&lastNarrow===narrow)return
   lastW=w;lastH=h;lastYaw=yaw;lastPitch=pitch;lastNarrow=narrow
   const az=pose[0]+yaw,el=clamp(pose[1]+pitch,-1.53,1.3)
   const box=narrow?Math.max(pose[3]*.664,1.12*ratio):Math.max(pose[3],pose[3]*ratio*.535)
   const side=Math.min(1,Math.abs(Math.sin(yaw*.5))*1.6)
   const span=lerp(box,Math.max(box,narrow?1.19:1.66),side)
   const fov=2*Math.atan(Math.tan(16*Math.PI/180)/Math.max(1,ratio))
   const distance=span/(2*Math.tan(fov/2)*ratio)
   const centerX=.5,centerY=.5
   cam.aspect=ratio
   cam.fov=fov*180/Math.PI
   dir.set(Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az))
   cam.position.copy(aim).addScaledVector(dir,distance)
   cam.lookAt(aim);cam.rotateZ(pose[2])
   cam.setViewOffset(w,h,(.5-centerX)*w,(.5-centerY)*h,w,h)
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
   confine(narrow)
 }
 function render(s){
   if(!ready||!s.view||retired)return false
   frameCamera(s)
   // Move the reflections on the hardware, keeping the product still at rest.
   const t=s.reduced?0:s.t,x=s.reduced?0:s.x,y=s.reduced?0:s.y
   const sweep=Math.sin(t*.64)
   const blink=(t+1.5)%5.6
   const openness=s.reduced?1:1-.92*Math.exp(-((blink-.15)**2)/.0034)
   for(const eye of eyes)eye.scale.y=openness
   scene.environmentRotation.set(.045*Math.sin(t*.52)+.09*y,.12*sweep+.19*x,0)
   strip.position.set(3.2+.65*x,1.45+.5*y+.44*sweep,-2.9+.48*Math.sin(t*.81))
   rim.position.x=-2.9+.44*sweep+.72*x
   key.position.set(4.4+.85*x,3.5+.76*y,3)
   renderer.render(scene,cam)
   return true
 }
 return {render,dispose(){retired=true;releaseModel(body?.carrier);env.dispose();scene.clear()}}
}
// Use the actual cover links throughout the transition. Geometry is sampled
// only after a size, font or edition change. Scroll writes transforms only.
function metricFlight(el,signal){
 const title=el.querySelector('.flight-aside')
 const row=el.querySelector('.flight-math')
 const cards=[...row.children].map(link=>({link,label:link.querySelector('span'),value:link.querySelector('strong')}))
 let layout,last=-1
 const resize=()=>{layout=null;last=-1}
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(resize):null
 ro?.observe(row)
 for(const {value} of cards)ro?.observe(value)
 signal.addEventListener('abort',()=>ro?.disconnect(),{once:true})
 function measure(){
   const w=el.clientWidth,h=el.clientHeight,portrait=matchMedia('(max-aspect-ratio:4/5)').matches
   const xs=portrait?[.259,.741]:[.188,.812]
   const ys=portrait?[.168,.305]:[.343,.605]
   const maxWidth=Math.max(...cards.map(c=>c.value.offsetWidth))
   const maxHeight=Math.max(...cards.map(c=>c.value.offsetHeight))
   const scale=Math.min(w*(portrait?.414:.293)/maxWidth,h*(portrait?.071:.118)/maxHeight,portrait?2.45:2.36)
   return cards.map(({link,label,value},i)=>{
     const top=i%2===0
     const dx=w*xs[i<2?0:1]-(row.offsetLeft+link.offsetLeft+link.offsetWidth/2)
     const dy=h*ys[top?0:1]-(row.offsetTop+link.offsetTop+link.offsetHeight/2)
     const growth=value.offsetHeight*(scale-1)
     const extra= Math.min(.35,Math.max(0,(portrait?h*.023:h*.029)/label.offsetHeight-1))
     const pad=(label.offsetHeight*extra+h*.01)/2
     return {dx,dy,top,scale,extra,pad,growth}
   })
 }
 function paint(s){
   const raw=clamp(-s.top/s.h)
   const p=s.reduced?+(raw>=.7):raw
   if(last===p)return
   if(!layout)layout=measure()
   last=p
   const leave=fade(.025,.5,p)
   title.style.transform='translate3d(-50%,'+(-50-22*leave)+'%,0) scale('+(1-.045*leave)+')'
   title.style.opacity=1-leave
   title.style.visibility=leave===1?'hidden':''
   row.style.setProperty('--rule',1-fade(.01,.21,p))
   for(const [i,{link,label,value}] of cards.entries()){
     const {dx,dy,top,scale,extra,pad,growth}=layout[i]
     const t=top?fade(.018,.855,p):fade(.135,.998,p)
     const sweep=top?fade(.12,.82,p):fade(.08,.74,p)
     const enlarge=fade(top?.18:.31,top?.86:.99,p)
     link.style.transform='translate3d('+dx*sweep+'px,'+dy*t+'px,0)'
     label.style.transform='translateY('+(-growth*.5-pad)*enlarge+'px) scale('+(1+extra*enlarge)+')'
     value.style.transform='translateY('+pad*enlarge+'px) scale('+(1+(scale-1)*enlarge)+')'
   }
 }
 return {resize,paint}
}
export function launchFlight(root,plan,api){
 const el=root.querySelector('.flight'),scope=api.signal
 const track=el.querySelector('.flight-track'),control={yaw:0,pitch:0}
 const live=previewRig(el.querySelector('.flight-film'),api,ctx=>flyModel(ctx,control),product.model,control)
 let yaw=0,pitch=0,pointer=null,box=null
 // Independent of pointer motion. Don't force layout after the navigation bar writes.
 const flight=metricFlight(el,scope)
 const resize=()=>{box=null;live.resize();flight.resize()}
 const watcher=typeof ResizeObserver==='function'?new ResizeObserver(resize):null
 watcher?.observe(track)
 scope.addEventListener('abort',()=>watcher?.disconnect(),{once:true})
 function reset(){
   // Return by the shortest arc even after several complete turns.
   control.yaw-=Math.round(control.yaw/tau)*tau
   yaw=pitch=0
 }
 on(track,'dblclick',reset,scope)
 on(track,'keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return
   switch(e.key){
     case 'ArrowLeft':yaw+=.18;break
     case 'ArrowRight':yaw-=.18;break
     case 'ArrowUp':pitch=Math.max(-.68,pitch-.12);break
     case 'ArrowDown':pitch=Math.min(.79,pitch+.12);break
     case 'Enter':reset();break
     default:return
   }
   e.preventDefault()
 },scope)
 on(track,'pointerdown',e=>{
   if(!e.isPrimary||e.button)return
   pointer={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId,w:track.clientWidth,h:track.clientHeight}
   track.setPointerCapture?.(e.pointerId);track.classList.add('dragging')
 },scope)
 on(track,'pointermove',e=>{
   if(!pointer||e.pointerId!==pointer.id)return
   yaw=pointer.yaw-(e.clientX-pointer.x)/pointer.w*4.8
   pitch=clamp(pointer.pitch+(e.clientY-pointer.y)/pointer.h*1.45,-.68,.79)
 },scope)
 for(const name of ['pointerup','pointercancel','lostpointercapture'])on(track,name,e=>{
   if(!pointer||e.pointerId!==pointer.id)return
   pointer=null;track.classList.remove('dragging')
 },scope)
 function frame(state){
   const {dt,view,reduced}=state
   const follow=reduced?1:1-Math.exp(-dt*(pointer?32:22))
   const settle=(v,target)=>Math.abs(target-v)<.0001?target:lerp(v,target,follow)
   control.yaw=settle(control.yaw,yaw)
   control.pitch=settle(control.pitch,pitch)
   box??={w:track.clientWidth,h:track.clientHeight}
   live.frame({...state,...box})
   if(view)flight.paint(state)
 }
 return {frame,resize,dispose:live.dispose}
}
