// All rotations in radians. Fit the evaluated bounds before applying the authored camera track.
window.mountProduct = function(canvas){
 const T=window.Studio, host=canvas.parentElement;
 const plan=JSON.parse(host.dataset.track||'{}'),bindings=[];
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 function sample(rows,p){
  const i=rows.findIndex(r=>r[0]>=p);
  if(i<=0)return rows[i===0?0:rows.length-1].slice(1);
  const l=rows[i-1],r=rows[i],f=(p-l[0])/(r[0]-l[0]),w=f*f*(3-2*f);
  return l.slice(1).map((n,j)=>n+(r[j+1]-n)*w);
 }
 let key,held=false,offsetAt=0,returning=0,renderer,scene,camera,pivot,mixer,duration=0,drag=0,x=0,t=.8,visible=false;
 const max=Math.abs(+canvas.dataset.turn),clamp=a=>Math.max(-max,Math.min(max,a));
 const fallback=()=>{host.classList.remove('ready');canvas.dataset.state='fallback';canvas.tabIndex=-1};
 function draw(){
  if(!pivot||!visible)return;
  const a=Math.min(1,Math.max(0,t)),z=a*a*(3-2*a);
  const frames=camera.aspect<1&&plan.portrait||plan.camera;
  const [yaw,pitch,distance,sx,sy,light]=frames?sample(frames,a):[.65-.85*z,.22-.14*z,3.35-.8*z,0,0,3];
  pivot.rotation.y=drag+yaw;
  pivot.rotation.x=pitch;
  pivot.position.set(sx,sy,0);
  key.position.x=light;
  camera.position.z=distance*Math.max(1,1/camera.aspect);
  if(mixer){mixer._study.paused=false;mixer.setTime(duration*a)}
  for(const b of bindings){
   const x=sample(b.keys,a)[0]+b.offset;
   b.target[b.axis]=b.zero+x;
   if(b.control&&!b.adjusting)b.control.value=x;
  }
  canvas.dataset.parts=bindings.map(b=>b.target[b.axis].toFixed(3)).join(',');
  renderer.render(scene,camera);
  canvas.dataset.pose=[a,drag,camera.position.z].map(v=>v.toFixed(3)).join(',');
 }
 function resize(){
  if(!renderer||!canvas.clientHeight||!camera)return;
  camera.aspect=canvas.clientWidth/canvas.clientHeight;
  camera.updateProjectionMatrix();renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);draw();
 }
 async function init(){
  try{
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
   if(!gl||!T)return fallback();
   renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
   scene=new T.Scene();camera=new T.PerspectiveCamera(31,1,.01,100);
   const gltf=await new T.GLTFLoader().loadAsync(canvas.dataset.model);
   const item=gltf.scene,box=new T.Box3().setFromObject(item,true);
   const span=Math.max(...box.getSize(new T.Vector3()).toArray());
   if(!isFinite(span)||span<=0)throw Error('Invalid dimensions');
   const root=new T.Group();root.add(item);root.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-1);
   const env=new T.RoomEnvironment(),pm=new T.PMREMGenerator(renderer);
   scene.environmentIntensity=.54;scene.environment=pm.fromScene(env).texture;pm.dispose();env.dispose();
   key=new T.DirectionalLight(0xfff2df,1.45);key.position.set(3,5,4);
   pivot=new T.Group();pivot.add(root);pivot.scale.setScalar(1/span);
   scene.add(pivot,key,new T.HemisphereLight(0xffffff,0x909090,.38));
   if(gltf.animations.length){
    const clip=gltf.animations[0];duration=clip.duration;mixer=new T.AnimationMixer(item);
    const action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();mixer._study=action;
   }
   for(const part of plan.parts||[]){
    const obj=item.getObjectByName(part.name),[prop,axis]=part.property.split('.');
    if(!obj||!['rotation','position','scale'].includes(prop)||!['x','y','z'].includes(axis))throw Error('Check track '+part.name);
    const b={keys:part.keys,target:obj[prop],axis,zero:obj[prop][axis],offset:0};
    bindings.push(b);
    if(part.manual){
     const label=document.createElement('label'),input=document.createElement('input');
     label.textContent=part.manual;input.type='range';input.step='any';
     input.min=Math.min(...b.keys.map(r=>r[1]));input.max=Math.max(...b.keys.map(r=>r[1]));
     b.control=input;label.append(input);host.append(label);
     input.oninput=()=>{cancelAnimationFrame(returning);returning=0;b.adjusting=true;b.offset=+input.value-sample(b.keys,t)[0];offsetAt=t;draw()};
     input.onchange=input.onblur=()=>{b.adjusting=false};
    }
   }
   resize();host.classList.add('ready');canvas.dataset.state='ready';
   new ResizeObserver(resize).observe(canvas);
  }catch(err){console.warn('Model unavailable',err.message);fallback()}
 }
 let started=false;
 new IntersectionObserver(([v])=>{visible=v.isIntersecting;if(visible&&!started){started=true;init()}else draw()},{rootMargin:'70% 0px'}).observe(host);
 canvas.onwebglcontextlost=fallback;
 function rejoin(){
  cancelAnimationFrame(returning);
  const start=performance.now(),yaw=drag,parts=bindings.map(b=>b.offset);
  function frame(now){
   const q=reduced.matches?1:Math.min(1,(now-start)/340),k=1-q*q*(3-2*q);
   drag=yaw*k;bindings.forEach((b,i)=>b.offset=parts[i]*k);draw();
   returning=q<1?requestAnimationFrame(frame):0;
  }
  returning=requestAnimationFrame(frame);
 }
 canvas.onlostpointercapture=()=>{held=false;offsetAt=t};
 canvas.onpointerdown=e=>{cancelAnimationFrame(returning);returning=0;held=true;x=e.clientX;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){drag=clamp(drag+(e.clientX-x)*.009);x=e.clientX;draw()}};
 canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home'].includes(e.key)){e.preventDefault();cancelAnimationFrame(returning);returning=0;offsetAt=t;drag=e.key==='Home'?0:clamp(drag+(e.key==='ArrowLeft'?-.12:.12));draw()}};
 return p=>{
  if(t===p)return;
  t=p;
  if(!held&&!returning&&!bindings.some(b=>b.adjusting)&&Math.abs(t-offsetAt)>.025&&(drag||bindings.some(b=>b.offset)))rejoin();
  draw();
 };
};
