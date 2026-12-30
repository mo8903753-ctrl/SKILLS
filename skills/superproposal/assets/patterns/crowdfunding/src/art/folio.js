import {preparePixels,pixelsForTexture} from '../core/pixels.js'
import {ready3d,mountWhenReady} from '../cinema/projection.js'
import {hero,spread,source,known,asset,photo,ns,on,ringArrow,clamp,lerp,fade,bell,framePath,cycle} from '../core/ui.js'
import {money} from '../model/finance.js'

import {actionPlan} from '../model/actions.js'
import {instruments} from '../cinema/instruments.js'
import * as photos from './proofwall.js'
import {channelRule,journeyMarkup,mountJourney} from './journey.js'

export const featureSlot=[.322,.426,.53,.634,.738,.842,.946]
export const campaignIds=['formats','capture','reserve','notify','review','sales','remind']
export const times=[.354,.449,.537,.624,.707,.788,.87]
const art=patternInput('art/folio.images')
const palette=['#f0ebd8','#af2912','#1d1d1d','#143dd1','#e0e5f6','#ef713f','#151515','#d6e4cc']

const marks=['featureSlot',null,null,'待填','待填','待填','待填',null,'01','待填','待填','待填']
const cols=6, rows=6,total=cols*rows
const tau=2*Math.PI
const vertex=`attribute vec4 info;
varying vec2 vUv;
varying float softness;
varying float front;
varying vec4 meta;
uniform float curl;
uniform float time;
uniform float motion;
void main(){
 vec3 pos=position;
 pos.z+=curl*(pos.x*pos.x-.08)*sin(info.z*12.2+time)*.35;
 pos.y+=curl*(pos.x*pos.x-.08)*cos(info.z*9.2+time*.8)*.14;
 vec4 mv=modelViewMatrix*instanceMatrix*vec4(pos,1.);
 vec3 axis=normalize(mat3(modelViewMatrix*instanceMatrix)*vec3(0.,0.,1.));
 vUv=uv;softness=info.w;front=step(.001,-info.z);
 if(axis.z < 0.) vUv.x=1.-vUv.x;
 meta=vec4(info.xy,.84+.16*abs(axis.z),clamp(abs(motion)*.2,0.,1.));
 gl_Position=projectionMatrix*mv;
}`
const fragment=`precision highp float;
uniform sampler2D atlas;
uniform sampler2D cover;
uniform float coverAspect;
varying vec2 vUv;
varying float softness;
varying float front;
varying vec4 meta;
vec3 tex(vec2 q){
 if(front>.5 && coverAspect>0.){
   vec2 crop=vec2(min(1.,.75/coverAspect),min(1.,coverAspect/.75));
   return texture2D(cover,(q-.5)*crop+.5).rgb;
 }
 vec2 uv=(clamp(q,vec2(.009),vec2(.991))+meta.xy)/vec2(6.);
 return texture2D(atlas,uv).rgb;
}
void main(){
 vec2 u=vUv;
 vec2 v=(u-.5)*vec2(.72,1.);
 vec2 pt=abs(v)-vec2(.347,.487);
 float d=length(max(pt,0.))-.013;
 if(d>0.)discard;
 vec2 dir=vec2(.014,-.069)*softness;
 vec3 result=tex(u);
 if(softness>.02){
   result*=.22;
   result+=.175*(tex(u-dir*.37)+tex(u+dir*.37));
   result+=.125*(tex(u-dir*.69)+tex(u+dir*.69));
   result+=.09*(tex(u-dir)+tex(u+dir));
   result.r=mix(result.r,tex(u+dir*.69).r,.46);
   result.b=mix(result.b,tex(u-dir*.69).b,.48);
 }
 gl_FragColor=vec4(result*meta.z,1.);
}`
function makePrint(sheet,i,images,product){
 const title=product.name, short=product.name.startsWith(product.brand+' ')?product.name.slice(product.brand.length).trim():product.brand
 const tw=sheet.width/cols,th=sheet.height/rows,xx=(i%cols)*tw,yy=Math.floor(i/cols)*th
 const g=sheet.getContext('2d',{alpha:false}),name=marks[i%marks.length]??product.brand,pic=images[art[(i*7+3)%art.length]]
 g.save();g.translate(xx,yy);g.scale(tw/342,th/456)
 g.beginPath();g.rect(0,0,342,456);g.clip()
 let fg=i%8===0||i%8===4||i%8===7?'#141b21':'#fffdf5'
 let dark=['#0d39c9','#ce2d1b','#140901','#1a1e22'][i%4]
 const pad=21
 g.fillStyle=palette[i%8];g.fillRect(0,0,342,456)
 function draw(x,y,w,h,im=pic,scale=1){
   if(!im?.naturalWidth)return
   let sx=im.naturalWidth,sy=im.naturalHeight,a=Math.min(sx/w,sy/h)/scale
   g.drawImage(im,(sx-w*a)*.5,(sy-h*a)*.49,w*a,h*a,x,y,w,h)
 }
 function text(msg,sz,x,y,face='Tight',color=fg,weight=540){
   g.font=weight+' '+sz+'px '+face+',sans-serif';g.fillStyle=color
   if('letterSpacing' in g)g.letterSpacing=(-sz*.052)+'px'
   g.fillText(msg,x,y,342-x-14)
 }
 function fine(y,color=fg){text(title+'    /    '+ns(i+1),12,18,y,'"IBM Plex Mono"',color)}
 if(i%6===0){draw(0,0,342,456);g.fillStyle='#08113b44';g.fillRect(0,0,342,456);text(name,90,12,89,'Grotesk','white');fine(432,'white')}
 if(i%6===1){text(name,94,17,97);text(short,86,17,167);draw(18,198,306,209);fine(432)}
 if(i%6===2){draw(0,0,342,456);g.fillStyle=dark;g.globalCompositeOperation='color';g.fillRect(0,0,342,456);g.globalCompositeOperation='source-over';text(Array.from(product.brand)[0]+'/',114,11,418,'Grotesk','#fff')}
 if(i%6===3){for(let h=0;h<8;h++)text(name,68,12+h%2*19,h*60+48,'Tight',fg,560);g.save();g.translate(171,228);g.rotate(-.19);draw(-86,-107,172,214);g.restore()}
 if(i%6===4){draw(0,0,342,324);text(name,77,17,398);fine(435)}
 if(i%6===5){g.save();g.beginPath();g.ellipse(171,202,142,178,0,0,tau);g.clip();draw(23,23,296,360);g.restore();text(title+'   /   '+name,33,21,430)}
 g.restore()
}
function webLibrary(root,api){
 const onWall=!!root.querySelector(".ex-ray")
 const {T:THREE}=ready3d()
 const canvas=root.querySelector('.library-webgl')
 if(!canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true}))return
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'})
 renderer.setClearColor(0,0)
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(46,1,.1,13500)
 const image=new Image()
 const atlas=new THREE.Texture(image)
 const cover=onWall?new THREE.Texture(new Image()):null
 atlas.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),6)
 let dead=false,shown=false,complete=false,lost=false
 const geo=new THREE.PlaneGeometry(1,1.333,14,4)
 const metadata=new THREE.InstancedBufferAttribute(new Float32Array(4*total),4);geo.setAttribute('info',metadata)
 const uniforms={atlas:{value:atlas},cover:{value:cover??atlas},coverAspect:{value:0},time:{value:0},curl:{value:0},motion:{value:0}}
 const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,side:THREE.DoubleSide})
 const mesh=new THREE.InstancedMesh(geo,material,total)
 mesh.frustumCulled=false
 const item=new THREE.Object3D()
 scene.add(mesh)
 image.decoding='async'
 image.src=framePath('folio')
 if(cover){
   const front=cover.image
   front.decoding='async'
   front.src=framePath(photos.wallLead.id)
   front.decode().then(()=>preparePixels(front)).then(pixels=>{
     if(dead||!front.naturalWidth)return
     pixelsForTexture(cover,pixels)
     cover.needsUpdate=true
     cover.anisotropy=atlas.anisotropy
     uniforms.coverAspect.value=front.naturalWidth/front.naturalHeight
   }).catch(()=>{})
 }
 const init=()=>{
   if(dead)return
   atlas.needsUpdate=true
   renderer.initTexture(atlas)
   if(renderer.compileAsync) renderer.compileAsync(scene,camera).then(()=>complete=!dead).catch(()=>complete=false)
   else complete=true
 }
 image.decode().then(()=>preparePixels(image)).then(pixels=>{if(!dead){pixelsForTexture(atlas,pixels);init()}}).catch(()=>{if(!dead&&image.complete&&image.naturalWidth)init()})
 function resize(){
   let w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h)return
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.55,Math.sqrt(1740000/(w*h))))
   renderer.setSize(w,h,false)
   camera.aspect=w/h;camera.position.z=h/(2*Math.tan(camera.fov*Math.PI/360));camera.updateProjectionMatrix()
 }
 resize()
 function render(state){
   const {w,h,p,x,y,t,v,reduced,mobile}=state
   if(!complete||dead||lost)return
   const tm=reduced?0:t,progress=p
   const a=fade(.05,.154,p),b=fade(.147,.238,p),c=fade(.276,.352,p),d=fade(.896,.971,p)
   const flight=.12+Math.min(1,Math.abs(v)*.36),zCam=camera.position.z
   const right=mobile?0:w*.245,mid=mobile?-h*.17:-h*.003
   const span=mobile?Math.min(w*.465,h*.235):Math.min(h*.35,w*.215)
   const mirror=fade(.331,.39,p)
   const drawProgress=clamp(p*1.01)
   const category=times.slice(1).reduce((sum,v,j)=>sum+fade(v-.054,v-.004,p),0)
   const seg=Math.floor(category),fraction=category-seg
   const wind=clamp(Math.abs(v)*.12)
   const spin=tm*.197+p*5.2+x*.37
   const l=span*.79
   uniforms.time.value=tm
   uniforms.motion.value=v
   uniforms.curl.value=onWall?0:clamp(wind+.75*(1-a)+.4*c)
   for(let i=0;i<total;i++){
     const rad=(i*.6180339)%1,rand=(i*.756735+.14)%1
     const theta=i/total*tau,f=theta+spin
     const mag=mobile?.75:1
     const shape=theta+tm*.087+p*1.3
     const flip=i%2?1:-1

     const j=i%7-3,behind=Math.floor(i/7)
     const card=mobile?Math.min(.346*w,.24*h):Math.min(.15*w,.309*h)
     const angle=(j*.123+x*.054+.035*Math.sin(tm*.58))
     const slide=card*(.34+Math.sin(tm*.58)*.018+.025*x)
     const ux=j*slide+card*x*.078
     const uy=card*(.12-j*j*.036-y*.064+Math.sin(tm*.8+j*.45)*.047)+(mobile?-h*.045:0)
     const z0=-card*(Math.abs(j)*.115+behind*.385)
     const fly=[ux,uy,z0,-.035-y*.12,-angle*.48,-angle,card*(1-.035*Math.abs(j))*(behind?fade(.06,.39,a):1)]
     const book=[Math.cos(f)*span*.96,span*(Math.sin(f)*.13+y*.23),Math.sin(f)*span*.665,-.07+Math.cos(f)*.12,-f,x*.08+Math.cos(f)*.06,span*.686]
     const gridC=i%6-2.5,gridR=Math.floor(i/6)-2.5,gridSize=mobile?w*.228:w*.145
     const mx=gridC*gridSize*1.15,my=gridR*gridSize*1.53
     const layout=[mx*.86-my*.58+(mobile?0:-w*.32)+x*w*.035,(mobile?h*.245:0)+my*.59+mx*.29+y*h*.064,-my*.4+mx*.21,-.71,.22,.49,gridSize]
     function form(k){
       const j=i%12,unit=j/12*tau,band=Math.floor(i/12),angle=unit+spin*.7+band*.022+drawProgress
       const level=mobile?.94:1
       const ring=span*(.91-.13*band),q=angle+Math.PI*.5
       let pose
       switch(k){
         case 0:
           pose=[Math.sin(angle)*ring, Math.cos(angle)*l*.23,Math.cos(angle)*ring, .105,angle,0,band===0?l*.545:.005];break
         case 1:
           pose=[Math.sin(angle)*l*.997,Math.cos(angle)*l*.997,.33*l*Math.sin(q),.04,angle*.08,-angle,band===0?l*.49:.001]
           if(i===13)pose=[0,0,.26*l,.01,-.12+x*.2,.11+Math.sin(tm)*.055,span*.765]
           break
         case 2:{
           const r=gridR*.38,c=gridC*.38
           pose=[c*l*.99,r*l*.92,l*(.22*Math.sin((r+c)*2+tm))-l*.15,y*.16+.16*Math.sin(f+tm),x*.22+.2*Math.cos(f),0,l*.279]
           break}
         case 3:{
           const turn=angle+drawProgress*6+tm*.08
           pose=[Math.sin(turn)*l*.82,Math.cos(turn)*l*.91,Math.sin(turn)*l*.91,turn-Math.PI*.5,-.06+x*.08,.02,band===0?l*.56:.001]
           pose[0]*=.022
           if(j%2)pose[6]=.01
           pose[6]*=1.42
           break}
         case 4:{
           let z=(i*7.918+tm*.064+p*5)%1
           const rr=Math.pow(z,1.72)
           const scale=l*(.085+rr*.435)
           pose=[Math.sin(f*5.1+rand)*span*.88*(1-rr),Math.cos(f*3.53+rad*9)*span*.84*(1-rr),l*(rr*1.22-.54),.09*flip,x*.13,-.12+.16*rand,scale]
           break}
         case 5:{
           const lift=cycle(i*.112-.03*tm,.62)
           pose=[gridC*l*.242,gridR*l*.256,(1-lift)*l*.23,0,Math.sin(lift*4.6)*.82,0,l*.25]
           if(i===15)pose=[0,0,l*.51,-.11,.18,-.12,l*.83]
           break}
         default:{
           const dist=i/total
           pose=[l*(Math.sin(tm*1.17-dist*2.3)*.31+x*(.7-dist*.53)),l*(Math.cos(tm*.96-dist*2.75)*.22-y*(.62-dist*.5)),l*(.51-dist*1.29),-.06,.07+dist*.68,.18+dist*.74,l*.83]
         }
       }
       pose[0]+=right+x*l*.132;pose[1]+=mid-y*l*.104
       return pose
     }
     const a1=form(seg),b1=form(Math.min(6,seg+1))
     const stack=[-i*1.38+x*23+Math.sin(spin)*8,-i*1.25+y*23,-i*l*.047,.1*x,-.08-x*.21,.18-i*.024,Math.min(span*.87,w*(mobile?.46:.165))]
     const vals=[]
     for(let n=0;n<7;n++){
       let m=lerp(lerp(fly[n],book[n],a),layout[n],b)
       if(n===3||n===4||n===5){
          const old=book[n]
          m=lerp(lerp(fly[n],old,a),old+cycle(layout[n]-old+Math.PI,tau)-Math.PI,b)
       }
       if(c>0)m=lerp(m,lerp(a1[n],b1[n],fraction),c)
       vals[n]=lerp(m,stack[n],d)
     }
     let [X,Y,Z,rx,ry,rz,S]=vals
     if(onWall){

       const q=i/(total-1)
       const width=Math.min(w*(mobile?.62:.274),h*(mobile?.27:.438))
       const dx=-width*q*(.54-x*.07),dy=width*q*(.16-y*.04)
       S=width*(1-q*.07)
       X=(mobile?0:w*.75-w/2)+dx
       Y=(mobile?-h*.112:0)+dy
       rx=reduced?0:-.04+y*.061
       ry=reduced?0:.062+x*.156
       rz=reduced?0:.135+q*(.81+.043*Math.sin(tm*.56))
       Z=-dx*Math.tan(ry)+dy*Math.tan(rx)/Math.cos(ry)-q*width*.32
     }
     item.position.set(X,Y,Z)
     item.rotation.set(rx,ry,rz,'YXZ')
     item.scale.setScalar(Math.max(S,.001));item.updateMatrix()
     mesh.setMatrixAt(i,item.matrix)
     const blur=clamp(wind*.24+.089*4*a*(1-a))
     metadata.setXYZW(i,i%cols,rows-1-Math.floor(i/cols),onWall&&i===0?-1:rad,onWall&&i===0?0:blur)
   }
   metadata.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true
   renderer.render(scene,camera)
   if(!shown){shown=true;root.classList.add('library-loaded')}
 }
 on(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;complete=false;root.classList.remove('library-loaded');shown=false},api.signal)
 on(canvas,'webglcontextrestored',()=>{lost=false;if(image.naturalWidth&&!dead)init()},api.signal)
 return {frame:render,resize,dispose(){
    dead=true;mesh.dispose();geo.dispose();material.dispose();atlas.dispose();cover?.dispose();renderer.dispose();atlas.image=null;image.onload=null
 }}
}

