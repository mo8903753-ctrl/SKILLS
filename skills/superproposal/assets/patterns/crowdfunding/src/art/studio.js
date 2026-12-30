import {ready3d} from '../cinema/projection.js'
import {mediaPath,lerp,fade,clamp,on} from '../core/ui.js'

export function productStudio(surface,signal) {
 const {T:THREE,GLTFLoader,RoomEnvironment}=ready3d()
 const mount=surface.querySelector('.life-studio'),canvas=mount.querySelector('canvas')
 const ready=!!canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'})
 if(!ready)return
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true})
 renderer.setClearColor(0,0)
 renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.03
 const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(26,1,.001,6), group=new THREE.Group()
 scene.add(group)
 let object,loaded=false,clean=false,pmrem,radiance,bg
 function studioLight(color,energy,x,y,z){
   const light=new THREE.DirectionalLight(color,energy);light.position.set(x,y,z);scene.add(light)
 }
 studioLight(0xfffbf5,1.36,3,4,5)
 studioLight(0xb4c6fc,1.23,-4,-4,3)
 studioLight(0xfbf7ec,2.05,0,4,-4)
 scene.add(new THREE.HemisphereLight(0xfcf9fa,0xfafbff,.65))
 function removeMesh(mesh){mesh.traverse(i=>{i.geometry?.dispose();if(i.material){for(let v of Object.values(i.material))if(v?.isTexture)v.dispose();i.material.dispose()}})}
 const modelPath=mediaPath("MEDIA_SLOT")

 const envelope=[],point=new THREE.Vector3(),projection=new THREE.Matrix4()
 function fitFrame(mobile){
   if(!envelope.length)return
   let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
   camera.updateMatrixWorld()
   projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   for(let i=0;i<envelope.length;i+=3){
     point.fromArray(envelope,i).applyMatrix4(projection)
     l=Math.min(l,point.x);r=Math.max(r,point.x);b=Math.min(b,point.y);t=Math.max(t,point.y)
   }
   const fit=Math.min(1.32,(mobile?1.82:1.77)/(r-l), (mobile?1.55:1.68)/(t-b))
   const e=camera.projectionMatrix.elements
   e[0]*=fit;e[5]*=fit;e[8]+=(r+l)*.5*fit;e[9]+=(t+b)*.5*fit+(mobile?.095:.018)
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 }
 let drag=null, offset=0,target=0,tilt=0,tx=0,velocity=0,lastDrag=0
 on(mount,'pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;drag=[e.clientX,e.clientY,target,tx,e.pointerId];mount.setPointerCapture?.(e.pointerId);mount.classList.add('grabbed');velocity=0},signal)
 on(mount,'pointermove',e=>{
   if(!drag||e.pointerId!==drag[4])return
   let g=target
   target=drag[2]-(e.clientX-drag[0])*Math.PI/(mount.clientWidth*.58)
   tx=clamp(drag[3]+(e.clientY-drag[1])*.0045,-.36,.36)
   lastDrag=performance.now();velocity=clamp(target-g,-.085,.085)
 },signal)
 const release=e=>{
   if(!drag||drag[4]!==e.pointerId||(e.type==='lostpointercapture'&&e.target!==mount))return
   drag=null;mount.classList.remove('grabbed')
 }
 ;['pointerup','pointercancel','lostpointercapture'].forEach(evt=>on(mount,evt,release,signal))
 on(mount,'dblclick',()=>{target=tx=0;velocity=0},signal)
 function frame({p,x,y,dt,w,h,mobile,reduced,t,view}){
   if(!view||!loaded||clean)return
   const s=fade(.0,.24,p),exit=fade(.64,.96,p)
   const u=fade(.18,.43,p),v=fade(.39,.68,p)
   const ratio=canvas.clientWidth/canvas.clientHeight
   if(!drag){
     if(performance.now()-lastDrag>2000){
       target=lerp(target,Math.round(target/(2*Math.PI))*2*Math.PI,1-Math.exp(-dt*1.65))
       tx=lerp(tx,0,1-Math.exp(-dt*1.6))
     }else{target+=velocity;velocity*=Math.exp(-6*dt)}
   }
   offset=lerp(offset,target,1-Math.exp(-dt*10));tilt=lerp(tilt,tx,1-Math.exp(-dt*9))
   const track=1-fade(.23,.71,p)
   const elevation=-.79+.42*u-.63*v+.58*exit+tilt+(reduced?0:y*.13+.026*Math.sin(t*1.3))
   const yaw=-.25+.34*s+.27*u+3.6*v+2.58*exit+offset+(reduced?0:x*.25+Math.cos(t*.94)*.042)
   const focusZ=.024+.046*u-.07*v+.014*exit
   const spread=(.261-.126*u+.15*v-.057*exit)*(mobile?1.18:1.02)
   const zoom=Math.max(spread,ratio*(.223-.125*u+.115*v+.012*exit))
   let sideView=clamp(Math.abs(Math.sin(offset/2))*2)
   let dist=lerp(zoom,Math.max(zoom,.274,ratio*.184),sideView)
   let depth=focusZ*(1-sideView)
   const hfov=2*Math.atan(.22)
   const radius=dist/(2*Math.tan(hfov*.5))
   camera.aspect=ratio
   camera.fov=2*Math.atan(Math.tan(hfov*.5)/ratio)*180/Math.PI
   camera.position.set(radius*Math.cos(elevation)*Math.sin(yaw),radius*Math.sin(elevation),depth+radius*Math.cos(elevation)*Math.cos(yaw))
   camera.lookAt(0,0,depth)
   camera.rotateZ(-.13+.24*s-.25*u+.57*v-.49*exit+(reduced?0:x*.049))
   camera.updateProjectionMatrix()
   fitFrame(mobile)
   renderer.render(scene,camera);mount.classList.add('s-ready')
 }
 function resize(){
   if(clean)return
   const w=mount.clientWidth,h=mount.clientHeight;if(w<1||h<1)return
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75,Math.sqrt(1800000/(w*h))))
   renderer.setSize(w,h,false)
 }
 resize()
 new GLTFLoader().load(modelPath,gltf=>{
   if(clean){removeMesh(gltf.scene);return}
   object=gltf.scene
   object.updateMatrixWorld(true)
   object.traverse(obj=>{
     if(obj.isMesh&&obj.material){
       const pos=obj.geometry.attributes.position
       const skip=Math.max(1,Math.ceil(pos.count/235))
       for(let i=0;i<pos.count;i+=skip) {
         point.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld)
         envelope.push(point.x,point.y,point.z)
       }
       if(obj.material.map)obj.material.map.anisotropy=4
       if(obj.material.emissiveMap)obj.material.emissiveIntensity=1.4
     }
   })
   group.add(object)
   pmrem=new THREE.PMREMGenerator(renderer)
   bg=new RoomEnvironment()
   radiance=pmrem.fromScene(bg,.04)
   scene.environment=radiance.texture;scene.environmentIntensity=.63
   bg.dispose();pmrem.dispose();bg=pmrem=null
   resize()
   if(renderer.compileAsync)renderer.compileAsync(scene,camera).then(()=>{loaded=true}).catch(()=>{loaded=true})
   else loaded=true
 },undefined,()=>{mount.classList.add('s-fallback')})
 on(canvas,'webglcontextlost',e=>{e.preventDefault();mount.classList.remove('s-ready');loaded=false},signal)
 on(canvas,'webglcontextrestored',()=>{loaded=!!object},signal)
 function dispose(){
   if(clean)return
   clean=true;loaded=false
   if(object)removeMesh(object)
   radiance?.dispose();pmrem?.dispose();bg?.dispose();renderer.dispose()
 }
 return {resize,frame,dispose}
}
