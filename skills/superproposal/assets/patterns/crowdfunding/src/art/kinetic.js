import {ready3d} from '../cinema/projection.js'
import {clamp,fade,on} from '../core/ui.js'

const tau=Math.PI*2
const vertex=`
attribute float accent;
varying vec3 eye;
varying vec3 normalV;
varying vec3 local;
varying float heat;
void main(){
  vec4 pos = modelViewMatrix * instanceMatrix * vec4(position,1.);
  mat3 orient=mat3(instanceMatrix);
  vec3 nn=normal/vec3(dot(orient[0],orient[0]),dot(orient[1],orient[1]),dot(orient[2],orient[2]));
  normalV=normalMatrix*orient*nn;
  eye=-pos.xyz;
  local=position;
  heat=accent;
  gl_Position=projectionMatrix*pos;
}`
const fragment=`
varying vec3 eye;
varying vec3 normalV;
varying vec3 local;
varying float heat;
uniform float time;
float band(float c,float w,float v){return 1.-smoothstep(.0,w,abs(c-v));}
void main(){
  vec3 v=normalize(eye),n=normalize(normalV);
  vec3 l=normalize(vec3(-.36,.82,.56));
  vec3 r=reflect(-v,n);
  float rim=pow(1.-max(dot(n,v),0.),3.3);
  float light=.48+.52*dot(n,l);
  float gradient=clamp(.44+.46*local.y+.21*local.z+.18*r.x,.0,1.);
  vec3 blue=mix(vec3(.008,.073,.28),vec3(.028,.266,.99),smoothstep(-.05,.86,light));
  blue=mix(blue,vec3(.44,.792,.985),gradient*gradient*.87);
  vec3 warm=mix(vec3(.68,.104,.018),vec3(1.,.565,.187),smoothstep(.0,.96,light));
  vec3 surface=mix(blue,warm,heat);
  float window=band(.21,.19,r.x*.14+r.y*.48+r.z*.38);
  float top=band(.82,.15,r.y-.27*r.x);
  float seam=band(-.45,.052,r.x*.3+r.y*.72+r.z*.06);
  float streak=band(.73,.032,r.x*.72+r.y*.15+r.z*.39);
  float crest=pow(smoothstep(.37,.5,max(abs(local.x),abs(local.z))),5.);
  float contact=smoothstep(-.44,.42,local.y)*.25+.75;
  surface*=contact;
  surface=mix(surface,vec3(.85,.942,1.),clamp(.31*rim+.28*window+.58*top+.63*seam+.42*streak+.11*crest,0.,.99));
  gl_FragColor=vec4(surface,1.);
}`
const count=84
function pose(out,kind,i,t,wave){
 const u=i/count,a=u*tau
 const phase=t*.38
 let x=0,y=0,z=0,rx=0,ry=0,rz=0,W=.086,H=.85,D=.32,heat=0
 if(kind===0){
   const day=Math.floor(i/12),inside=i%12
   H=wave[day]*1.63
   W=.269;D=.057
   x=.316*(day-3);z=(inside-5.5)*.075;y=H*.5-.73
   y+=.043*Math.sin(.84*t+i*.13)
   heat=day===6?1:0
 }else if(kind===1){
   const lane=Math.floor(i/21),slice=i%21
   let a=slice/20*tau*.91+lane*.83+phase
   const r=.91-lane*.05
   x=r*Math.cos(a);z=r*Math.sin(a);y=(lane-1.5)*.43+.13*Math.sin(a+lane*.76)
   ry=-a;W=.39;D=.152;H=.33
   heat=lane===3&&slice>14?1:0
 }else if(kind===2){
   const angle=a*3.16+phase
   const radius=1-.71*u
   x=Math.cos(angle)*radius;y=.94-1.91*u;z=Math.sin(angle)*radius
   ry=-angle;rx=.15;rz=-.19
   W=.34;H=.48;D=(1-u*.64)*.111
   heat=u>.76?1:0
 }else if(kind===3){
   const band=Math.floor(i/28),leaf=i%28
   const theta=(leaf/28)*tau+phase*.82
   const bend=band*2.094
   const r=.95
   const k=Math.sin(theta),m=Math.cos(theta)
   x=m*r;y=k*r*Math.cos(bend);z=k*r*Math.sin(bend)
   rx=bend;rz=theta+Math.PI*.5;W=.174;H=.21;D=.157
   heat=band===2&&leaf>15&&leaf<22?1:0
 }else if(kind===4){
   const ring=Math.floor(i/7),leaf=i%7
   const theta=ring/12*tau+phase
   const spin=theta+leaf*.018
   x=.785*Math.cos(spin);y=.785*Math.sin(spin);z=(leaf-3)*.062+.13*Math.sin(theta*3+t*.6)
   rz=spin+.32;ry=.34*Math.cos(2*theta+t*.64);rx=.25
   W=.77;H=.283;D=.044;heat=ring===9||ring===10?1:0
 }else if(kind===5){
   const day=Math.floor(i/28),u=(i%28)/27
   const theta=-1.14+u*2.45
   x=(day-1)*.664+.18*Math.cos(theta)
   y=(.56+.38*day)*Math.sin(theta)+(day-1)*.19+.04*Math.cos(t)
   z=.9*Math.cos(theta)-.5
   W=.49;H=.03+.027*day;D=.29;rx=-theta;rz=-.28
   heat=day===2?1:0
 }else{
   const th=a+phase*.67
   x=.895*Math.cos(th);y=.895*Math.sin(th);z=.191*Math.sin(th*3+phase)
   rx=.34;ry=th*1.5+phase;rz=th
   W=.62;H=.042;D=.48;heat=(i>66)?1:0
   out.position.set(x,y,z)
   out.rotation.set(rx,ry,rz,'ZXY')
   out.scale.set(W,H,D)
   return heat
 }
 out.position.set(x,y,z)
 out.rotation.set(rx,ry,rz,'XYZ')
 out.scale.set(W,H,D)
 return heat
}
export function kinetic(canvas,test,signal){
 const {T:THREE,RoundedBoxGeometry}=ready3d()
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
 if(!gl)return
 const r=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(29,1,.1,16)
 cam.position.set(0,0,6.1)
 const geo=new RoundedBoxGeometry(1,1,1,1,.07)
 const attr=new THREE.InstancedBufferAttribute(new Float32Array(count),1)
 geo.setAttribute('accent',attr)
 const mat=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{time:{value:0}}})
 const batch=new THREE.InstancedMesh(geo,mat,count)
 batch.frustumCulled=false;batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);attr.setUsage(THREE.DynamicDrawUsage)
 scene.add(batch)
 const obj=new THREE.Object3D(),a=new THREE.Object3D(),b=new THREE.Object3D()

 const part=new THREE.Matrix4(),mvp=new THREE.Matrix4(),local=new THREE.Matrix4(),vtx=new THREE.Vector3()
 function compose(){
   cam.updateProjectionMatrix();cam.updateMatrixWorld()
   batch.updateMatrixWorld(true)
   mvp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(batch.matrixWorld)
   let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity
   for(let i=0;i<count;i++){
     batch.getMatrixAt(i,part)
     local.multiplyMatrices(mvp,part)
     for(let j=0;j<8;j++){
       vtx.set((j&1)-.5,((j>>1)&1)-.5,((j>>2)&1)-.5).applyMatrix4(local)
       left=Math.min(left,vtx.x);right=Math.max(right,vtx.x)
       bottom=Math.min(bottom,vtx.y);top=Math.max(top,vtx.y)
     }
   }
   const fit=Math.min(1.13,1.83/(right-left),1.77/(top-bottom)),P=cam.projectionMatrix.elements
   P[0]*=fit;P[5]*=fit;P[8]+=(right+left)*fit*.5;P[9]+=(top+bottom)*fit*.5-.014
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
 }
 let dead=false,lost=false,last=-1,lastP=-2,angle=0,delta=0,drag
 on(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;canvas.parentElement.classList.remove('playing')},signal)
 on(canvas,'webglcontextrestored',()=>{lost=false},signal)
 on(canvas,'pointerdown',e=>{if(e.button)return;canvas.setPointerCapture?.(e.pointerId);drag=[e.clientX,angle];delta=0},signal)
 on(canvas,'pointermove',e=>{
   if(!drag)return
   let next=drag[1]+(e.clientX-drag[0])*.018
   delta=clamp(next-angle,-.1,.1);angle=next
 },signal)
 on(canvas,'lostpointercapture',()=>drag=null,signal)
 on(canvas,'dblclick',()=>{drag=null;delta=0;angle=0},signal)
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   r.setPixelRatio(Math.min(2.25,Math.max(1.7,devicePixelRatio),Math.sqrt(675000/(w*h))))
   r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
 }
 resize()
 const angles=[[.384,-.58,-.08],[.59,.26,-.30],[.45,-.17,.22],[-.18,-.42,.23],[-.38,.58,.24],[-.175,-.52,-.32],[-.50,.33,.06]]
 return {resize,frame(state,progress){
   const {p,t,reduced,x,y,dt}=state
   if(lost||dead)return
   if(reduced&&last===progress&&!drag&&Math.abs(delta)<.002&&angle===0)return
   if(!drag){
     if(reduced)angle=delta=0
     else{
       angle+=delta;delta*=Math.exp(-dt*6.5)
       if(Math.abs(p-lastP)>.001)angle*=Math.exp(-dt*6)
     }
   }
   const tm=reduced?0:t
   const from=Math.min(6,Math.floor(progress)),to=Math.min(6,from+1),f=progress-from
   const arc=4*f*(1-f)
   const line=j=>(1-f)*angles[from][j]+f*angles[to][j]
   batch.rotation.set(line(0)+y*.24+.046*Math.sin(tm*.93)+arc*.32,line(1)+x*.34+.111*Math.sin(tm*.76)+angle+arc*.63,line(2)+.032*Math.cos(tm*.8)-arc*.09)
   for(let i=0;i<count;i++){
     const u=pose(a,from,i,tm,test),v=pose(b,to,i,tm,test)
     obj.position.lerpVectors(a.position,b.position,f)
     obj.position.z+=arc*.49*Math.sin(i*.423)
     obj.scale.lerpVectors(a.scale,b.scale,f)
     obj.quaternion.slerpQuaternions(a.quaternion,b.quaternion,f)
     obj.updateMatrix()
     batch.setMatrixAt(i,obj.matrix)
     attr.setX(i,u+(v-u)*f)
   }
   batch.scale.setScalar(.965-arc*.067)
   batch.instanceMatrix.needsUpdate=true;attr.needsUpdate=true
   mat.uniforms.time.value=tm;compose();r.render(scene,cam)
   canvas.parentElement.classList.add('playing')
   last=progress;lastP=p
 },dispose(){
    if(dead)return
    dead=true;batch.dispose();geo.dispose();mat.dispose();r.dispose()
 }}
}
