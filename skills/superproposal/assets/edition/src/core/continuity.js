import {clamp,fade,lerp,mediaPath} from './ui.js'
import {wallLead} from '../art/proofwall.js'
import {data} from '../settings.js'
const audience={groups:[[data.product,data.heading]]}

// Two neighbouring scenes share their existing viewport of travel. Geometry
// is sampled once at the join. No observers, timers or extra scroll container.
const joins={
  product:'print',fitting:'portrait',comparison:'wipe',pricing:'ticket',
  targets:'print',operations:'opening',budget:'blue',expenses:'totals',orders:'quantities',milestones:'graph',
  funnel:'print',reach:'print',gallery:'opening',creative:'iris',album:'album',
  spend:'graph',allocation:'print',markets:'regions',audiences:'wipe',benchmark:'print',
  execution:'print',weeks:'opening',network:'print',creators:'accordion','case-list':'wipe',platform:'print',
  brief:'archive',logic:'print',end:'print'
}
const mix=(a,b,k)=>a.map((x,i)=>lerp(x,b[i],k))
const ease=x=>x*x*(3-2*x)
const rect=(node,parent)=>{
 const a=node.getBoundingClientRect(),b=parent.getBoundingClientRect()
 return [a.left-b.left,a.top-b.top,a.width,a.height]
}
const at=(node,r)=>{
 node.style.transform='translate3d('+r[0]+'px,'+r[1]+'px,0)'
 node.style.width=r[2]+'px';node.style.height=r[3]+'px'
}
function piece(host,cls,txt=''){
 const el=document.createElement('div')
 el.className=cls;el.textContent=txt;host.append(el)
 return el
}
function choreography(a,b,w,h,host,kind,plan){
 const findA=s=>a.querySelector(s),findB=s=>b.querySelector(s)
 const field=[0,0,w,h],mobile=w/h<.98
 if(kind==='portrait'&&findA('.portrait-0')&&findB('.pf-screen')){
   const seed=findA('.portrait-0'),img=seed.querySelector('img')
   const origin=rect(seed,a),dest=rect(findB('.pf-screen'),b)
   const mat=piece(host,'ed-portrait'),still=img.cloneNode()
   still.removeAttribute('style');still.src=img.currentSrc||img.src;mat.append(still)
   const tag=piece(mat,'ed-onphoto')
   piece(tag,'',audience.groups[0][0]);piece(tag,'ed-question',audience.groups[0][1])
   return k=>{
     const burst=fade(0,.43,k),dock=fade(.53,.98,k)
     at(mat,mix(mix(origin,field,burst),dest,dock))
     mat.style.opacity=fade(0,.075,k)*(1-fade(.70,.99,k))
     tag.style.opacity=fade(.12,.31,k)*(1-fade(.48,.68,k))
     tag.style.transform='translateY('+(1-burst)*60+'%)'
     still.style.objectPosition='50% '+(57+9*burst)+'%'
     still.style.transform='scale('+(1+.09*burst)+')'
     b.style.clipPath='inset(0 '+100*(1-fade(.42,.56,k))+'% 0 0)'
   }
 }
 if(kind==='ticket'&&findA('.ed-brand')){
   // Use the live ticket, including its cord and backing sheets, throughout.
   const brand=findA('.ed-brand'),flight=findB('.pt-flight')
   const start=rect(brand,a),end=rect(findB('.pt-sling'),b)
   const anchor=rect(flight,b)
   const mid=mobile?[w*.5,h*.46,1.12]:[w*.5,h*.535,Math.min(1.32,h*.84/end[3])]
   const cx=end[0]+end[2]/2,cy=end[1]+end[3]/2
   flight.style.transformOrigin=(cx-anchor[0])+'px '+(cy-anchor[1])+'px'
   b.classList.add('ed-bind')
   const stage=findB('.pt-stage'),summary=findB('.pt-summary')
   const band=findA('.ed-rivals'),head=findA('.ed-bench header')
   return k=>{
     const turn=fade(.025,.56,k),land=fade(.41,.985,k),release=fade(.06,.34,k)
     const x=lerp(lerp(start[0]+start[2]/2,mid[0],turn),cx,land)
     const y=lerp(lerp(start[1]+start[3]/2,mid[1],turn),cy,land)
     const size=lerp(lerp(Math.min(start[3]/end[3],start[2]/end[2]),mid[2],turn),1,land)
     const yaw=-82*(1-release)+13*Math.sin(Math.PI*land)
     const bank=-7*Math.sin(Math.PI*turn)+4*Math.sin(Math.PI*land*2)*(1-land)
     const clear=fade(.035,.25,k)
     stage.style.setProperty('--clasp',fade(.19,.62,k))
     stage.style.setProperty('--spread',fade(.25,.64,k))
     stage.style.setProperty('--enter',fade(.39,.9,k))
     flight.style.transform='perspective(1850px) translate3d('+(x-cx)+'px,'+(y-cy)+'px,0) rotateY('+yaw+'deg) rotateZ('+bank+'deg) scale('+size+')'
     flight.style.opacity=fade(.12,.22,k)
     brand.style.transform='perspective(1850px) rotateY('+(82*clear)+'deg)'
     brand.style.opacity=1-fade(.115,.19,k)
     band.style.transform='translateX('+fade(.04,.5,k)*34+'%)'
     band.style.opacity=1-fade(.06,.43,k)
     head.style.opacity=1-fade(.03,.24,k)
     summary.style.transform='translate3d('+(mobile?0:100*(1-fade(.49,.95,k)))+'%,'+(mobile?110*(1-fade(.48,.94,k)):0)+'%,0)'
     summary.style.opacity=fade(.53,.81,k)
   }
 }
 if(kind==='totals'){
   const metric=findA('.plan-stat:last-child')
   if(!metric||!metric.offsetWidth)return null
   // Each row is its own final label, rule and value. No duplicate amounts
   // are painted on top of the live totals during the hand-off.
   const from=rect(metric,a),sum=findB('.cost-title strong'),stage=findB('.cost-stage')
   const source=metric.querySelector('strong'),seed=rect(source,a),goal=rect(sum,b)
   const papers=[...b.querySelectorAll('.cost-entry')].map((row,i)=>({row,i,target:rect(row,b)}))
   b.classList.add('ed-book')
   return k=>{
     const f=fade(.135,.81,k),scale=lerp(seed[2]/goal[2],1,f)
     stage.style.setProperty('--wash',fade(.12,.39,k))
     stage.style.setProperty('--printed',fade(.63,.944,k))
     stage.style.setProperty('--ink',fade(.38,.845,k))
     sum.style.color='rgb('+mix([3,20,51],[16,71,220],fade(.48,.8,k)).join(' ')+')'
     a.style.scale=1+.09*fade(.14,.41,k)
     sum.style.transform='translate3d('+(seed[0]-goal[0])*(1-f)+'px,'+(seed[1]-goal[1])*(1-f)+'px,0) scale('+scale+')'
     source.style.visibility=k>=.135?'hidden':''
     sum.style.opacity=k>=.135?1:0
     for(const {row,target,i} of papers){
       const l=fade(.11+i*.033,.672+i*.039,k)
       const pos=from[1]+from[3]*(.515+i*.051)
       const dx=from[0]+from[2]*.5-target[0]-target[2]*.5
       row.style.transform='translate3d('+dx*(1-l)+'px,'+(pos-target[1])*(1-l)+'px,0) scale('+lerp(.86*from[2]/target[2],1,l)+','+lerp(.038*from[3]/target[3],1,l)+')'
       row.style.opacity=fade(.012,.15,l)
       row.style.setProperty('--reveal',fade(.37,.88,l))
       row.style.setProperty('--bar',fade(.09,.93,l))
     }
   }
 }
 if((kind==='regions'&&findB('.mkt-map')&&findA('.chx-bills'))||(kind==='archive'&&findB('.ho-proof'))){
   const map=kind==='regions'
   const picture=findB(map?'.mkt-map':'.ho-proof')
   const notes=[...b.querySelectorAll(map?'.mkt-title,.mkt-detail':'.ho-ledger')]
   const oldColumns=map?[findA('.chx-bills'),findA('.chx-chart')]:[]
   const seam=rect(picture,b)
   const split=mobile?seam[1]+seam[3]:seam[0]+seam[2]
   return k=>{
     const t=fade(.018,.965,k),d=1-t
     // Both sides of the previous spread retreat to expose the new
     // geographic split or the client checklist, aligned to its real gutter.
     const front=fade(.03,.82,k),back=fade(.16,.967,k)
     b.style.clipPath=mobile?
      'inset('+(1-front)*split+'px 0 '+(1-back)*(h-split)+'px 0)':
      'inset(0 '+(1-back)*(w-split)+'px 0 '+(1-front)*split+'px)'
     picture.style.transformOrigin=mobile?'center bottom':'right center'
     picture.style.scale=1+d*(map?.45:.14)
     picture.style.rotate=map?'0deg':-d*9+'deg'
     for(const el of notes)el.style.translate=mobile?'0 '+d*24+'%':d*32+'% 0'
     for(const [j,el] of oldColumns.entries()){
       const amount=(j?1:-1)*t*94+'%'
       el.style.translate=mobile?'0 '+amount:amount+' 0'
     }
     if(!map){
       a.style.scale=1+t*.09
       notes[0].style.opacity=fade(.645,.946,k)
     }
     else{
       const title=notes[0]
       title.style.opacity=mobile?fade(.76,.94,k):1
       picture.style.scale=1+.4*(1-fade(0,.74,k))
     }
   }
 }
 if(kind==='album'&&findA('.act-rig')){
   // The contact sheet keeps its real last image. Crop it into the card
   // before showing the actual mesh at the same lens position and size.
   const poster=piece(host,'ed-print')
   const image=new Image()
   image.src=mediaPath(wallLead.photo);poster.append(image)
   const small=w<=760&&h>560
   const size=Math.min(w*(small?.62:.274),h*(small?.27:.438))
   const x=w*(small?.5:.75),y=h*(small?.612:.5)
   const dest=[x-size*.5,y-size*2/3,size,size*4/3]
   const deck=findB('.ex-ray')
   return k=>{
     const u=fade(.04,.88,k)
     at(poster,mix(field,dest,u))
     poster.style.transform+=' perspective(1600px) rotateZ('+(-7.72*u)+'deg) rotateY('+ (-13*Math.sin(Math.PI*u))+'deg)'
     poster.style.opacity=fade(.01,.18,k)*(1-fade(.8,.955,k))
     image.style.transform='scale('+(1+(1-u)*.13)+')'
     b.style.clipPath='inset('+100*(1-fade(.12,.23,k))+'% 0 0)'
     deck.style.scale=.69+.31*fade(.19,.92,k)
     deck.style.transformOrigin=x+'px '+y+'px'
     deck.style.opacity=fade(.26,.78,k)
   }
 }
 if(kind==='quantities'||kind==='accordion'){
   const sheets=kind==='quantities'?[findB('.ksrc-field'),findB('.ksrc-sheet')]:[...b.querySelectorAll('.kbc-leaf')]
   b.classList.add('ed-divide')
   if(kind==='quantities')b.style.backgroundColor='#f6f7f6'
   return k=>{
     const f=fade(0,.87,k)
     a.style.scale=1+.065*f
     b.style.clipPath='inset(0 0 '+(100*(1-fade(.035,.68,k)))+'% 0)'
     b.style.translate='0 '+(k-fade(.035,.68,k))*h+'px'
     for(const [j,el] of sheets.entries()){
       const l=1-fade(.12+j*(.28/sheets.length),.75+j*(.25/sheets.length),k)
       el.style.translate='0 '+l*(kind==='quantities'?18:42)+'%'
     }
   }
 }
 if(kind==='blue'){
   // Finish the gallery behind a solid curtain before showing the first amount.
   const curtain=piece(host,'room-cut')
   return k=>{
     a.style.translate='0 '+k*h+'px'
     b.style.translate='0 '+(k-1)*h+'px'
     b.style.visibility=k<.5?'hidden':''
     curtain.style.transform='translateY('+((1-2*ease(k))*100)+'%)'
   }
 }
 if(kind==='opening'&&findA('.colorplate')){
   const block=findA('.colorplate'),r=rect(block,a)
   const preview=piece(host,'ed-push')
   const image=block.querySelector('img').cloneNode()
   image.removeAttribute('style');image.src=block.querySelector('img').src;preview.append(image)
   const caption=findA('.ed-chapter-value'),key=caption?.querySelector('b')?.textContent
   const amount=piece(preview,'',key||'')
   piece(amount,'ed-unit',caption?.lastChild?.textContent||'')
   return k=>{
     const u=fade(0,.49,k),q=fade(.51,.98,k)
     const pane=mix(r,field,u)
     at(preview,pane)
     image.style.transform='scale('+(1.15+.08*u)+')'
     amount.style.opacity=fade(.145,.32,k)
     preview.style.opacity=fade(0,.06,k)
     preview.style.transform+=' translateY('+-q*100+'%)'
     b.style.translate='0 '+(k-q)*h+'px'
     b.style.clipPath='none'
   }
 }
 return null
}
let pair=null
export function finishJoin(){
 if(!pair)return
 const {first,second,host}=pair
 for(const rec of [first,second]){
   rec.el.classList.remove('ed-cross')
   rec.screen.classList.remove('ed-divide','ed-bind','ed-book')
   for(const k of ['translate','clip-path','scale','transform','opacity','background-color'])rec.screen.style.removeProperty(k)
 }
 const a=first.screen,b=second.screen
 if(pair.kind==='blue')b.style.removeProperty('visibility')
 const reset=(root,selector,keys)=>{
   for(const el of root.querySelectorAll(selector))for(const key of keys.split(' '))el.style.removeProperty(key)
 }
 if(pair.kind==='regions'||pair.kind==='archive'){
   reset(b,'.mkt-map,.ho-proof','scale rotate transform-origin')
   reset(b,'.mkt-detail,.mkt-title,.ho-ledger','translate opacity')
   reset(a,'.chx-bills,.chx-chart','translate')
 }
 if(pair.kind==='ticket'){
   reset(a,'.ed-brand,.ed-rivals,.ed-bench header','transform opacity')
   reset(b,'.pt-summary,.pt-flight','transform transform-origin opacity')
   reset(b,'.pt-stage','--enter --clasp --spread')
 }
 if(pair.kind==='totals'){
   reset(a,'.plan-stat:last-child strong','visibility')
   reset(b,'.cost-title strong,.cost-entry','opacity transform color --reveal --bar')
   reset(b,'.cost-stage','--ink --printed --wash')
 }
 if(pair.kind==='quantities'||pair.kind==='accordion')reset(b,'.ksrc-sheet,.ksrc-field,.kbc-leaf','translate')
 if(pair.kind==='album')reset(b,'.ex-ray','opacity scale')
 if(pair.cover)pair.cover.style.removeProperty('translate')
 host.remove();pair=null
}
export function joinScenes(records,y,w,h,plan,off){
 if(off){finishJoin();return}
 const n=records.findIndex(item=>item.top>y+.5 && item.top<y+h-.5)
 const first=records[n-1],second=records[n]
 if(!first?.screen||!second?.screen||!joins[second.def.id]){finishJoin();return}
 const a=first.screen,b=second.screen,kind=joins[second.def.id],k=clamp(1-(second.top-y)/h)
 if(!pair||pair.second!==second||pair.w!==w||pair.h!==h){
   finishJoin()
   const host=piece(document.body,'ed-crossing')
   host.setAttribute('aria-hidden','true')
   first.el.classList.add('ed-cross');second.el.classList.add('ed-cross')
   pair={first,second,w,h,kind,host,cover:first.def.id==='overview'?records[0].screen:null,fn:choreography(a,b,w,h,host,kind,plan)}
 }
 a.style.translate='0 '+k*h+'px';b.style.translate='0 '+(k-1)*h+'px'
 const f=ease(k)
 if(pair.fn)pair.fn(k)
 else if(kind==='iris'){
   const phone=a.querySelector('.journey-glass')
   if(!pair.center){
     const box=phone&&rect(phone,a)
     pair.center=box?[box[0]+box[2]*.5,box[1]+box[3]*.5]:[w*.5,h*.5]
   }
   const [x,y]=pair.center
   b.style.clipPath='circle('+Math.hypot(Math.max(w-x,x),Math.max(h-y,y))*f+'px at '+x+'px '+y+'px)'
 }else{
   // Move both pages together. The entering title always travels with its
   // own data, rather than being uncovered one line at a time.
   const side=kind==='wipe'&&w>h
   const shift=kind==='graph'?.55:side?.72:.39
   const edge=Math.round((1-f)*(side?w:h))
   a.style.translate=side?(-w*f*shift)+'px '+k*h+'px':'0 '+(k-f*shift)*h+'px'
   b.style.translate=side?edge+'px '+(k-1)*h+'px':'0 '+((k-1)*h+edge)+'px'
   if(pair.cover)pair.cover.style.translate=a.style.translate
 }
}
