// Cylindrical corridor in world units. Both walls share the same moving eye.
// The room is unrolled in exhibit pitches, so only off-screen works wrap.
import {clamp,fade,lerp,cycle} from '../core/ui.js'
const R=9.3, pitch=1.62, unit=560, half=Math.PI/2
const clampAngle=a=>clamp(a,-half+.001,half-.001)
const project=(cx,f,yaw,bearing)=>cx+f*Math.tan(clampAngle(bearing-yaw))
const damp=(x,y,rate,dt)=>Math.abs(x-y)<.00003?y:lerp(x,y,1-Math.exp(-rate*dt))

function layout(w,h,position,works){
 const aspect=w/h,wide=fade(.5,1.55,aspect)
 const f=lerp(.94,.54,wide)*w
 const r=R-clamp(1.57+.066*wide+Math.max(0,aspect-1.6)*.64,1.57,3.1)
 const yaw=lerp(.56,-.11,wide)
 const inner=r*Math.cos(.64)
 // At normal incidence the nearest work is just clear of the controls.
 const first=lerp(2.1,3.012,wide)+Math.min(.69,Math.max(0,aspect-1.6)*.74)
 const paintings=works.map((work,i)=>{
   const d=cycle(i-position+4.62-wide,works.length)-4.62+wide
   const inside=d<wide-2.36
   const radius=inside?inner:R
   // Leave a blind interval behind the near corner when a frame changes walls.
   const nearSlot=d+4-wide
   const arc=inside?1.5+nearSlot*(nearSlot<0?1.8:1.52):first+d*lerp(1.4,pitch,wide)
   const width=Math.min(lerp(1.215,1.34,wide),1.025*work.ratio)
   return {inside,radius,a:arc/radius,width,height:width/work.ratio}
 })
 return {r,inner,yaw,f,paintings}
}

// The first stop is a view normal to the actual canvas. The second moves
// it aside for the editorial text. Reversing the lens retraces the same path.
function camera(scene,w,h,index,look,read,x,y){
 const item=scene.paintings[index],sign=item.inside?-1:1
 const aspect=w/h,phone=aspect<=.96,small=phone&&h<=735
 const lens=lerp(scene.f,Math.max(w*.91,h*.8),read)
 const roomY=h*(.483+.009*y)
 const cx=w*(.5-(phone?0:.213)*read),cy=lerp(roomY,lerp(h*(phone?.388:.393),h*(phone?(small?.209:.277):.5),read),look)
 const frontScale=Math.min(w*(phone?.91:.665)/item.width,h*(phone?.39:.515)/item.height)
 const detailScale=phone?Math.min(w*.65/item.width,h*(small?.239:.319)/item.height):Math.min(w*.414/item.width,h*.58/item.height)
 const distance=lens/lerp(frontScale,detailScale,read)
 const r=lerp(scene.r,item.radius-sign*distance,look)
 const phi=item.a*look
 const turn=item.a-phi
 const toward=Math.atan2(item.radius*Math.cos(turn)-r,item.radius*Math.sin(turn))
 const pan=scene.yaw+x*.042
 const yaw=lerp(pan,toward,look)+x*.011*look*(1-read)
 return {cx,cy,f:lens,r,phi,yaw,c:Math.cos(yaw),s:Math.sin(yaw),inner:scene.inner}
}