function channels(p){ return patternInput("art/folio.channels", arguments[0]) }

function schedule(p){ return patternInput("art/folio.schedule", arguments[0]) }
function publish(root,plan,api){
 const steps=actionPlan(plan),find=s=>root.querySelector(s)
 const stage=find('.act-reader'),numEl=find('.act-amount strong'),duration=find('.act-amount time'),cost=find('.act-amount small'),seq=find('.act-top b')
 const goal=find('.act-result h3'),formula=find('.act-result p'),method=find('[data-do]'),measure=find('[data-watch]')
 const data=find('.act-data')
 const scrollable=()=>data.toggleAttribute('data-native',data.scrollHeight>data.clientHeight+1&&getComputedStyle(data).overflowY==='auto')
 const bars=[...stage.querySelectorAll('.act-render-alt i')]
 const sculpt=instruments(find('.act-rig canvas'),steps,plan,api)
 const demo=mountJourney(find('.journey'),plan,api.signal)
 function display(i,reduced){
   const row=steps[i]
   duration.textContent=row.period
   cost.textContent=row.budgetLabel
   numEl.textContent=money(row.budget)
   seq.textContent=ns(i+1)+' / 07　'+row.name
   goal.textContent=row.result
   formula.textContent=row.fact
   method.textContent=row.how
   measure.textContent=row.measure
   bars.forEach((el,n)=>{
     el.style.setProperty('--value',row.numbers[n]||0)
     el.hidden=n>=row.numbers.length
   })
   demo.display(i,reduced)
   scrollable()
 }
 return {display,resize(){sculpt?.resize();scrollable()},dispose(){sculpt?.dispose();demo.dispose()},frame(s,seq,ratio){
    stage.style.opacity=1
    stage.inert=ratio<.4
    demo.frame(s,ratio>.997&&s.active,clamp((s.p-featureSlot[seq]+.034)/.082))
    sculpt?.frame(ratio>.01?s:{...s,view:0},seq)
 }}
}
export const folio={
 markup:p=>`<div class="lib-shell">
   <div class="lib-fallback">${art.slice(0,12).map(n=>photo(n)).join('')}</div>
   <canvas aria-hidden="true" class="library-webgl"></canvas>
   <div class="lib-intro"><h2><span>待填<br>待填</span><span>待填<br>待填</span></h2>
    <div class="lib-words"><p>待填</p>${ringArrow()}<p>待填</p>${ringArrow()}<p>待填${p.days}待填</p></div>
   </div>
   ${channels(p)}
   <div class="lib-actions" inert><div class="lib-list" role="group" aria-label="待填">${actionPlan(p).map((row,i)=>`<div class="lib-line"><button data-folder="${i}" type="button" aria-label="${row.name}"><span>${ringArrow()}</span><b>${row.name}</b></button></div>`).join('')}</div>
   ${schedule(p)}
   ${journeyMarkup()}</div>
   <div class="lib-edge"></div>
 </div>`,
 mount(root,plan,api){
   const lib=mountWhenReady(()=>webLibrary(root,api),api.signal)
   const q=s=>root.querySelector(s),intro=q('.lib-intro'),pitch=q('.lib-pitch'),list=q('.lib-list'),fallback=q('.lib-fallback'),bar=q('.lib-edge'),canvas=q('.library-webgl')
   const ledger=publish(root,plan,api)
   const actions=q('.lib-actions'),folders=[...list.querySelectorAll('button')]
   let prev=-1,selected=null
   folders.forEach((e,i)=>on(e,'click',()=>{selected=i;api.go(featureSlot[i],{instant:Math.abs(i-prev)>1})},api.signal))
   list.style.opacity='1'
   return {resize(){lib?.resize();ledger.resize()},dispose(){lib?.dispose();ledger.dispose()},frame(state){
    const {p,x,y,t,w,h,mobile,reduced,view}=state
    if(!view){ledger.frame(state,prev>=0?prev:0,0);return}
    const u=Math.min(.263,p*1.141)
    const a=fade(.05,.109,u),b=fade(.175,.229,u),c=reduced?Number(p>=.284):fade(.242,.286,p)
    if(c<1)lib?.frame({...state,p:reduced?0:u})
    const split=reduced?Number(b===1):fade(.175,.229,u)
    canvas.style.clipPath=mobile?`inset(0 0 ${split*51}% 0)`:`inset(0 ${split*50}% 0 0)`
    canvas.style.opacity=1
    canvas.style.visibility=c===1?'hidden':'visible'
    if(!root.classList.contains('library-loaded')){
      const strength=reduced?0:1
      const opened=fade(.079,.16,p)
      fallback.style.opacity=1-c
      fallback.style.clipPath=`inset(${(mobile?30:21)*(1-opened)}% ${(mobile?10:31)*(1-opened)}%)`
      fallback.style.transform=`translate(${(x-y)*1.4*strength}%,${-u*9*strength}%) rotate(${strength*(u*32-8)}deg) scale(1.04)`
    }
    intro.style.opacity=1-a
    intro.style.setProperty('--depart',reduced?'0':String(a))
    pitch.style.opacity=b>0&&c<1?1:0
    pitch.inert=b<.97||c>0
    pitch.style.transform=reduced?'none':mobile?`translateY(${(1-b)*100}%)`:`translateX(${(1-b)*100}%)`
    actions.inert=c<.997
    actions.style.visibility=c===0?'hidden':'visible'
    actions.style.transform=c===1?'none':`translate3d(0,${100*(1-c)}%,0)`
    if(selected!==null&&!state.navigating)selected=null
    const k=selected??(prev>=0&&Math.abs(p-featureSlot[prev])<.057?prev:clamp(Math.floor((p-featureSlot[0])/.104+.5000001),0,6))
    const seq=k
    list.style.setProperty('--rule',1)
    if(prev!==k){
      ledger.display(k,reduced)
      folders.forEach((e,i)=>e.setAttribute('aria-pressed',k===i))
      prev=k
    }
    ledger.frame(state,seq,c)
    list.style.transform='none'
    bar.style.setProperty('--page',p)
   }}
 }
}

