import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const clamp=v=>Math.max(0,Math.min(1,v)),mix=(a,b,t)=>a+(b-a)*t;
function fade(t,a,b){let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}

const reduced=matchMedia('(prefers-reduced-motion:reduce)');
async function studio(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.domElement.addEventListener('webglcontextlost',()=>{last?.[0].classList.remove('rendered')});
 renderer.domElement.addEventListener('webglcontextrestored',()=>requestAnimationFrame(paint));
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 const [file,picture]=await Promise.all([new GLTFLoader().loadAsync('media/device.glb?v=5.1'),new T.TextureLoader().loadAsync('media/sunflowers.webp')]);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,.002,18);
 const generator=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
 scene.environment=generator.fromScene(room,.05).texture;scene.environmentIntensity=.67;generator.dispose();room.dispose();
 const groups={};file.scene.updateMatrixWorld(true);
 for(const name of ['ENCLOSURE','PLATEN','CARRIAGE']){
  const source=file.scene.getObjectByName(name);const dst=groups[name]=new T.Group();scene.add(dst);
  const groupsByMat=new Map(),local=source.matrixWorld.clone().invert();
  source.traverse(m=>{
   if(!m.isMesh)return;
   const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
   g.applyMatrix4(local.clone().multiply(m.matrixWorld));
   if(!groupsByMat.has(m.material))groupsByMat.set(m.material,[]);
   groupsByMat.get(m.material).push(g)
  });
  for(const [mat,geos] of groupsByMat){
   if(name==='CARRIAGE'){
    if(mat.name==='Clear guard'){
      mat.transparent=true;mat.opacity=.13;mat.depthWrite=false;mat.side=T.DoubleSide;
    }
    if(mat.name==='Ferrule brass'){mat.envMapIntensity=1.4;mat.roughness=.265}
    if(mat.name.startsWith("Fluid ")){mat.emissive.copy(mat.color);mat.emissiveIntensity=.13}

    if(mat.name!=='Ferrule brass')mat.envMapIntensity=.46;
    if(mat.name==='Machined rim'){mat.metalness=.62;mat.roughness=.39;mat.color.setHex(0x6b707a)}
    if(mat.name==='Polished steel'){mat.metalness=.75;mat.roughness=.31}
    if(mat.name==='UV emitter'){mat.emissiveIntensity=1.05;}
   }
   if(mat.name==='Tinted piano glass'){mat.roughness=.295;mat.metalness=.44;mat.envMapIntensity=.46}
   if(mat.name==='Ceramic silver'){mat.roughness=.35;mat.metalness=.53}
   const joined=mergeGeometries(geos);dst.add(new T.Mesh(joined,mat));geos.forEach(g=>g.dispose());
  }
 }
 const bed=groups.PLATEN,head=groups.CARRIAGE;
 const key=new T.DirectionalLight(0xfff8ee,1.7),rim=new T.DirectionalLight(0xe1ecff,2.1);
 key.position.set(-2,4,2);rim.position.set(3,1,-3);scene.add(key,rim);
 const fill=new T.HemisphereLight(0xf3f4ff,0xaca49c,.38);
 scene.add(fill);
 const halo=new T.Mesh(new T.PlaneGeometry(.088,.046),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{power:{value:0}},
  vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 st;uniform float power;void main(){vec2 v=abs(st-.5);float beam=exp(-22.*v.x*v.x-27.*v.y*v.y);gl_FragColor=vec4(.18,.13,1.,beam*power);}'
 }));
 halo.position.set(-.056,.094,.035);head.add(halo);
 const lamp=new T.PointLight(0x8074ff,.019,.23,1.8);
 lamp.position.set(-.056,.089,.022);head.add(lamp);
 const bounceLight=new T.PointLight(0xa9c8ff,.001,.18,1.55);
  head.add(bounceLight);bounceLight.position.set(.018,.081,.061);
 const inner=new T.PointLight(0xe1eaff,.065,.37,1.7);inner.position.set(-.13,.195,.153);scene.add(inner);
 // The substrate moves in world space. The ink boundary stays at the carriage.
 picture.colorSpace=T.SRGBColorSpace;picture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const panel=new T.Mesh(new T.PlaneGeometry(.222,.222*6000/4719),new T.MeshBasicMaterial({map:picture,toneMapped:false}));
 panel.rotation.x=-Math.PI/2;panel.position.set(0,.07275,.0395);bed.add(panel);
 const mark={value:1},light={value:0},position={value:0},grade={value:1};
 panel.material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{mark,light,positionX:position,grade});
  s.fragmentShader='uniform float mark,light,positionX,grade;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float z=vMapUv.y;
   float f=smoothstep(mark-.015,mark+.012,z);
   vec3 base=mix(diffuseColor.rgb,vec3(.93,.91,.86),f);
   float dx=(vMapUv.x-.5)*.277-positionX;
   float l=exp(-pow(abs(z-mark)*12.,2.))*exp(-dx*dx*110.);
   float bounce=exp(-dx*dx*85.)*exp(-pow(abs(z-.53)*5.,2.));
   float dark=mix(.60+.40*pow(1.-z,1.4),1.,grade);
   diffuseColor.rgb=base*grade*dark+vec3(.23,.13,1.)*(light*l+bounce*(1.-grade)*.35);`);
 };
 function contact(parent,x,y,z,w,d,opacity){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{density:{value:opacity}},
  vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 v;uniform float density;void main(){vec2 p=abs(2.*v-1.);float r=pow(pow(p.x,3.5)+pow(p.y,3.5),1./3.5);gl_FragColor=vec4(.027,.019,.022,density*(1.-smoothstep(.33,1.,r)));}'});
  let mesh=new T.Mesh(new T.PlaneGeometry(w,d),mat);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);parent.add(mesh);
 }
 contact(scene,.04,-.002,-.01,1.21,.91,.4);contact(scene,0,-.001,0,.86,.67,.73);contact(bed,0,.0001,0,.43,.56,.52);
 return {renderer,draw(host,mode,t,dx,dy){
  const w=host.clientWidth,h=host.clientHeight;if(w<2||h<2)return;
  let aspect=w/h,mobile=aspect<.93;
  const dpr=Math.min(devicePixelRatio,1.8,2100/Math.max(w,h));
  const canvas=renderer.domElement;
  if(canvas.parentElement!==host){canvas.className='print-engine';host.append(canvas)}
  if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
  const F=(a,b)=>fade(t,a,b);
  let pitch=.34,az=.47,zoom=1,tx=0,ty=.155,tz=.115,offset=0,oy=0,depth=.31,swipe=.5,expose=1,into=0;
  let dist=Math.max(.96/aspect,.60)/(.4986)+.23;
  let fov=28;
  if(mode==='home'){
   const rise=F(.205,.55),pull=F(.27,.72),feed=F(.43,.68),eject=F(.68,.95),depart=F(1.12,1.53);
   depth=.328-.316*feed+.295*eject;
   pitch=mix(1.5707,.28,rise)+.075*eject;
   az=-.46*rise+.95*F(.44,.99)-.48*depart;
   const share=Math.min(1,.7865/aspect);
   const centre=.3675-.282*(1-share)*.25;
   ty=mix(.07275,.157,pull);tz=mix(mix(centre,.3675,F(0,.19)),.092,F(.23,.59));
   const close=Math.min(.279,.219/aspect)/.4986;
   const macro=mix(close,Math.max(.295,.237/aspect)/.4986,F(0,.20));
   dist=mix(macro,Math.max(1.45,(mobile?2.03:1.84)/aspect)+.28,pull*.65+rise*.35);
   dist*=1-depart*.58;
   oy=mobile?-.065*rise:-.048*rise;
   swipe=.5+.49*Math.sin((t-.53)*pi*10);
   expose=1-F(.56,.68)+F(.68,.90);
  }else{
   let retract=F(.385,.76),shift=F(.63,.94);
   swipe=.5-.28*Math.sin(t*pi*4);into=1-retract;
   pitch=.018+.32*retract;az=-.44*F(.49,.78);
   depth=.012+.307*F(.41,.805);
   ty=.112+.048*retract;tz=.04+.05*retract;
   dist=Math.max(1.44,1.81/aspect)+.25;
   dist*=1+shift*(mobile?.16:.64);
   offset=mobile?0:-.244*shift;oy=mobile?-.247*shift:0;
   expose=F(.41,.696);
  }
  const move=1-into;
  const damp=mode==='home'?F(.55,.94)*(1-F(1.12,1.42)):F(.68,.9);
  az+=dx*.16*move*damp;pitch+=dy*.085*move*damp;
  bed.position.z=depth;head.position.x=mix(-.099,.099,swipe);
  mark.value=expose*1.06-.03;light.value=Math.sin(pi*expose);position.value=head.position.x-.056;
  grade.value=.125+.875*fade(depth,.045,.26);
  halo.material.uniforms.power=.03+.75*into+.55*Math.sin(expose*pi);
  lamp.intensity=.0003+.019*into+.084*(1-Math.abs(expose-.5)*2);
  inner.intensity=.0015+.014*into;
  const tilt=mode==="inside"?F(.045,.32):1;
  const low=F(.21,.345)*(1-F(.39,.54));
  const closeZ=mix(.158,.208,F(.255,.37))-.083*low,closeY=mix(.274,.085,tilt)-.008*low;
  bounceLight.intensity=.00023+.0075*low;
  const side=mix(.092,-.062,F(.0,.36));
  const internal=fade(into,.33,.97);
  scene.environmentIntensity=mix(.69,.36,internal);
  key.intensity=mix(1.68,.53,internal);rim.intensity=mix(2.05,.57,internal);
  fill.intensity=mix(.36,.15,internal);
  renderer.toneMappingExposure=mix(1.04,.86,internal);
  cam.position.set(mix(dist*Math.sin(az)*Math.cos(pitch)+tx,head.position.x*.66+side,into),mix(ty+dist*Math.sin(pitch),closeY,into),mix(tz+dist*Math.cos(az)*Math.cos(pitch),closeZ,into));
  cam.fov=mix(fov,mobile?mix(84,72,tilt):mix(53,36,tilt)+4*low,into);
  cam.aspect=aspect;
  cam.setViewOffset(w,h,-w*offset,h*oy,w,h);cam.updateProjectionMatrix();
  cam.lookAt(mix(tx,head.position.x*.79,into),mix(ty,mix(.194,.116,tilt)-.016*low,into),mix(tz,mix(.003,.016,tilt)+.009*low,into));
  renderer.render(scene,cam);if(renderer.getContext().isContextLost())return;host.classList.add('rendered');host.dataset.frame=t.toFixed(3)
 }};
}
const pi=Math.PI;
let active,last,dx=0,dy=0,raf=0;
function paint(){raf=0;if(!active||!last)return;active.draw(...last,dx,dy)}
function update(el,key,value){
 if(last&&last[0]!==el){last[0].classList.remove('rendered');dx=dy=0}
 last=[el,key,value];if(!raf)raf=requestAnimationFrame(paint)
}
window.press3D=update;
if(!reduced.matches){
 const start=()=>studio().then(s=>{active=s;paint()}).catch(e=>{document.documentElement.dataset.fallback=e.name;console.warn('3D unavailable',e.message)});
 const chamber=document.querySelector('.voice-scroll');
 if(!chamber)start();
 else {
   // Warm the WebGL scene only as the horizontal strip approaches the print chamber.
   const load=()=>{if(scrollY+3*innerHeight< (matchMedia('(max-width:820px)').matches?chamber.getBoundingClientRect().top+scrollY:8.6*innerHeight))return;
    removeEventListener('scroll',load);removeEventListener('pageshow',load);start()};
   addEventListener('scroll',load,{passive:true});addEventListener('pageshow',load);load()
 }
 addEventListener('pointermove',e=>{
  if(!active||!last||e.pointerType==='touch')return;
  const [host,key,t]=last;
  if((key==='home'&&(t<.74||t>1.31))||(key==='inside'&&t<.83))return;
  const rect=host.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight)return;
  dx=(e.clientX/innerWidth-.5);dy=(e.clientY/innerHeight-.5);
  if(!raf)raf=requestAnimationFrame(paint)
 },{passive:true});
 addEventListener('resize',()=>{if(!raf)raf=requestAnimationFrame(paint)});
}