function architecture(root){
 const find=q=>root.querySelector(q)
 const floor=find('.room-floor'),outer=find('.room-wall'),inner=find('.room-return path')
 // A ray hits the outer cylinder on the far root and the inner one on
 // the near root. Sample more densely at the silhouette of the near wall.
 function arc(cam,radius,near,left,right){
   const {cx,cy,f,r,c,s}=cam,top=[],bottom=[]
   const steps=near?44:58
   for(let j=0;j<=steps;j++){
     const t=near?.5-.5*Math.cos(Math.PI*j/steps):j/steps
     const x=lerp(left,right,t),u=(x-cx)/f,b=r*(s+c*u),a=1+u*u
     const e=Math.sqrt(Math.max(0,b*b+(radius*radius-r*r)*a))
     const k=f/Math.max(.01,((near?-e:e)-b)/a)
     top.push(x.toFixed(2)+','+(cy-1.237*k).toFixed(2))
     bottom.push(x.toFixed(2)+','+(cy+1.04*k).toFixed(2))
   }
   return {top,bottom}
 }
 return (cam,w,h)=>{
   const {cx,f,r,inner:ri,yaw}=cam
   const shell=arc(cam,R,false,-2,w+2)
   floor.setAttribute('d','M'+shell.bottom.join('L')+'V'+(h+2)+'H-2Z')
   outer.setAttribute('d','M'+shell.top.join('L')+'L'+shell.bottom.reverse().join('L')+'Z')
   const angle=Math.acos(clamp(ri/r))
   const left=Math.max(-2,project(cx,f,yaw,-Math.PI+angle)),right=Math.min(w+2,project(cx,f,yaw,-angle))
   if(left>=right){inner.setAttribute('d','');return}
   const ret=arc(cam,ri,true,left,right)
   inner.setAttribute('d','M'+ret.top.join('L')+'L'+ret.bottom.reverse().join('L')+'Z')
 }
}
// Place labels below the projected lower edge, without applying the
// painting's foreshortening to the glyphs. No DOM measurements during scroll.
function caption(node,cam,item,depth,side,A,B,look,read,alpha,w,h,active,work){
 const {cx,cy,f,inner,r,yaw}=cam
 const tangent=Math.acos(clamp(inner/r))
 const wallEnd=project(cx,f,yaw,-tangent)
 const left=cx+f*(side-item.width*.5*A)/(depth-item.width*.5*B)
 const right=cx+f*(side+item.width*.5*A)/(depth+item.width*.5*B)
 const start=Math.max(left,6,item.inside?0:wallEnd+3)
 const end=Math.min(right,w-6,item.inside?wallEnd-3:w)
 const width=Math.floor(end-start)
 if(width<Math.max(32,work.art==='tiktok'?38:0)||alpha<.2||read>.04||(!active&&look>.48)){
   if(!node.hidden)node.hidden=true
   return
 }
 const close=look>.7&&active&&width>=230&&h>645
 const fullWidth=Math.max(88,work.topic.length*13+3,work.name.length*8)
 const size=close?'close':width>=fullWidth?'full':width>=55?'compact':'tag'
 const px=close?clamp(Math.round(h*.019),15,21):
   size==='full'?clamp(Math.round(width*.065),13,h<540?13:17):12
 // The lower edge slopes. Interpolate only across the label's footprint,
 // including when part of the print is behind the return wall.
 const edge=cy-.046*f/depth*(1-look)
 const leftY=edge+.5*item.height*f/(depth-item.width*.5*B)
 const rightY=edge+.5*item.height*f/(depth+item.width*.5*B)
 const textWidth=Math.min(width,px*Math.max(work.topic.length,work.name.length*.65))
 const anchor=B>0?start:Math.min(end,start+Math.max(textWidth,Math.min(width,105)))
 const y=lerp(leftY,rightY,clamp((anchor-left)/(right-left)))
 const top=Math.round(y+clamp(width*.044,6,h<540?7:14))
 const bottom=top+(size==='tag'?16:px*2.72)+(close?22:0)
 if(bottom>h*.98||(!active&&bottom>h*(w/h<=.96?.696:.805)&&end>w*.75)){
   if(!node.hidden)node.hidden=true
   return
 }
 if(node.hidden)node.hidden=false
 if(node.dataset.size!==size)node.dataset.size=size
 node.classList.toggle('near-side',item.inside)
 node.style.fontSize=px+'px'
 node.style.width=width+'px'
 node.style.transform='translate3d('+Math.round(start)+'px,'+top+'px,0)'
 node.style.opacity=alpha
}
export function galleryCamera(root,cards,works,labels){
 const shell=architecture(root)
 let last='',scene,dimensions='',cameraKey='',mx=0,my=0
 let previous,departure,travel=1,subject=null,priorLook=0
 function paint({w,h,x,y,dt,reduced},position,index,look,read){
   const dims=[w,h,position.toFixed(4)].join('/')
   if(dims!==dimensions){scene=layout(w,h,position,works);dimensions=dims}
   mx=reduced?0:damp(mx,x,8,dt)
   my=reduced?0:damp(my,y,8,dt)
   if(index!==subject&&previous&&priorLook>.035&&look>.035&&read<.5){
     // Pan along the wall when a neighbouring canvas is chosen mid-flight.
     departure=previous
     travel=0
   }
   priorLook=look
   subject=index
   travel=reduced?1:Math.min(1,travel+dt/.93)
   const key=[w,h,mx.toFixed(3),my.toFixed(3),look.toFixed(4),read.toFixed(4),look?dims+index:'',travel].join(':')
   if(last===dims+key)return
   last=dims+key
   const cam=camera(scene,w,h,index,look,read,mx,my)
   if(travel<1){
     const t=fade(0,1,travel)
     for(const name of ['r','phi','yaw','f','cx','cy'])cam[name]=lerp(departure[name],cam[name],t)
     cam.c=Math.cos(cam.yaw);cam.s=Math.sin(cam.yaw)
   }
   previous=cam
   if(key!==cameraKey){shell(cam,w,h);cameraKey=key}
   const {cx,cy,f,r,phi,c,s,yaw,inner}=cam
   const tangent=Math.acos(clamp(inner/r))
   for(let i=0;i<cards.length;i++){
     const el=cards[i],{radius,a,width,inside}=scene.paintings[i]
     const t=a-phi,sign=inside?-1:1
     const X=radius*Math.cos(t)-r,Z=radius*Math.sin(t)
     const depth=X*s+Z*c,side=X*c-Z*s
     const A=sign*Math.sin(t+yaw),B=-sign*Math.cos(t+yaw)
     // Reject the hidden half of the return wall before projecting the
     // tangent plane, and reject any card crossing the eye plane.
     const halfWidth=width*.5
     const near=depth-Math.abs(B)*halfWidth
     const silhouette=inside?tangent-Math.abs(t):Math.cos(t)-r/radius
     const visible=near>.04&&(!inside||silhouette>0)&&
       cx+f*(side+halfWidth*A)/(depth+halfWidth*B)>-w*.12&&
       cx+f*(side-halfWidth*A)/(depth-halfWidth*B)<w*1.12
     if(el.hidden===visible)el.hidden=!visible
     if(!visible){if(labels)labels[i].hidden=true;continue}
     const k=f/depth,scale=k*width/unit
     const alpha=(inside?fade(0,.055,silhouette)*fade(.04,.24,near):1)*(i===index?1:1-fade(0,.83,read))
     if(labels)caption(labels[i],cam,scene.paintings[i],depth,side,A,B,look,read,alpha,w,h,i===index,works[i])
     el.classList.toggle('near-side',inside)
     el.style.transform=`matrix3d(${scale*A},0,0,${B*width/unit/depth},0,${scale},0,0,0,0,1,0,${k*side},0,0,1) translate(-50%,-50%)`
     el.style.left=cx+'px';el.style.top=(cy-.046*k*(1-look))+'px'
     el.style.opacity=alpha
     el.style.pointerEvents=alpha<.2?'none':''
     if((el.tabIndex===0)!==(i===index))el.tabIndex=i===index?0:-1
   }
 }
 return paint
}