export const exhibit={
 markup:p=>`<div class="art-theatre">
   <div class="ex-ray">
    <div class="lib-fallback">${[...art.slice(0,11),photos.wallLead.id].map(n=>photo(n)).join('')}</div>
    <canvas aria-hidden="true" class="library-webgl"></canvas>
    <div class="art-select">
     <span class="chapter-label">待填</span>
     <h2>待填<br>待填${photos.wallItems.length}待填</h2>

     <button class="ex-all" type="button">待填${ringArrow(90)}</button>
    </div>
   </div>
   ${photos.markup(p)}
  </div>`,
 mount(root,p,api){
   const book=mountWhenReady(()=>webLibrary(root,api),api.signal)
   const grid=photos.mount(root,p,api)
   const stage=root.querySelector('.ex-ray'),wall=root.querySelector('.pw-wall'),stackCanvas=stage.querySelector('canvas')

   on(stage.querySelector('.ex-all'),'click',()=>api.go(.91),api.signal)
   const fallback=stage.querySelector('.lib-fallback')
   const physical=Array.from(fallback.children)
   return {resize(){book?.resize();grid.resize?.()},dispose(){book?.dispose();grid.dispose?.()},frame(s){
      const k=clamp(s.p,0,1),h=s.h
      const ratio=s.reduced?+(k>.4):fade(.158,.742,k)
      const phase=clamp((k-.16)/.766)
      if(ratio<1&&s.view){
        book?.frame({...s,p:.877})
        if(!root.classList.contains('library-loaded'))paperViews(physical,s,6)
      }
      const cx=s.mobile?50:75,cy=s.mobile?61.2:50
      grid.frame({...s,p:phase,origin:[cx/100,cy/100],active:s.active&&k>.64,view:ratio?s.view:0})
      const arcX=lerp(cx,50,fade(.09,.84,ratio)),arcY=lerp(cy,50,fade(.09,.84,ratio))
      const radius=(1.11*ratio-.11*ratio*ratio)*Math.hypot(s.w*Math.max(arcX,100-arcX)/100,h*Math.max(arcY,100-arcY)/100)
      wall.style.clipPath=ratio===1?'none':'circle('+radius+'px at '+cx+'% '+cy+'%)'
      wall.style.opacity=ratio>0?1:0
      stage.style.opacity=ratio===1?0:1
      stackCanvas.style.opacity=1-fade(.25,.476,ratio)
      stage.style.transformOrigin=cx+'% '+cy+'%'
      stage.style.transform='none'
      stage.querySelector('.art-select').style.opacity=1-fade(.03,.47,ratio)
      wall.inert=ratio<.65;stage.inert=ratio>=.65
   }}
 }
}

