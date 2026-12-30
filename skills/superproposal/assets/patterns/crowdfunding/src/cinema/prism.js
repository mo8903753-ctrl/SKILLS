import {projection} from './projection.js'
import {clamp,fade,lerp,on} from '../core/ui.js'
import {money,num} from '../model/finance.js'

const start=.24, end=.69, finish=.95
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

function priceStory(plan){ return patternInput("cinema/prism.priceStory", arguments[0]) }

function dialTicks(){
  return Array.from({length:161},(_,i)=>{
    const j=i-80
    return '<i style="transform:rotate('+j*1.8+'deg)"'+(j%10===0?' class="prism-major"':'')+'></i>'
  }).join('')
}
const reading=({heading,expression,caption})=>`<h2>${heading}</h2><p><span>${expression}</span><small>${caption}</small></p>`

export function markup(plan,def){
  const story=priceStory(plan)
  if(!story)return ''
  const {tiers,lead,intro,result}=story
  return `<div class="prism-stage" aria-label="待填">
    <div class="prism-field">
      <div class="prism-arc">
        <div class="prism-wheel" aria-hidden="true">${dialTicks()}</div>
        <div class="prism-pin" aria-hidden="true"><i></i></div>
        ${tiers.map(r=>`<button type="button" class="prism-notch" hidden aria-label="${r.spoken.replaceAll('"','&quot;')}"><span>${r.price}</span>${r.tentative?'<em>待填</em>':''}</button>`).join('')}
      </div>
      <div class="prism-light" aria-hidden="true"></div>
      <canvas class="prism-optics" aria-hidden="true"></canvas>
      <div class="prism-glass" aria-hidden="true">
        ${tiers.map((r,i)=>`<div class="prism-pane" ${i===lead?'':'hidden'}><b>${r.price}</b></div>`).join('')}
      </div>
      <div class="prism-touch" aria-hidden="true"></div>
      <div class="prism-text" aria-live="polite" aria-atomic="true">${reading(intro)}</div>
      <div class="prism-controls">
        <button type="button" class="prism-prev" aria-label="待填"><i></i></button>
        <button type="button" class="prism-next" aria-label="待填"><i></i></button>
      </div>
      <div class="sr-only">${tiers.map(r=>'<p>'+r.spoken+'</p>').join('')}<p>${result.heading} ${result.price}</p></div>
    </div>
  </div>`
}

const glassVertex=`
uniform float uDepth,uPhase,uCurve,uFlex;
varying vec3 vPoint,vNormal,vEye;
vec3 bend(vec3 p){
  float bulge=(1.-p.x*p.x)*(1.-p.y*p.y);
  vec2 drift=sin(p.yx*3.1+vec2(uPhase,-uPhase*.73));
  vec2 xy=p.xy*(1.+uFlex*.019*drift)+uFlex*.008*drift;
  float ripple=.043*bulge+.019*sin(3.2*p.x+1.7*p.y+uPhase)+.012*cos(4.3*p.y-uPhase);
  float z=p.z+uCurve*(p.x*p.x-.32)+uFlex*ripple*p.z/uDepth;
  return vec3(xy,z);
}
void main(){
  vec3 cut=vec3(.78125,.78125,.333333);
  vec3 radius=vec3(.215,.215,min(.105,uDepth*.78));
  vec3 base=clamp(position,-cut,cut);
  vec3 dir=normalize((position-base)/(1.-cut));
  vec3 p=base*(vec3(1.,1.,uDepth)-radius)/cut+dir*radius;
  vec3 n=normalize(dir/radius);
  vec3 t=normalize(cross(n,abs(n.y)<.91?vec3(0.,1.,0.):vec3(1.,0.,0.)));
  vec3 b=cross(n,t);
  vec3 dt=bend(p+.002*t)-bend(p-.002*t);
  vec3 db=bend(p+.002*b)-bend(p-.002*b);
  vNormal=normalize(cross(dt,db));
  vPoint=bend(p);
  vEye=normalize(vec3(0.,0.,1.)*mat3(modelViewMatrix));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vPoint,1.);
}`

const glassFragment=`
uniform mat4 modelMatrix;
uniform sampler2D uPrint,uAverage;
uniform float uDepth,uPhase,uCurve,uMix,uInk,uBlue,uOffset,uAlpha;
uniform vec2 uLook;
varying vec3 vPoint,vNormal,vEye;
float sq(float a){return a*a;}
float lobe(float x,float width){return exp(-sq(x/width));}
float fresnel(float cosine){
  float r=1.-clamp(cosine,0.,1.);
  return .042+.958*r*r*r*r*r;
}
vec3 studio(vec3 ray){
  vec3 d=normalize(mat3(modelMatrix)*ray);
  float k=d.y+.26*d.x+.11*sin(4.*d.x+uPhase)+.15*uLook.y;
  vec3 c=mix(vec3(.007,.009,.022),vec3(.65,.71,.86),smoothstep(-.55,.69,k));
  c*=1.-.94*smoothstep(.065,.12,k)*(1.-smoothstep(.23,.52,k));
  c+=vec3(1.,.96,.9)*(1.7*lobe(k+.44,.065)+2.9*lobe(k-.49,.017));
  c+=vec3(.6,.76,1.)*(1.8*lobe(d.x-.67+.07*uLook.x,.034)+.4*lobe(k+.25,.14));
  c+=vec3(1.,.64,.28)*lobe(d.x+.71,.08)*smoothstep(.02,.45,d.y);
  return c;
}
vec3 silk(vec2 q, float spread){
  float phase=uPhase+uOffset;
  float wave=.28*sin(phase)+.21*sin(2.2*q.x+phase)+.16*q.x*q.x;
  float k=q.y+.57*q.x-wave+.32+.47*uLook.y+.28*uLook.x;
  float other=.92-q.y+.46*q.x+.28*cos(3.*q.x-phase);
  float f=min(k,other+.49)-.08*exp(-9.*abs(k-other-.49));
  float soft=.105+spread*.10;
  vec3 shadow=mix(vec3(.006,.008,.026),vec3(.19,.225,.31),lobe(f+.7,.33));
  vec3 pearl=mix(vec3(.10,.11,.165),vec3(.91,.946,1.),lobe(f-.39,.55));
  pearl+=.25*lobe(q.x+.58,.53);
  vec3 c=mix(shadow,pearl,smoothstep(-soft,soft,f));
  c+=vec3(1.,.47,.15)*lobe(f+soft*1.17,soft*.63);
  c+=vec3(1.2,1.36,1.48)*lobe(f+soft*.42,soft*.63);
  c+=vec3(.1,.43,.97)*lobe(f-soft*.18,soft*.53);
  c*=1.-.67*lobe(f-soft*.82,soft*.45);
  c+=vec3(.91,.055,.035)*lobe(f-soft*1.28,soft*.37);
  c+=vec3(.83,.72,.07)*lobe(f-soft*1.66,soft*.34);
  return c;
}
vec3 exitNormal(vec3 p,vec3 limit){
  vec3 r=vec3(.215,.215,min(.105,uDepth*.78));
  vec3 edge=max(abs(p)-limit+r,0.)/(r*r);
  return normalize(sign(p)*edge+vec3(.00001));
}
vec2 printUV(vec3 d,vec3 p,float signZ){
  float t=(.28*signZ*uDepth-p.z)/(sign(d.z)*max(.18,abs(d.z))+.00001);
  vec2 point=p.xy+d.xy*t;
  point.x*=signZ;
  return point*vec2(.64,1.58)+.5;
}
float ink(vec2 uv){
  vec2 a=abs(uv-.5);
  vec2 st=clamp(uv,0.,1.);
  return (1.-smoothstep(.473,.5,max(a.x,a.y)))*
     mix(texture2D(uPrint,st).a,texture2D(uAverage,st).a,uMix);
}
void main(){
  vec3 V=normalize(vEye);
  vec3 N=normalize(vNormal);
  vec3 p=vPoint;
  float cosine=max(0.,dot(N,V));
  vec3 bounced=reflect(-V,N);
  vec3 d=refract(-V,N,1./1.515);
  vec3 halfBox=vec3(1.,1.,uDepth);
  vec3 local=p;
  local.z-=uCurve*(p.x*p.x-.32);
  local=clamp(local,-halfBox+.0001,halfBox-.0001);
  vec3 dist=(halfBox-sign(d)*local)/max(abs(d),vec3(.0001));
  float path=min(dist.x,min(dist.y,dist.z));
  vec3 farPoint=local+path*d;
  vec3 back=exitNormal(farPoint,halfBox);
  back.x-=2.*uCurve*farPoint.x*back.z;
  back=normalize(back);
  vec3 thru=refract(d,-back,1.515);
  float tir=1.-step(.1,dot(thru,thru));
  vec3 internal=reflect(d,back);
  vec3 outRay=mix(thru,internal,tir);
  vec3 world=normalize(mat3(modelMatrix)*outRay);
  vec2 q=farPoint.xy+.49*world.xy+.6*N.xy+.22*bounced.xy;
  float bend=1.-cosine;
  vec3 transmitted=silk(q,bend);
  // A narrow band of the rear softbox breaks up into spectral lines.
  float dispersion=(.018+.089*bend)*(.36+path);
  vec2 delta=(N.xy-d.xy+.22*world.xy)*dispersion;
  transmitted.r=silk(q+delta,bend).r;
  transmitted.b=silk(q-delta,bend).b;
  float side=smoothstep(.65,.99,max(abs(local.x),abs(local.y)));
  float mirror=max(tir*.9,fresnel(cosine)+side*.19);
  vec3 silver=studio(bounced);
  vec3 glass=mix(transmitted,studio(internal),.74*tir);
  glass*=exp(-path*vec3(.18,.108,.027));
  glass=mix(glass,glass*vec3(.09,.24,.96)+vec3(.001,.022,.16),uBlue*.79);
  glass=mix(glass,silver,clamp(mirror,0.,1.));
  float front=smoothstep(.47,.91,abs(N.z))*smoothstep(.27,.79,abs(V.z));
  vec2 pool=p.xy*vec2(.99,1.87);
  float windowLight=(1.-smoothstep(.23,.97,sqrt(length(pool*pool))))*front*uInk;
  glass=mix(glass,vec3(.88,.92,1.),windowLight*.86);
  float face=V.z<0.?-1.:1.;
  vec2 st=printUV(d,p,face);
  vec2 split=(N.xy+.18*d.xy)*(.014+.12*bend);
  vec3 dye=vec3(ink(st+split),ink(st),ink(st-split))*uInk*front;
  vec3 lettering=mix(vec3(.002,.003,.015),vec3(.004,.038,.57),uMix);
  glass=mix(glass,lettering,dye);
  glass+=.019*silver*front+.14*silver*pow(bend,3.);
  gl_FragColor=vec4(max(glass,vec3(.0)),uAlpha);
  #include <colorspace_fragment>
}`

function printPlate(T,text,font){
  const sheet=document.createElement('canvas')
  sheet.width=1024
  sheet.height=416
  const ctx=sheet.getContext('2d')
  const plate=new T.CanvasTexture(sheet)
  function paint(){
    ctx.clearRect(0,0,sheet.width,sheet.height)
    ctx.font='560 390px '+font
    ctx.fillStyle='white'
    ctx.letterSpacing='-20px'
    const m=ctx.measureText(text)
    const scale=Math.min(900/m.width,338/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent))
    ctx.save()
    ctx.translate(512,208)
    ctx.scale(scale,scale)
    ctx.fillText(text,-m.width/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)
    ctx.restore()
    plate.needsUpdate=true
  }
  paint()
  return {plate,paint}
}
function optics({T,renderer},story,canvas,state){
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,60000)
  camera.position.z=30000
  const scene=new T.Scene()
  const geometry=new T.BoxGeometry(2,2,2,64,64,12)
  const font=getComputedStyle(canvas).getPropertyValue('--title').trim()||'sans-serif'
  const prints=[...story.tiers,story.result].map(r=>printPlate(T,r.price,font))
  let disposed=false
  if(document.fonts?.status==='loading')document.fonts.ready.then(()=>{
    if(!disposed)prints.forEach(p=>p.paint())
  })
  const layers=story.tiers.map((tier,i)=>{
    const uniforms={uLook:{value:new T.Vector2()},uPrint:{value:prints[i].plate},uAverage:{value:prints.at(-1).plate}}
    for(const name of ['Depth','Phase','Curve','Flex','Mix','Ink','Blue','Offset','Alpha'])uniforms['u'+name]={value:0}
    const material=new T.ShaderMaterial({uniforms,vertexShader:glassVertex,fragmentShader:glassFragment,transparent:true})
    const mesh=new T.Mesh(geometry,material)
    mesh.frustumCulled=false
    scene.add(mesh)
    return mesh
  })
  let width=0,height=0
  return {
    render(){
      const {w,h,poses}=state
      if(!poses||!w||!h)return false
      if(width!==w||height!==h){
        width=w;height=h
        camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2
        camera.updateProjectionMatrix()
      }
      for(const [i,mesh] of layers.entries()){
        const a=poses[i]
        mesh.visible=a.alpha>.002
        if(!mesh.visible)continue
        mesh.position.set(a.cx-w/2,h/2-a.cy,a.z)
        mesh.rotation.set(a.rx,a.ry,a.rz,'ZXY')
        mesh.scale.setScalar(a.size/2)
        mesh.renderOrder=a.z
        const u=mesh.material.uniforms
        u.uLook.value.set(state.x,state.y)
        u.uDepth.value=a.depth
        u.uPhase.value=a.phase
        u.uCurve.value=a.curve
        u.uFlex.value=a.flex
        u.uMix.value=state.average
        u.uInk.value=a.ink
        u.uBlue.value=a.blue
        u.uOffset.value=(i-story.lead)*1.8
        u.uAlpha.value=a.alpha
      }
      renderer.render(scene,camera)
    },
    dispose(){
      disposed=true
      layers.forEach(m=>m.material.dispose())
      geometry.dispose()
      prints.forEach(p=>p.plate.dispose())
    }
  }
}

const mod=(i,n)=>((i%n)+n)%n
const distance=(i,position,n)=>n<3?i-position:mod(i-position+n/2,n)-n/2
const pi=Math.PI
function dialPosition(p,n){
  const step=clamp((p-start)/(end-start))*Math.max(n-1,0)
  return Math.floor(step)+fade(.21,.79,step%1)
}
function measure(w,h,unit){
  const portrait=w<=h+48*unit
  const tight=h<410*unit
  const narrow=w<=540&&portrait&&!tight
  const radius=Math.max(w*.654,Math.min(w*.87,h*.61),unit*290)
  const pitch=pi/10
  const hero=Math.min(w*.75,h*(narrow ? .49:tight ? .52:portrait ? .55:.59))
  const face=Math.min(w*(portrait ? .622:.34),h*(tight||narrow ? .37:.432))
  const stride=Math.min(w*.576,Math.max(face*1.12,w*.305))
  return {w,h,radius,pitch,hero,face,stride,tight,portrait,narrow}
}

function choreograph(layout,story,p,x,y,time,reduced){
  const {w,h,hero,face,stride,tight,narrow}=layout
  const {tiers,lead}=story,n=tiers.length
  const position=dialPosition(p,n)
  const open=fade(.105,.238,p)
  const fan=fade(.725,.833,p)
  const stack=fade(.835,.944,p)
  const arc=open*(1-fan)
  const average=fade(.835,.918,p)
  const yaw=x*.126, tilt=y*.103
  const idle=reduced?0:Math.sin(time*.72)
  const drift=reduced?0:Math.sin(time*.43)
  const focus=Math.round(position)
  const apex=tight ? .175:.188
  const mid=narrow ? .521:tight ? .555:.558
  const center=narrow ? .445:.475
  const dialY=h*lerp(.99,apex,fade(.035,.84,arc))
  const poses=tiers.map((r,i)=>{
    const main=i===lead
    const d=distance(i,position,n), side=clamp(Math.abs(d)), dir=Math.sign(d)
    const order=n>1?(i-(n-1)/2)/(n-1):0
    const peel=main?open:fade(.11+.026*Math.abs(order),.236,p)
    const reveal=n<3?1:1-fade(1.06,Math.min(1.81,n/2),Math.abs(d))
    const travel=dir*(Math.sin(side*1.22)/Math.sin(1.22)+Math.max(0,Math.abs(d)-1)*.5)
    const rowSize=face*(1-.13*side)
    const fanSize=Math.min(hero*.70,w*.648)
    const heroSize=hero*(.92+.08*fade(0,.072,p))
    const depth=lerp(lerp(.19,.112,peel),.09,fan)+stack*.36
    const spread=lerp(lerp(heroSize,rowSize,peel),fanSize,fan)
    const size=lerp(spread,hero*.89,stack)*(1-.32*Math.sin(stack*pi)-.11*Math.sin(fan*pi))
    const cx=w/2+lerp(stride*travel*peel,order*fanSize*.49,fan)*(1-stack)
    const cy=h*lerp(lerp(center,mid+.018*side,peel),center+order*.295,fan)*(1-stack)+h*center*stack
    const z=lerp(lerp(main?0:-hero,-side*face*.67,peel),order*fanSize,fan)*(1-stack)+(main?0:-size*.18)*stack
    const introTurn=.32*(1-fade(0,.075,p))+.36*Math.sin(pi*open)
    const twist=reduced?0:(main?introTurn:(1-peel)*pi*1.22*dir)
    const flip=reduced?0:pi*fade(.26,.97,stack)
    const rx=tilt+.023*idle+lerp(.04+.06*side*arc,1.39,fan)*(1-fade(0,.7,stack))+stack*.16
    const ry=yaw+.022*drift+twist+lerp(-dir*side*.86*peel,-.035,fan)*(1-stack)+flip+.30*stack
    const rz=(reduced?0:-.075*Math.sin(pi*peel)+.035*d*arc-.075*fan*(1-stack)-.048*stack)
    const alpha=main?lerp(1,reveal,arc):peel*lerp(reveal,1,fan)*(1-fade(.877,.925,p))
    const ink=main?
      lerp(.4+.6*fade(0,.065,p),1-.74*side,open)*(1-fade(.73,.803,p))+fade(.905,.955,p):
      fade(.164,.232,p)*(1-.74*side)*(1-fade(.73,.803,p))
    const phase=(reduced?0:time*.35+5.6*p+1.5*open+stack*3.3)+d*.58*arc
    return {cx,cy,z,size,rx,ry,rz,depth,alpha,ink,phase,d,
      flex:lerp(.94,.37,stack),curve:arc*lerp(.044,.224,side),
      blue:clamp(side*arc*.84+stack*.60+fan*(1-stack)*(.49+.78*order))}
  })
  return {poses,position,focus,average,dialY,arc,stack,fan}
}

export function mount(root,plan,api,def){
  const story=priceStory(plan)
  if(!story)return {frame(){},resize(){},dispose(){}}
  const {tiers,lead,intro,result}=story,n=tiers.length
  const q=selector=>root.querySelector(selector)
  const field=q('.prism-field'),canvas=q('.prism-optics'),touch=q('.prism-touch')
  const dial=q('.prism-arc'),wheel=q('.prism-wheel'),text=q('.prism-text'),light=q('.prism-light')
  const notches=[...root.querySelectorAll('.prism-notch')],panes=[...root.querySelectorAll('.prism-pane')]
  const stops=[.067,...tiers.map(r=>r.stop),finish]
  let layout,state={},page=0,drag=null,dead=false,lastCopy=intro
  const rig=projection(canvas,api,kit=>optics(kit,story,canvas,state))
  function resize(){
    const w=field.clientWidth,h=field.clientHeight
    if(!w||!h)return
    const unit=parseFloat(getComputedStyle(field).fontSize)/16||1
    layout=measure(w,h,unit)
    dial.style.setProperty('--prism-radius',layout.radius+'px')
    field.classList.toggle('prism-tight',layout.tight)
    rig.resize()
  }
  resize()

  function step(delta){
    api.go(stops[mod(page+delta,stops.length)])
  }
  const listen=(node,type,fn)=>on(node,type,fn,api.signal)
  listen(q('.prism-prev'),'click',()=>step(-1))
  listen(q('.prism-next'),'click',()=>step(1))
  notches.forEach((node,i)=>listen(node,'click',()=>api.go(tiers[i].stop)))
  function tap(x){
    const {w,poses,arc}=state
    if(arc>.8){
      const hit=poses.findIndex(a=>a.alpha>.55&&Math.abs(x-a.cx)<a.size*.48)
      if(hit>=0&&hit!==page-1){api.go(tiers[hit].stop);return}
    }
    step(x<w*.32?-1:1)
  }
  function grab(e,selected){
    if(!layout||!state.poses||drag||e.isPrimary===false||e.button!==0)return
    const local=e.clientX-field.getBoundingClientRect().left
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,local,moved:false,index:page,selected}
    touch.setPointerCapture(e.pointerId)
  }
  listen(touch,'pointerdown',e=>grab(e))
  notches.forEach((node,i)=>listen(node,'pointerdown',e=>grab(e,i)))
  listen(touch,'pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved){
      if(Math.abs(dx)+Math.abs(dy)<7)return
      if(Math.abs(dy)>Math.abs(dx)){release();return}
      drag.moved=true
      touch.classList.add('prism-dragging')
    }
    const point=clamp(drag.index-dx/(layout.stride*.76),0,n+1)
    const left=Math.floor(point)
    drag.target=stops[Math.round(point)]
    api.go(lerp(stops[left],stops[Math.min(n+1,left+1)],point-left),{instant:true})
  })
  function release(){
    const old=drag
    drag=null
    if(old&&touch.hasPointerCapture(old.id))touch.releasePointerCapture(old.id)
    touch.classList.remove('prism-dragging')
  }
  listen(touch,'pointerup',e=>{
    if(e.pointerId!==drag?.id)return
    const {moved,target,local,selected}=drag
    release()
    if(moved)api.go(target)
    else if(selected!=null)api.go(tiers[selected].stop)
    else tap(local)
  })
  for(const ev of ['pointercancel','lostpointercapture'])listen(touch,ev,e=>{
    if(e.pointerId===drag?.id)release()
  })
  function frame(s){
    if(dead)return
    if(!s.view){if(drag)release();rig.frame(s);return}
    if(!layout)resize()
    if(!layout)return
    const {w,h,pitch,radius}=layout
    const x=s.reduced?0:s.x||0,y=s.reduced?0:s.y||0
    const p=clamp(s.p)
    const show=choreograph(layout,story,p,x,y,s.t||0,s.reduced)
    const {arc,position,focus,dialY,poses,stack,fan}=show
    Object.assign(state,show,{w,h,x,y})
    const next=p<.179?0:p>.774?n+1:focus+1
    const copy=next===0?intro:next===n+1?result:tiers[focus]
    page=next
    if(copy!==lastCopy){
      text.innerHTML=reading(copy)
      lastCopy=copy
    }
    dial.style.transform='translate3d(0,'+dialY+'px,0)'
    dial.style.opacity=arc
    wheel.style.transform='rotate('+(-(position%1)*pitch)+'rad)'
    const change=1-Math.abs(position-focus)*2
    text.style.setProperty('--prism-read',String(.48+.52*change))
    const fallback=!canvas.classList.contains('is-rendered')
    for(const [i,notch] of notches.entries()){
      const a=poses[i],theta=a.d*pitch
      const visible=arc>.938&&Math.abs(a.d)<1.47
      notch.hidden=!visible
      if(visible){
        notch.style.transform='rotate('+theta+'rad) translateY('+(-radius)+'px) translateX(-50%)'
        notch.setAttribute('aria-pressed',String(i===focus))
        notch.style.opacity=fade(.938,.995,arc)*(1-fade(1,1.47,Math.abs(a.d)))
      }
      if(!fallback)continue
      const pane=panes[i]
      pane.hidden=a.alpha<.01
      if(pane.hidden)continue
      pane.style.width=a.size+'px'
      pane.style.zIndex=String(20+Math.round(10*a.z/Math.max(w,h)))
      pane.style.opacity=a.alpha
      pane.style.transform='translate3d('+a.cx+'px,'+a.cy+'px,0) translate(-50%,-50%) rotate('+(-a.rz)+'rad) rotateX('+a.rx+'rad) rotateY('+a.ry+'rad)'
      pane.style.setProperty('--prism-shine',(44+21*Math.sin(a.phase)+18*x)+'%')
      const digits=pane.firstElementChild
      digits.style.opacity=a.ink
      digits.style.transform=Math.cos(a.ry)<0?'scaleX(-1)':'none'
      const label=stack>.45?result.price:tiers[i].price
      if(digits.textContent!==label)digits.textContent=label
    }
    const center=poses[page===0||page===n+1?lead:focus]
    light.style.top=(center.cy+center.size*.52)+'px'
    light.style.transform='translate(-50%,-50%) translateX('+x*center.size*.07+'px)'
    light.style.width=center.size*1.25+'px'
    light.style.opacity=.42+.29*stack-.25*fan*(1-stack)
    rig.frame(s)
  }
  function dispose(){
    if(dead)return
    dead=true
    release()
    rig.dispose()
  }
  api.signal.addEventListener('abort',dispose,{once:true})
  return {frame,resize,dispose}
}
