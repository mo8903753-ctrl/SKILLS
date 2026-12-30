import {joinScenes,finishJoin} from './continuity.js'
import {coverMetrics} from '../cinema/flight.js'
import {turnDecision} from '../chapters/summary.js'
import {menuCut,passage,arrive,entrance} from './transitions.js'
import {topic,routeHash,caseChoice} from './routes.js'
import {readingPace} from './reading.js'
import Lenis from 'lenis'
import {makeTour} from './tour.js'
import {sequence,cueAt} from './meeting.js'
import {makeLayers} from './layers.js'
import {setupMast} from './mast.js'
import {pagesIndex, mainIDs,clamp,lerp,mediaPath,on,materialize} from './ui.js'
import {attachSpeaker} from './speaker.js'
import {goals,options as terms} from '../settings.js'
import {makePlan} from '../model/finance.js'
import {getReport,markupFor,components,childMarkup} from '../report.js'
import {notesFor} from '../notes.js'

const main=document.querySelector('main')
const readParams=()=>new URLSearchParams(location.protocol==='file:'?(location.hash.split('?')[1]||location.search):location.search)
const options=readParams()
const media=matchMedia('(prefers-reduced-motion: reduce)')
let reduced=media.matches,hold=false,records=[],items=[],notes=[],plan,hot=-1,lastY=-1,sel=0,w=1,h=1,end=1,requested=null
let t=0,then=0,lx=0,ly=0,px=0,py=0,vel=0,frameNumber=0,auto=false,panClock=0,restoring=false,resizePending=0,changeDelay=0
const localFile=location.protocol==='file:'
const currentTopic=()=>topic(routeHash())
const saved=new Map()
let formState=[],hydrateRun=0
let caseIndex=caseChoice(options)??0,showEntry=caseChoice(options)!==null
let route=currentTopic(),curve,resizeTrigger,speaker
const briefMode=()=>readParams().get('brief')==='1'
let focusedTalk=briefMode(),order=[]
const shortBar=document.querySelector('.mast-short'),selectShort=document.querySelector('.meeting-entry')
function reflectMode(){
 order=sequence(items,focusedTalk)
 document.documentElement.classList.toggle('short-talk',focusedTalk)
 selectShort.textContent=focusedTalk?'切回全案':'重点讲解'
 selectShort.setAttribute('aria-pressed',String(focusedTalk))
}
function showSpeaker(idx){
 if(focusedTalk){
   const at=order.indexOf(idx)
   shortBar.querySelector('output').textContent=(at<0?'补充':String(at+1).padStart(2,'0'))+' / '+order.length
   shortBar.querySelector('[data-back]').disabled=cueAt(order,idx,-1)<0
   shortBar.querySelector('[data-next]').disabled=cueAt(order,idx,1)<0
 }
 speaker?.update({notes,index:idx,target:plan.target,days:plan.days,brief:focusedTalk})
}
function setMeeting(v){
 if(!plan)return
 interrupt();setAuto(false);exitDetails()
 focusedTalk=v
 reflectMode()
 showSpeaker(sel)
 mast.show()
 urlState(items[sel].id)
}
const layers=makeLayers(main,()=>{if(!restoring&&!requested&&items[sel])urlState(items[sel].id)})
const sceneOverlays=new Set()
let run=null,trackTime=0
history.scrollRestoration='manual'
const mainWidth=()=>document.documentElement.clientWidth
const reading=readingPace()
const useLenis=()=>{
 curve?.destroy()
 curve=new Lenis({autoRaf:false,lerp:.146,wheelMultiplier:1,virtualScroll:d=>reduced||hold||reading.wheel(d,curve),smoothWheel:!reduced,syncTouch:false,overscroll:false,autoResize:false,
    prevent:el=>el.closest?.('dialog,[data-native],.kc-scroll,.menu-chapters,.ksg-scroll')!=null})
 curve.on('scroll',()=>{if(document.hidden)draw(performance.now(),true)})
}
function lock(block,owner='navigation'){
 if(block)interrupt()
 if(block)sceneOverlays.add(owner);else sceneOverlays.delete(owner)
 if((sceneOverlays.size>0)===hold)return
 hold=sceneOverlays.size>0;document.documentElement.toggleAttribute('data-locked',hold)
 if(hold){curve.stop();setAuto(false)}
 else curve.start()
}
function exitDetails(){
 mast.hide()
 if(!hold)return
 for(const overlay of document.querySelectorAll('dialog[open]')){
    overlay.dispatchEvent(new Event('cancel',{cancelable:true}))
    if(overlay.open)overlay.dispatchEvent(new Event('cancel',{cancelable:true}))
 }
 document.querySelector('.kc-detail .kc-back')?.click()
}
function motion(value){
 if(typeof value==='boolean'&&value!==reduced){reduced=value;document.documentElement.classList.toggle('quiet',value);let locked=hold;useLenis();if(locked)curve.stop();measure()}
 return reduced
}
const mast=setupMast({lock,motion})
function pageY(node){return Math.round(node.getBoundingClientRect().top+window.scrollY)}
function absolute(item){
 let k=item.rec
 return clamp(k.top + (k.isPin ? (item.spot||0)*k.distance: -(k.def.under??0)),0,end)
}
function measure(){
 finishJoin()
 const oldW=w,oldH=h
 w=mainWidth();h=document.querySelector('.screen')?.clientHeight||innerHeight
 curve.resize()
 end=Math.max(1,document.documentElement.scrollHeight-innerHeight)
 for(const rec of records){
   const y=pageY(rec.el),height=rec.el.offsetHeight
   rec.top=y;rec.height=height;rec.bottom=y+height;rec.distance=Math.max(0,height-(rec.screen?.offsetHeight||h))
 }
 for(const rec of records){
   if(oldW!==w||oldH!==h||rec.needsResize){
     rec.instance?.resize?.()
     rec.needsResize=false
   }
 }
 reading.plan(records,h,plan.weeks.length)
 let lastEnd=-Infinity
 for(const item of items){
    item.dest=absolute(item)
    const threshold={
     'product-stage':.286,audience:.72,legacy:.692,conversion:.238,deposit:.583,rhythm:.45,remarketing:.55,matrix:.52,previews:.187,formats:.285,capture:.374,reserve:.478,notify:.582,
     review:.686,sales:.790,remind:.894,wall:.65,
     launch:(plan.launchWeek-.5)/(plan.weeks.length-1),shipment:(plan.weeks.length-1.5)/(plan.weeks.length-1),
     relations:.19,press:.35,'creator-proof':.51,field:.67,pepcom:.83
    }[item.id]
    item.line=threshold!=null?item.rec.top+threshold*item.rec.distance:item.id===item.section?item.rec.top-((item.rec.def.line??.30)*h):
      Math.max(item.rec.top,item.dest-Math.min(.11*h,.055*item.rec.distance))
    item.line=Math.min(item.dest,Math.max(item.line,lastEnd+Math.min(.06*h,Math.max(2,(item.dest-lastEnd)*.5))))
    lastEnd=item.dest
 }
 lastY=-1
 if(auto){run=makeTour(records,h);trackTime=run.locate(scrollY)}
}
function remember(){
 const item=items[sel]
 if(!item)return null
 const r=item.rec
 const y=lastY===-1?scrollY:lastY
 const f=r.distance>0?clamp((y-r.top)/r.distance):0
 const week=r.def.id==='weeks'?Math.round(f*(plan.weeks.length-1)):-1
 return {id:item.id,at:Math.abs(y-item.dest)<3,week:plan.weeks[week],index:week,oldCount:plan.weeks.length,
     fraction:f,offset:y-r.top,y}
}
function matchY(mark,byPlan=false){
 const item=items.find(q=>q.id===mark?.id)
 if(!item)return scrollY
 if(mark.at)return item.dest
 const r=item.rec
 if(mark.week&&byPlan){
    let k=mark.index
    if(k>=mark.oldCount-4)k=plan.weeks.length-(mark.oldCount-k)
    else if(k>=8)k=Math.min(k,plan.weeks.length-5)
    return r.top+clamp(k/(plan.weeks.length-1))*r.distance
 }
 if(mark.offset<0)return r.top+Math.max(-h*.25,mark.offset)
 if(byPlan&&!r.isPin)return r.top+clamp(mark.offset,0,Math.max(r.height-h*.45,0))
 return r.top+mark.fraction*r.distance
}
function scheduleMeasure(){
 if(resizePending)return
 const mark=remember()
 resizePending=requestAnimationFrame(()=>{
    resizePending=0
    const changed=w!==mainWidth()||h!==document.querySelector('.screen')?.clientHeight
    measure()
    if(changed&&mark&&!requested&&!restoring&&!hold){
       move(matchY(mark),{instant:true})
    }
    if(!document.hidden)draw(performance.now(),true)
 })
}
function taskURL(id,push=false){
 let u=new URL(location.href)
 if(localFile){
   const params=new URLSearchParams()
   if(plan.target!==goals[0])params.set('goal',String(plan.target))
   if(plan.days!==terms[0])params.set('days',String(plan.days))
   if(focusedTalk)params.set('brief','1')
   const tail=params.toString()
   u.hash=(id&&id!=='cover'||tail?id||'cover':'')+(tail?'?'+tail:'')
   return u
 }
 if(focusedTalk)u.searchParams.set('brief','1');else u.searchParams.delete('brief')
 if(!auto)u.searchParams.delete('play')
 if(id!=='case-list')u.searchParams.delete('case')
 const entry=!push&&u.searchParams.has('at')&&items.find(item=>item.id===currentTopic())
 const exact=entry?.rec?.isPin&&Math.abs(scrollY-startDestination(entry,u.searchParams))<2
 if(!exact){
   u.searchParams.delete('at')
   u.hash=id==='cover'||!id?'':id
 }
 if(plan.target!==goals[0])u.searchParams.set('goal',plan.target)
 else u.searchParams.delete('goal')
 if(plan.days!==terms[0])u.searchParams.set('days',plan.days)
 else u.searchParams.delete('days')
 return u
}
function urlState(id,push=false,progress){
 try{
   const u=taskURL(id,push)
   const query=localFile?new URLSearchParams(u.hash.split('?')[1]||''):u.searchParams
   if(id==='case-list'&&!query.has('at')){
     if(showEntry)query.set('case',caseIndex+1)
     else query.delete('case')
   }else if(Number.isFinite(progress)&&id!=='case-list')query.set('at',String(clamp(progress)))
   if(localFile)u.hash=(id==='cover'&&!query.size?'':id)+(query.size?'?'+query:'')
   if(u.href!==location.href)history[push?'pushState':'replaceState']({id},'',u)
 }catch{}
}
function models(){
 let q=readParams()
 return [goals.includes(+q.get('goal'))?+q.get('goal'):goals[0],terms.includes(+q.get('days'))?+q.get('days'):terms[0]]
}
// The same DOM and live cameras survive a quote change when their content is invariant.
const staticScenes=new Set('cover operations creators case-list platform'.split(' '))
function release(rec){
 clearTimeout(rec.cooldown)
 rec.localCtrl?.abort()
 rec.instance?.dispose?.()
 for(const v of rec.videos){
   v.__generation=(v.__generation||0)+1
   v.__on=false;v.pause()
   if(v.hasAttribute('src')){v.removeAttribute('src');v.load()}
 }
}
function setup(afterChange=false,prepared=null){
 finishJoin()
 const previousGantt=records.find(r=>r.def.id==='gantt')
 const carryWeek=previousGantt?.instance?.readWeek?.()??previousGantt?.carried
 const before=main.querySelector('.ksg-timeline')?.querySelectorAll('.ksg-week').length||0
 const inputs=Array.from(main.querySelectorAll('.act-estimate input'),f=>f.value)
 if(inputs.length)formState=inputs
 const list=prepared||getReport(plan)
 const old=records
 const retain=afterChange&&old.length===list.length&&old.every((item,i)=>list[i].id===item.def.id)
 if(afterChange){
   if(retain){
     // Keep the camera and pointer state when switching targets or trial terms.
     const values=coverMetrics(plan)
     old[0].el.querySelectorAll('.flight-math strong').forEach((el,j)=>{
       if(el.textContent!==values[j][2])el.textContent=values[j][2]
     })
     const fragment=document.createElement('template')
     fragment.innerHTML=markupFor(list.filter(item=>!staticScenes.has(item.id)),plan,true)
     for(const rec of old){
       if(staticScenes.has(rec.def.id))continue
       release(rec)
       const node=fragment.content.firstElementChild
       if(node.id!==rec.def.id)throw Error('Unexpected section order')
       rec.el.replaceWith(node)
     }
   }else{
     for(const rec of old)release(rec)
     main.innerHTML=markupFor(list,plan,true)
   }
   main.querySelectorAll('.act-estimate input').forEach((field,i)=>{if(inputs[i])field.value=inputs[i]})
 }
 records=list.map((def,i)=>{
   if(retain&&staticScenes.has(def.id)){
      old[i].def=def;old[i].needsResize=true
      return old[i]
   }
   const el=main.children[i]
   const screen=el.classList.contains('track')?el.querySelector('.screen'):null
   return {def,el,isPin:!!screen,screen,slot:screen||el,videos:[...el.querySelectorAll('video[data-film]')],shown:false,instance:null,needsResize:true,initialized:false}
 })
 if(Number.isInteger(carryWeek)&&carryWeek>=0){
    const week=carryWeek>=before-4?plan.weeks.length-(before-carryWeek):Math.min(carryWeek,plan.weeks.length-5)
    records.find(r=>r.def.id==='gantt').carried=clamp(week,0,plan.weeks.length-1)
 }
 items=pagesIndex(list).map(q=>({...q,rec:records.find(r=>r.def.id===q.section)}))
 notes=notesFor(items,plan);reflectMode()
 hot=-1;measure();layers.bind();unfold()
 resizeTrigger?.disconnect()
 resizeTrigger=new ResizeObserver(scheduleMeasure)
 resizeTrigger.observe(main)
 for(let r of records)if(!r.screen)resizeTrigger.observe(r.el)
}
// Keep layout heights and navigation available synchronously. Fill nearby content
// first, then prepare the remaining chapters during idle frames for text search.
function hydrate(rec){
 if(!rec.el.hasAttribute('data-deferred'))return false
 rec.slot.innerHTML=childMarkup(rec.def,plan)
 rec.el.removeAttribute('data-deferred')
 rec.videos=[...rec.slot.querySelectorAll('video[data-film]')]
 if(rec.def.id==='gallery')rec.slot.querySelectorAll('.act-estimate input').forEach((f,i)=>{if(formState[i])f.value=formState[i]})
 return true
}
function unfold(){
 const token=++hydrateRun
 let pending=records.filter(r=>r.el.hasAttribute('data-deferred'))
 document.documentElement.removeAttribute('data-populated')
 const next=fn=>window.requestIdleCallback?window.requestIdleCallback(fn,{timeout:165}):setTimeout(fn,22)
 function batch(idle){
    if(token!==hydrateRun)return
    const deadline=performance.now()+Math.max(1,Math.min(5,idle?.timeRemaining?.()||4))
    do{const r=pending.shift();if(r)hydrate(r)}while(pending.length&&performance.now()<deadline)
    if(pending.length)next(batch)
    else{
      layers.bind();document.documentElement.dataset.populated='1'
      // Start the two large photographic textures during cover idle time.
      const product=records.find(r=>r.def.art==='fieldwork')
      if(product&&!product.initialized&&window.requestIdleCallback)requestIdleCallback(idle=>{
        if(token===hydrateRun&&idle.timeRemaining()>6&&scrollY<h*.08&&!document.hidden)mount(product)
      })
    }
 }
 if(pending.length)next(batch)
 else document.documentElement.dataset.populated='1'
}
function mount(rec){
 if(rec.initialized)return
 if(hydrate(rec)&&rec.slot.querySelector('dialog'))layers.bind()
 rec.initialized=true
 rec.el.classList.add('warmed')
 materialize(rec.slot)
 rec.localCtrl=new AbortController()
 if(rec.def.art){
   const api={signal:rec.localCtrl.signal,jump,
     value:(field,fallback)=>saved.get(field)??fallback,
     remember:(field,value)=>saved.set(field,value),
     caseIndex:()=>caseIndex,
     setCase(i){
       if(!Number.isInteger(i)||i<0||i>7)return
       caseIndex=i;showEntry=true
       urlState('case-list',false)
     },
     wall(){
       showEntry=false
       urlState('case-list',false)
     },
     go(p,{instant=false}={}){
     if(hold||rec.localCtrl.signal.aborted)return
     setAuto(false);interrupt()
     move(rec.top+clamp(p)*rec.distance,{instant,duration:.76,after:()=>{
       if(items[sel]?.rec===rec&&rec.def.id==='case-list')urlState('case-list')
     }})
   },setPlan,lock(b){lock(b,rec)},measure:scheduleMeasure}
   rec.instance=components[rec.def.art].mount?.(rec.slot,plan,api,rec.def)||null
   if(rec.def.id==='case-list'&&showEntry)rec.instance?.selectCase?.(caseIndex)
   if(rec.def.id==='gantt'&&Number.isInteger(rec.carried))rec.instance?.goWeek(rec.carried)
 }
 for(const [i,el] of rec.videos.entries()){
    el.muted=true;el.defaultMuted=true;el.preload='metadata'
    if(el.dataset.poster)el.poster=mediaPath(el.dataset.poster)
    if(i===0&&!el.getAttribute('src'))el.src=mediaPath(el.dataset.film)
 }
}
function video(el,visible){
 if(el.__on===visible)return
 el.__on=visible
 if(visible){
   if(!el.getAttribute('src'))el.src=mediaPath(el.dataset.film)
   const revision=el.__generation=(el.__generation||0)+1
   el.play()?.catch(e=>{
     if(el.__generation!==revision||!el.__on)return
     el.__on=false
     if(e.name!=='AbortError')el.dataset.blocked='1'
   })
 }else {el.__generation=(el.__generation||0)+1;el.pause()}
}
function updatePosition(idx,y){
 if(!items.length)return
 sel=idx
 mast.tick(items[idx],y,end)
 if(hot!==idx){
    const focused=document.activeElement
    if(!hold&&focused&&main.contains(focused)&&focused.closest('main>section')!==items[idx].rec.el){
      const box=focused.getBoundingClientRect()
      if(box.bottom<=1||box.top>=innerHeight-1||focused.closest('[inert]'))focused.blur()
    }
    hot=idx
    main.dataset.index=idx;document.documentElement.dataset.section=items[idx].id
    showSpeaker(idx)
    clearTimeout(changeDelay)
    changeDelay=setTimeout(()=>{if(!requested&&!restoring&&!auto&&!hold)urlState(items[sel].id)},320)
 }
}
// A scroll can stop half-way through a counter or caption. Resolve its
// last few pixels of travel without adjusting the user's page position.
const stops={
  folio:[.009,.12,.22,.322,.426,.53,.634,.738,.842,.946],

  optical:[0,.15,.39,.547,.76,.99]
}
function motionProgress(r,value,now,active){
 const options=stops[r.def.art]
 if(auto||!options||!active){
   r.progress=null
   return value
 }
 let v=r.progress
 if(!v){v=r.progress={input:value,paint:value,stable:now,from:value}}
 if(v.input!==value){
    const moving=Math.abs(value-v.input)
    v.input=value;v.from=value;v.stable=now
    if(moving>.12||extraFar(r,value))v.paint=value
    else v.paint=lerp(v.paint,value,clamp(.2+Math.abs(vel)*.56,.2,1))
 }else if(now-v.stable<152)v.paint=lerp(v.paint,value,.35)
 else{
    const dest=options.reduce((a,b)=>Math.abs(b-value)<Math.abs(a-value)?b:a,options[0])
    const f=clamp((now-v.stable-152)/360)
    let target=Math.abs(value-dest)<.01||Math.abs(value-dest)>.122?value:dest
    if(r.def.art==='folio'&&Math.abs(value-dest)<.017)target=value
    if(r.def.art==='folio'&&value>=.187&&value<.285)target=.22
    if(r.def.art==='folio'&&value>=.285)target=options[3+clamp(Math.floor((value-.322)/.104+.5000001),0,6)]
    if(r.def.art==='optical'&&value<.72)target=value
    v.paint=reduced?target:lerp(v.from,target,f*f*(3-2*f))
 }
 return v.paint
}
function extraFar(r,p){return p===0||p===1}
function draw(now,extra=false){
 if(!records.length||!plan)return
 const y=window.scrollY
 const moved=lastY!==y
 if(extra&&!moved)return
 let dt=clamp((now-then)*.001,.00005,.068)
 if(!extra){then=now;t+=dt;frameNumber++}
 if(moved){vel=lastY===-1?0:lerp(vel,clamp((y-lastY)/Math.max(8,dt*1000),-8,8),.48);lastY=y}
 else vel*=Math.exp(-dt*7)
 let smooth=1-Math.exp(-dt*7.8)
 lx=lerp(lx,reduced?0:px,smooth);ly=lerp(ly,reduced?0:py,smooth)
 if(arrival&&(reduced||auto||now>=arrival.start+arrival.key[1]))arrival=null
 let current=0
 for(let i=0;i<items.length;i++){if(y+1e-6>=items[i].line)current=i;else break}
 if(y>=end-2)current=items.length-1
 updatePosition(current,y)
 for(const r of records){
   // Upload the curved wall before the album asks for a second WebGL atlas.
   const lead=r.def.art==='optical'?4.15:r.def.art==='folio'||r.def.art==='exhibit'?2.55:1.72
   const Y=r.top-y,B=r.bottom-y,near=Y<h*lead&&B>-.86*h,show=Y<h&&B>0
   if(near&&!r.initialized)mount(r)
   if(near&&r.cooldown){clearTimeout(r.cooldown);r.cooldown=0}
   if(!near&&r.initialized&&!r.cooldown&&r.def.art==='folio'){
     r.cooldown=setTimeout(()=>{
       if(Math.abs(r.top-window.scrollY)<h*2||(r.bottom>scrollY&&r.top<scrollY+2.6*h)){r.cooldown=0;return}
       r.localCtrl?.abort();r.instance?.dispose?.();r.instance=null
       r.slot.classList.remove('library-loaded');r.slot.querySelector('canvas').replaceWith(r.slot.querySelector('canvas').cloneNode(false))
       r.initialized=false;r.cooldown=0
     },15000)
   }
   if(!show&&!r.shown)continue
   const view=show?clamp((Math.min(B,h)-Math.max(Y,0))/Math.max(1,Math.min(h,r.height))):0
   const a=r.isPin?clamp(-Y/Math.max(1,r.distance)):clamp((h-Y)/(h+r.height))
   const active=r.isPin&&Y<=.99&&B>=h-.99
   if(r.shown!==show){r.shown=show;r.el.classList.toggle('in-view',show)}
   if(r.instance?.frame&&(moved||!extra||!show)){
      const state={navigating,p:entrance(motionProgress(r,a,now,active),arrival,r,now),x:lx,y:ly,v:vel,t,dt,w,h,reduced,view,mobile:w<=760&&!(w>h&&h<=560),active,top:Y,bottom:B}
      r.instance?.frame?.(state)
   }
   for(let e of r.videos)video(e,!document.hidden&&view>.03&&e.dataset.off!=='1'&&(!reduced||e.dataset.manual==='1')&&!e.dataset.blocked)
 }
 joinScenes(records,y,w,h,plan,reduced||hold||!!cut)
}
let pendingMotion=0,navigating=false
function interrupt(){
 const outstanding=requested!==null||navigating||!!cut
 arrival=null
 pendingMotion++
 if(cut){cut.cancel();cut=null}
 if(!outstanding)return
 if(navigating)curve?.reset()
 requested=null;navigating=false
 speaker?.settle?.()
}
function move(y,{instant=false,duration=1,announce,after}={}){
 reading.clear()
 const ticket=++pendingMotion
 let position=clamp(y,0,end)
 const direct=instant||reduced||document.hidden||Math.abs(position-scrollY)<4
 navigating=!direct
 const finish=()=>{
   if(ticket!==pendingMotion)return
   navigating=false
   draw(performance.now(),true);requested=null
   if(announce)mast.show()
   after?.()
 }
 if(direct){
   curve.scrollTo(position,{immediate:true,force:true})
   if(Math.abs(scrollY-position)>1)window.scrollTo(0,position)
   finish()
 }else curve.scrollTo(position,{duration,lerp:undefined,easing:z=>1-Math.pow(1-z,4),force:true,onComplete:finish})
}
const pageCurtain=document.querySelector('.veil')
let cut=null,arrival=null
function jump(id,config={}){
 id=topic(id)
 const item=items.find(s=>s.id===id)
 if(!item)return
 if(id==='case-list'&&Number.isInteger(config.case)){
    caseIndex=clamp(config.case,0,7);showEntry=true
    item.rec.instance?.selectCase?.(caseIndex)
    config={progress:.70,...config}
 }
 const {instant=false,push=true,focus=false,silent=false,landed,progress,destination=Number.isFinite(progress)?item.rec.top+clamp(progress)*item.rec.distance:item.dest}=config
 if(!silent)setAuto(false)
 if(!silent&&item.rec.instance&&item.id!=='case-list')item.rec.instance.reset?.()
 const source=astyle()
 function astyle(){
   const open=mast.open()
   if(!open)return null
   const btn=document.querySelector('.drawer:not([hidden]) a[href="#'+item.id+'"]')
   const rect=btn?.getBoundingClientRect()
   return rect?.width ? [rect.left+rect.width/2,rect.top+rect.height/2] : [w/2,h/2]
 }
 mast.hide()
 if(hold)return
 interrupt()
 const job=pendingMotion
 requested=id
 clearTimeout(changeDelay)
 const jumpFar=!!source||Math.abs(destination-scrollY)>h*1.74
 const finish=()=>{
   if(job!==pendingMotion||hold||requested!==id||!item.rec.el.isConnected)return
   move(destination,{instant:instant||jumpFar,duration:.72,announce:true,after:()=>{
      if(focus||main.contains(document.activeElement))item.rec.el.focus({preventScroll:true})
      if(!silent)urlState(id,push,progress)
      landed?.()
   }})
 }
 if(!reduced&&!instant&&!document.hidden&&jumpFar&&pageCurtain.animate){
   // Only prime assets while the previous page is still covering the screen.
   if(hydrate(item.rec)&&item.rec.slot.querySelector('dialog'))layers.bind()
   materialize(item.rec.slot)
   const direction=item.dest>scrollY?1:-1
   cut=(source?menuCut:passage)(pageCurtain,plan,item,direction,()=>{
      if(!Number.isFinite(progress))arrival=arrive(item)
      finish()
   },()=>{cut=null},source)
 }else finish()
}
function step(by){
 let i=requested?items.findIndex(e=>e.id===requested):sel
 const next=items[cueAt(order,i,by)]
 if(next)jump(next.id,{focus:true})
}
function setPlan({target=plan.target,days=plan.days}){
 if(!goals.includes(target)||!terms.includes(days)){
   showSpeaker(sel);return
 }
 setAuto(false);interrupt();exitDetails()
 if(plan.target===target&&plan.days===days)return
 const previousTarget=plan.target
 const active=items[sel]
 const mark=remember()
 const focused=document.activeElement
 const anchor=focused?.matches('[data-days],[data-target]')?focused:null
 const control=anchor?.closest('section[data-topic]')
 const key=anchor?.hasAttribute('data-target')?'target':'days'
 plan=makePlan(target,days)
 setup(true)
 let item=items.find(q=>q.id===active.id)
 const pos=matchY(mark,true)
 move(pos,{instant:true})
 let matching=control&&document.getElementById(control.id)?.querySelector('[data-'+key+'="'+plan[key]+'"]')
 if(matching)matching.focus({preventScroll:true})
 if(active.id==='overview'&&!reduced)turnDecision(item.rec.slot,previousTarget,plan.target)
 urlState(item.id)
 document.querySelector('#status').textContent='已切换为 '+target.toLocaleString('en-US')+' 美元目标。'
}
function setAuto(next){
 if(next===auto)return
 if(next)interrupt()
 auto=next
 panClock=performance.now()
 document.documentElement.classList.toggle('tour',auto)
 if(auto){
   run=makeTour(records,h)
   if(scrollY>=end-8)move(0,{instant:true})
   trackTime=run.locate(scrollY)
 }
 document.documentElement.style.removeProperty('--tour-time')
}
function playFrame(now){
 if(!auto||hold||document.hidden)return
 const diff=clamp(now-panClock,0,44)
 panClock=now
 trackTime+=diff*.001
 if(trackTime>=run.duration){move(end,{instant:true});setAuto(false);return}
 const next=run.read(trackTime)
 if(Math.abs(scrollY-next)>.51)curve.scrollTo(next,{immediate:true,force:true})
 px=.46*Math.sin(trackTime*.94)
 py=.3*Math.cos(trackTime*.74)
}
function raf(now){
 requestAnimationFrame(raf)
 if(document.hidden)return
 if(!navigating&&!hold&&curve.isScrolling==='smooth'&&Math.abs(curve.animatedScroll-scrollY)>2){
   curve.reset();reading.clear()
 }
 curve.raf(now)
 playFrame(now)
 if(hold){
   // A modal can move its own camera while the page and all other scenes are paused.
   for(const owner of sceneOverlays)owner.instance?.overlayFrame?.(clamp((now-then)*.001,0,.068),w,h,reduced)
   then=now;return
 }
 if(!reduced||lastY!==scrollY||Math.abs(vel)>.05||frameNumber%4===0)draw(now)
 else frameNumber++
}
function popup(){
 const win=speaker.open()
 if(!win){
   let msg=document.querySelector('.status-pop')
   msg.textContent='浏览器拦截了演讲者窗口。允许此网站打开弹窗后再按 P。'
   msg.hidden=false;setTimeout(()=>msg.hidden=true,6400)
 }
}
function restore(){
 interrupt();setAuto(false);exitDetails()
 const [target,days]=models(),id=currentTopic()||'cover'
 restoring=true
 focusedTalk=briefMode();reflectMode()
 if(plan.target!==target||days!==plan.days){plan=makePlan(target,days);setup(true)}
 const item=items.find(s=>s.id===id)||items[0]
 if(item.id==='case-list'){
    const pick=caseChoice(readParams())
    caseIndex=pick??0;showEntry=pick!==null
    if(showEntry)item.rec.instance?.selectCase?.(caseIndex)
    else item.rec.instance?.returnToWall?.()
 }
 jump(item.id,{instant:true,push:false,destination:startDestination(item)})
 restoring=false;showSpeaker(sel)
}
function startDestination(item,query=readParams()){
 const s=query.get('at')
 if(item.id==='case-list'&&s===null){
   if(caseChoice(query)!==null)return item.rec.top+item.rec.distance*.70
 }
 return s!==null&&Number.isFinite(Number(s))&&item.rec.isPin ?
      clamp(item.rec.top+item.rec.distance*clamp(Number(s)),0,end) : item.dest
}
async function buildDocument(){
 const style=document.getElementById('report-style')
 const styled=!style||style.sheet?Promise.resolve():new Promise(done=>{
   const ready=()=>{style.media='all';done()}
   style.addEventListener('load',ready,{once:true});style.addEventListener('error',ready,{once:true})
   if(style.sheet)ready()
 })
 const list=getReport(plan)
 const complete=!window.__MEDIA__&&plan.days===terms[0]&&plan.target===goals[0]
 const first=complete?main.childElementCount:0
 const next=document.createDocumentFragment()
 const block=document.createElement('template')
 for(let i=first;i<list.length;i+=7){
    block.innerHTML=markupFor(list.slice(i,i+7),plan,true)
    next.append(block.content)
    if(i+7<list.length)await yieldMain()
 }
 await styled
 if(style)style.media='all'
 if(first===0)main.replaceChildren(next)
 else main.append(next)
 await yieldMain()
 return list
}
function yieldMain(){
 if(window.scheduler?.yield)return window.scheduler.yield()
 return new Promise(resolve=>setTimeout(resolve,0))
}
async function boot(){
 plan=makePlan(...models())
 const prepared=await buildDocument()
 useLenis()
 route=currentTopic()
 setup(false,prepared)
 speaker=attachSpeaker({onGoto:(i,landed)=>{exitDetails();if(items[i])jump(items[i].id,{instant:document.hidden,push:false,landed})},onPlan:setPlan,onMode:setMeeting})
 const initial=items.find(s=>s.id===route)||items[0]
 move(startDestination(initial),{instant:true})
 draw(performance.now())
 document.documentElement.setAttribute('data-ready','1')
 // Browsers can apply a native fragment scroll after the first scripted seek.
 // Re-apply an untouched deep link after parsing and after the fonts settle.
 const opened=new AbortController()
 for(const ev of ['wheel','pointerdown','touchstart','keydown','popstate','hashchange'])
   window.addEventListener(ev,()=>opened.abort(),{signal:opened.signal,passive:true,capture:true})
 function land(){
   if(opened.signal.aborted||auto||requested||hold||!items.includes(initial))return
   const before=scrollY
   const nearStart=Math.abs(before-startDestination(initial,options))<Math.max(50,h*.25)
   const nativeHash=Math.abs(before-initial.rec.top)<3
   if(!nearStart&&!nativeHash)return
   measure()
   const y=startDestination(initial,options)
   if(Math.abs(scrollY-y)>.9)move(y,{instant:true})
   draw(performance.now())
 }
 const parsed=new Promise(done=>{
   if(document.readyState!=='loading')done()
   else document.addEventListener('DOMContentLoaded',()=>done(),{once:true})
 })
 const loaded=new Promise(done=>{
   if(document.readyState==='complete')done()
   else window.addEventListener('load',()=>done(),{once:true})
 })
 if(route)parsed.then(()=>requestAnimationFrame(land))
 document.fonts.ready.then(land)
 Promise.all([loaded,document.fonts.ready]).then(()=>requestAnimationFrame(()=>{land();opened.abort()}))
 document.addEventListener('click',e=>{
   if(e.defaultPrevented||e.button||e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return
   const anchor=e.target.closest('a[href^="#"]')
   if(anchor&&items.some(i=>'#'+i.id===anchor.hash)){
     e.preventDefault();jump(anchor.hash.slice(1),{focus:e.detail===0});return
   }
   if(e.target.closest('[data-meeting]')){mast.hide();setMeeting(!focusedTalk);return}
   if(e.target.closest('[data-tour]')){mast.hide();setAuto(true);return}
   let b=e.target.closest('[data-days],[data-target]')
   if(b?.hasAttribute('data-target'))setPlan({target:Number(b.dataset.target)})
   if(b?.hasAttribute('data-days'))setPlan({days:Number(b.dataset.days)})
   if(e.target.closest('[data-back]'))step(-1)
   if(e.target.closest('[data-next]'))step(1)
 })
 let recTimer=0
 window.addEventListener('scroll',()=>{
    if(items[sel]?.id!=='case-list'||requested||restoring||auto||hold)return
    clearTimeout(recTimer)
    recTimer=setTimeout(()=>{
      if(items[sel]?.id==='case-list'&&!requested&&!restoring&&!auto&&!hold)urlState('case-list')
    },360)
 },{passive:true})
 window.addEventListener('popstate',e=>{if(!layers.back(e))restore()})
 window.addEventListener('hashchange',()=>{if(!requested&&currentTopic()!==items[sel].id)restore()})
 window.addEventListener('pageshow',e=>{if(e.persisted)restore()})
 window.addEventListener('pointermove',e=>{
   if(e.pointerType==='touch'||auto)return
   px=clamp(2*e.clientX/w-1,-1,1);py=clamp(2*e.clientY/h-1,-1,1)
 },{passive:true})
 document.documentElement.addEventListener('pointerleave',()=>{px=py=0})
 for(const ev of ['wheel','touchstart','pointerdown'])window.addEventListener(ev,()=>{
   if(auto)setAuto(false)
   if(!hold)interrupt()
 },{passive:true,capture:true})
 document.addEventListener('keydown',e=>{
   if(e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable],dialog,[role=slider]'))return
   if(e.key==='Tab'){mast.show();return}
   if(e.key.toLowerCase()==='m'&&(!hold||mast.open())){e.preventDefault();mast.toggle();return}
   if(mast.open()||hold||document.querySelector('dialog[open]'))return
   if(e.key===' '&&e.target.closest('button,a,summary'))return
   const key=e.key.toLowerCase()
   let act
   if(key==='p')act=popup
   else if(key==='b'&&!e.repeat)act=()=>setMeeting(!focusedTalk)
   else if(key==='a')act=()=>setAuto(!auto)
   else if(/^[0-5]$/.test(key))act=()=>jump(mainIDs[Number(key)],{focus:true})
   else if(key==='end')act=()=>jump(items.at(-1).id)
   else if(key==='home')act=()=>jump('cover')
   else if(['arrowright','pagedown',' '].includes(key))act=()=>step(e.shiftKey?-1:1)
   else if(['arrowleft','pageup'].includes(key))act=()=>step(-1)
   else if(key==='escape')act=()=>setAuto(false)
   if(act){e.preventDefault();act()}
 })
 window.addEventListener('resize',scheduleMeasure)
 document.addEventListener('toggle',scheduleMeasure,true)
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden)for(let r of records)for(let v of r.videos)video(v,false)
   else{then=panClock=performance.now();scheduleMeasure()}
 })
 media.addEventListener?.('change',e=>motion(e.matches))
 if(options.get('play')==='1'&&!reduced)setAuto(true)
 window.__resumePresentation?.()
 requestAnimationFrame(raf)
}
boot()