export {makePrint,art}

function paperViews(cards,state,active){
  const {x,y,t,p,mobile,reduced}=state
  const spin=reduced?0:(t*.132+p*5+x*.27)
  const phase=active
  const start=Math.floor(phase),end=Math.ceil(phase),f=phase-start
  const pose=(idx,i)=>{
    const theta=i*Math.PI*2/12+spin
    const dx=Math.cos(theta),dy=Math.sin(theta)
    const col=i%4-1.5,row=Math.floor(i/4)-1
    if(idx===0)return [dx*148,dy*31,dy*74,-dx*62,0,dy*.14+.82]
    if(idx===1)return [dx*134,dy*116,0,0,theta*57.2958+90,.68]
    if(idx===2)return [col*104,row*105,0,0,0,1]
    if(idx===3)return [col*73,(row+Math.cos(spin+col)*.25)*88,64*Math.sin(i+spin),col*23,-9,.91]
    if(idx===4)return [col*84,row*76,82*Math.sin(theta),-33,row*5,1.03]
    if(idx===5)return [(i-5.5)*21,Math.sin(theta)*53,(i-5.5)*8,46-7*i,(i-5.5)*4,.97]
    return [(i-5.5)*5.5,(i-5.5)*-2.8,i*4,-12,(i-5.5)*1.86,1.66]
  }
  for(const [i,img]of cards.entries()){
     const a=pose(start,i),b=pose(end,i)
     const [l,h,z,ry,angle,scale]=active===6&&i===cards.length-1
       ?[0,0,95,0,reduced?0:5,1.66]
       :a.map((val,j)=>lerp(val,b[j],f))
     const position=`translate3d(${l-50}%,${h-50}%,${z*(mobile?.42:1)}px) rotateY(${ry}deg) rotate(${angle}deg) scale(${scale})`
     if(img.style.transform!==position)img.style.transform=position
  }
}
