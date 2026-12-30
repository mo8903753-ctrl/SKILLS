import {clamp,lerp,fade,on,mediaPath} from '../core/ui.js'
import {money} from '../model/finance.js'
import {product} from '../product/identity.js'
import {kinematics} from '../model/kinematics.js'
import {framingPoints} from '../model/outline.js'
import {previewRig} from './worker-view.js'

export function flightMarkup(plan){
  return `<div class="flight">
    <div class="flight-shell">
      <img class="flight-poster" src="${mediaPath(product.poster)}" ${!globalThis.__MEDIA__&&product.posters?'srcset="'+product.posters.map((src,i)=>src+' '+[888,1215,1818][i]+'w').join(', ')+'" sizes="(max-aspect-ratio: 1/1) 94vw, (max-width: 760px) 92vw, 55.5vw"':''} fetchpriority="high" alt="">
      <canvas class="flight-film" aria-label="${product.name} 待填" role="img"></canvas>
      <div class="flight-track" role="group" tabindex="0" aria-label="待填"></div>
    </div>
    <div class="flight-aside">
      <p class="flight-by">${product.platform} <i></i> ${product.category}</p>
      <h1><span>${product.name}</span><span>${product.heading}</span></h1>
    </div>
    <div class="flight-math">
      <a href="#orders"><span>待填</span><strong>${money(plan.target)}</strong></a>
      <a href="#budget"><span>待填</span><strong>${money(plan.marketing)}</strong></a>
    </div>
  </div>`
}
const tau=Math.PI*2

export function studioMap(T,blackStage=false){
 const w=384,h=192,texels=new Uint16Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const a=(i+.5)/w,b=(j+.5)/h,index=(j*w+i)*4
   const emit=(x,y,rx,ry,f)=>Math.exp(-Math.min(50,Math.pow(Math.abs(a-x)/rx,f)+Math.pow(Math.abs(b-y)/ry,f)))

   if(blackStage){
     const canopy=emit(.55,.735,.17,.043,6)*5.6
     const sides=emit(.062,.5,.017,.26,8)*9+emit(.455,.47,.018,.24,6)*7.5
     const panel=emit(.795,.742,.105,.071,4)*3.4
     const bounce=emit(.66,.215,.16,.039,4)*1.35
     const white=T.DataUtils.toHalfFloat(.018+canopy+sides+panel+bounce)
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
 const match=kinematics.aabb&&['min','max'].every(limit=>kinematics.aabb[limit].every((value,i)=>Math.abs(value-bounds[limit].getComponent(i))<=longest*.002))
 model.traverse(o=>{
   if(!o.isMesh)return
   for(const m of [].concat(o.material)){
     if(m.map)m.map.anisotropy=8
     if(match && /Palladium|Satin ceramic/.test(m.name)){
       m.roughness=.39
       m.metalness=.76
       m.color.setRGB(.51,.56,.63)
     }
     if(match&&/Jacquard|Ballistic/.test(m.name)){
       m.onBeforeCompile=shader=>{
         shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
           float rim=pow(1.0-clamp(abs(dot(normalize(vViewPosition),normalize(normal))),0.,1.),3.);
           outgoingLight+=vec3(.15,.195,.26)*rim+vec3(.002,.003,.005);
           #include <opaque_fragment>`)
       }
     }
     if(m.normalMap)m.normalMap.anisotropy=8

     if(match&&m.isMeshPhysicalMaterial&&['Jacquard | lime','Ballistic nylon'].includes(m.name)){
       m.sheen=.24
       m.sheenColor.setHex(0x858585)
       m.sheenRoughness=.54
     }
     if(m.emissiveMap&&match)m.emissiveIntensity=product.accents?.[m.name]??1.3
   }
 })
 return {carrier,custom:!match||kinematics.profile==='generic'}
}

export function flyModel({T,renderer,GLTFLoader,canvas,modelURL,onFault},control){
 let scene=new T.Scene(),cam=new T.PerspectiveCamera(24,1,.005,40)
 let body=null,ready=false,retired=false
 const key=new T.DirectionalLight(0xf5f9ff,2.05)
 const rim=new T.DirectionalLight(0xd6e8ff,4.2)
 const strip=new T.DirectionalLight(0xffffff,1.85)
 key.position.set(2.15,-2.85,4)
 rim.position.set(-2.9,3.15,-1.8)
 scene.add(key,rim,strip,new T.HemisphereLight(0xffffff,0xf3f3f3,.38))
 const aim=new T.Vector3(),dir=new T.Vector3()
 renderer.toneMapping=T.NeutralToneMapping
 renderer.toneMappingExposure=1.08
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
   if(!silhouette.length&&body.custom)silhouette=framingPoints(body.carrier,T)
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
   const zoom=narrow?Math.min(1.85/(r-l),.718/(t-b)):Math.min(1.087/(r-l),1.315/(t-b))
   const ux=narrow?.5:.699,uy=narrow?.551:.457
   const e=cam.projectionMatrix.elements
   e[0]*=zoom;e[5]*=zoom
   e[8]+=((l+r)*.5-(ux*2-1))*zoom
   e[9]+=((b+t)*.5-(1-uy*2))*zoom
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
 }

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
   const centerX=narrow?.5:.698,centerY=narrow?.556:.458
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

   const t=s.reduced?0:s.t,x=s.reduced?0:s.x,y=s.reduced?0:s.y
   const sweep=Math.sin(t*.64)
   scene.environmentRotation.set(.045*Math.sin(t*.52)+.09*y,.12*sweep+.19*x,0)
   strip.position.set(3.2+.65*x,1.45+.5*y+.44*sweep,-2.9+.48*Math.sin(t*.81))
   rim.position.x=-2.9+.44*sweep+.72*x
   key.position.set(2.15+.85*x,-2.85+.76*y,4)
   renderer.render(scene,cam)
   return true
 }
 return {render,dispose(){retired=true;releaseModel(body?.carrier);env.dispose();scene.clear()}}
}
export function launchFlight(root,plan,api){
 const el=root.querySelector('.flight'),scope=api.signal
 const track=el.querySelector('.flight-track'),control={yaw:0,pitch:0}
 const live=previewRig(el.querySelector('.flight-film'),api,ctx=>flyModel(ctx,control),product.model,control)
 let yaw=0,pitch=0,pointer=null
 function reset(){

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
   const {dt,reduced,view,p}=state
   const follow=reduced?1:1-Math.exp(-dt*(pointer?32:22))
   const settle=(v,target)=>Math.abs(target-v)<.0001?target:lerp(v,target,follow)
   control.yaw=settle(control.yaw,yaw)
   control.pitch=settle(control.pitch,pitch)
   live.frame(state)
   if(view)el.style.setProperty('--leave',reduced?0:fade(.04,1,p))
 }
 return {frame,resize:live.resize,dispose:live.dispose}
}
