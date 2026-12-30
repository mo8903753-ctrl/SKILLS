import {preparePixels,pixelsForTexture} from '../core/pixels.js'
import {asset,clamp,fade,lerp,on} from '../core/ui.js'
import {data} from '../settings.js'
import {projection} from './projection.js'
import {archiveRecords,cassetteMarkup,cassetteArchive,cassetteMotion,paintCassette,esc,visible} from './handoff-cassettes.js'

function dossier(plan){
  const rows=data.blocks.brief.rows
  const fallback=[
    ['启动前','明确合作范围','确认执行范围、负责人和审核流程。'],
    ['策划期','核对产品信息','确认核心卖点、参数和使用边界。'],
    ['制作期','提供素材与样机','核对图片、视频和样机的使用授权。'],
    ['发布前','确认交付与售后','核对发货计划和售后服务安排。']
  ]
  return fallback.map(([date,name,body],i)=>{
    const row=rows[i]||[],custom=data.handoff?.[i]
    const input=Array.isArray(custom)?{date:custom[0],name:custom[1],body:custom[2]}:custom
    return {date:esc(visible(input?.date,date,plan)),name:esc(visible(input?.name??row[0],name,plan)),
      body:esc(visible(input?.body??row[1],body,plan)),
      metric:esc(visible(row[2],'确认人',plan)),value:esc(visible(row[3],'品牌方',plan))}
  })
}

const entryCurve=[[.346,.346],[.42,.488],[.49,.527],[.55,.538],[.643,.594],[.693,.649],[.744,.744]]
const briefStops = [.06,.206,.345,.488]
const assetStops = [.669,.744,.817,.890,.966]
const arrow = '<svg viewBox="0 0 32 20" aria-hidden="true"><path d="M1 10h29m-9-9 9 9-9 9" stroke="currentColor" fill="none" stroke-width="2"/></svg>'
const image=(file,title,cls='')=>asset(file,title,cls,'draggable="false" style="object-position:50% 50%"')
const release = '<button type="button" class="ho-free" hidden>恢复随滚动</button>'
export function markup(plan){
  const tasks=dossier(plan),collected=archiveRecords(plan)
  const photo=i=>image(esc(data.features[i].photo),esc(visible(data.features[i].title,'产品图',plan)))
  const heading=esc(visible(data.blocks.brief.title,'品牌方配合清单',plan))
  const note=i=>`<small style="display:block;font:400 clamp(11px,1.08vw,19px)/1.32 var(--sans);margin-top:.23em">${tasks[i].body}</small>`
  return `<div class="ho-stage">
    <div class="ho-mat" aria-hidden="true"></div>
    <div class="ho-brief">
      <div class="ho-proof"><div class="ho-gate"><div class="ho-reel">
        <div class="ho-print ho-deal"><div class="ho-contract">
         <b>MadSpace　×　${esc(data.product)}</b><strong>${tasks[0].name}</strong>
         <span>市场 <i>${esc(data.market)}</i></span><span>业务 <i>${plan.crowd?'众筹':'独立站'}</i></span><span>${tasks[0].metric} <i>${tasks[0].value}</i></span>
         <em>01</em><u>${tasks[0].date}</u>
        </div></div>
        <div class="ho-print ho-ksp">${photo(0)}<strong style="font-size:5.8cqw">${tasks[1].name}</strong><span>${tasks[1].metric}　/　${tasks[1].value}</span></div>
        <div class="ho-print ho-kit"><div>${photo(1)}${photo(2)}${photo(3)}</div><b style="font-size:5.4cqw">${tasks[2].name}</b></div>
        <div class="ho-print ho-ship">${photo(3)}<div><span>${tasks[3].name}</span><strong style="font-size:7cqw">${tasks[3].date}</strong><i></i></div></div>
      </div></div></div>
      <div class="ho-ledger">
        <div class="ho-title"><h2>${heading}</h2>${release}</div>
        <div class="ho-list" role="group" aria-label="交接排期">
          ${tasks.map((a,i)=>`<button type="button" class="ho-job"><span>${a.date}</span><b>${a.name}${note(i)}</b></button>`).join('')}
        </div>
      </div>
    </div>
    <div class="ho-legacy" inert>
      <canvas class="ho-canvas" aria-hidden="true"></canvas>
      <div class="ho-backup" aria-hidden="true"><div class="ho-pocket">
        ${collected.map(a=>image(a.photo,esc(a.title),'ho-slip')).join('')}
        <div class="ho-lip">${asset('assets/photo/madspace.png','','ho-logo','draggable="false"')}</div>
      </div></div>
      <div class="ho-cassettes" aria-hidden="true">${cassetteMarkup(collected)}</div>
      <button type="button" class="ho-index" aria-haspopup="dialog" hidden>查看资产目录 ↗</button>
      <button class="ho-pull" type="button" aria-label="抽取下一份档案"></button>
      <div class="ho-register">
        <div class="ho-title"><h2>项目资产</h2>${release}</div>
        <div class="ho-assets" role="group" aria-label="项目资产">
          ${collected.map(({title,detail,copy})=>`<button type="button" class="ho-record">
            <span><b>${esc(title)}</b><span>${esc(detail)}</span>${arrow}</span><span class="ho-use">${esc(copy)}</span>
          </button>`).join('')}
        </div>
      </div>
    </div>
    ${cassetteArchive(collected)}
  </div>`
}

// Long plateaus, with the picture moving between them. No interpolated text.
function passage(p,stops) {
  for(let i=1;i<stops.length;i++){
    if(p<=stops[i]){
      const d=stops[i]-stops[i-1]
      return i-1+fade(stops[i-1]+.28*d,stops[i]-.28*d,p)
    }
  }
  return stops.length-1
}
function detent(n,previous){
  return Math.abs(n-previous)<.57 ? previous : Math.round(n)
}
const move = (x,y) => `translate3d(${x}px,${y}px,0)`
const pressed = (el,yes)=>{
  if(el.getAttribute('aria-pressed')!==String(yes))el.setAttribute('aria-pressed',String(yes))
}

export function mount(root,plan,api,def) {
  const {signal}=api
  const scene=root.querySelector('.ho-stage')
  const one=s=>scene.querySelector('.ho-'+s)
  const all=s=>Array.from(scene.querySelectorAll('.ho-'+s))
  const brief=one('brief'),ledger=one('ledger'),reel=one('reel')
  const mat=one('mat'),gate=one('gate'),canvas=one('canvas')
  const jobs=all('job'),prints=all('print')
  const archive=one('legacy'), register=one('register'), records=all('record')
  const sheets=all('slip'), backup=one('backup'), pocket=one('pocket'), pull=one('pull')
  const [autoBrief,autoAsset]=all('free')
  const cassettes=all('cassette'), cassetteDeck=one('cassettes')
  const collection=one('collection'),indexButton=one('index')
  let collectionLocked=false
  function unlockCollection(){
    if(!collectionLocked)return
    collectionLocked=false
    api.lock(false)
  }
  function closeCollection(){
    if(collection.open)collection.close()
    unlockCollection()
  }
  on(indexButton,'click',()=>{
    collection.showModal()
    collectionLocked=true
    api.lock(true)
  },signal)
  on(one('close-index'),'click',closeCollection,signal)
  on(collection,'close',()=>{if(!collection.open)unlockCollection()},signal)
  on(collection,'click',e=>{if(e.target.closest('a[href^="#"]'))closeCollection()},signal)
  let readingList=false, readingAssets=false
  let alive=true, rig, layout, previous, drag, ignoreTap=false
  let jobPin=null,assetPin=null
  let job=0,item=0,reading=-1,recordAt=-1
  let tray=0,roll=0,manualRoll=false,manualTray=false
  let width=0,height=0,box,observer
  const resetDrag=()=>{
    if(drag&&pull.hasPointerCapture?.(drag.id))pull.releasePointerCapture(drag.id)
    drag=null
  }
  function selectJob(i){
    jobPin=i;manualRoll=true
    labels(i,item)
  }
  function selectAsset(i){
    assetPin=i;manualTray=true
    labels(job,i)
  }
  jobs.forEach((btn,i)=>on(btn,'click',()=>selectJob(i),signal))
  records.forEach((btn,i)=>on(btn,'click',()=>selectAsset(i),signal))
  function reset(){
    if(!alive)return
    resetDrag()
    ignoreTap=false
    jobPin=assetPin=null
    manualRoll=manualTray=false
    autoBrief.hidden=autoAsset.hidden=true
    // At an external jump the next progress sample owns both selectors.
    job=item=0
  }
  function follow(){
    reset()
    manualTray=manualRoll=true
    if(previous?.view)frame(previous)
  }
  on(autoBrief,'click',follow,signal)
  on(autoAsset,'click',follow,signal)
  on(pull,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!previous?.view)return
    ignoreTap=false
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:item,shift:0}
    pull.setPointerCapture(e.pointerId)
  },signal)
  on(pull,'pointermove',e=>{
    if(drag?.id!==e.pointerId||!layout)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!ignoreTap&&Math.abs(dx)<Math.max(7,Math.abs(dy)))return
    ignoreTap=true
    drag.shift=clamp(-dx/Math.max(80,layout.w*.42),-1,1)
  },signal)
  on(pull,'pointerup',e=>{
    if(drag?.id!==e.pointerId)return
    if(ignoreTap){
      const delta=Math.abs(drag.shift)>.20?Math.sign(drag.shift):0
      selectAsset(clamp(drag.from+delta,0,records.length-1))
    }
    resetDrag()
  },signal)
  on(pull,'pointercancel',resetDrag,signal)
  on(pull,'lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null},signal)
  on(pull,'click',e=>{
    if(!ignoreTap||e.detail===0)selectAsset((item+1)%records.length)
    ignoreTap=false
  },signal)
  function labels(i,j){
    job=i;item=j
    if(reading!==i){
      jobs.forEach((b,n)=>{
        pressed(b,n===i)
        prints[n].setAttribute('aria-hidden',String(n!==i))
      })
      reading=i
    }
    if(recordAt!==j){
      records.forEach((b,n)=>pressed(b,n===j))
      recordAt=j
    }
    const free=jobPin===null&&assetPin===null
    if(autoBrief.hidden!==free)autoBrief.hidden=autoAsset.hidden=free
  }
  function measure(s){
    width=s.w;height=s.h
    box={
      h:gate.offsetHeight,room:brief.offsetHeight,
    }
    layout={x:pull.offsetLeft,y:pull.offsetTop,w:pull.offsetWidth,h:pull.offsetHeight}
    layout.vertical=layout.w>width*.9
    layout.unit=Math.min(width/4.42,box.room/3.35)
    layout.center=height-box.room*.5
    // The crop terminates at the first grid track, never in a line of type.
    layout.mask=layout.vertical
      ? `inset(0 0 ${Math.max(0,height-layout.y-layout.h)}px 0)`
      : `inset(0 ${Math.max(0,width-layout.x-layout.w)}px 0 0)`
  }
  function resize(){layout=null;rig?.resize()}
  if(typeof ResizeObserver==='function'){
    observer=new ResizeObserver(resize)
    for(const el of [gate,pull])observer.observe(el)
  }
  function reader(x,y){
    prints.forEach((el,i)=>{
      const d=i-roll
      el.style.visibility=Math.abs(d)>=1?'hidden':''
      el.style.transform=move(0,box.h*d)
    })
    reel.style.setProperty('--tx',x)
    reel.style.setProperty('--ty',y)
  }
  function frame(s){
    if(!alive)return
    previous=s
    // Reserve a longer reading interval for the five sources before the folder closes.
    // Detail controls use the original timeline and remain at their established stops.
    if(!s.reduced&&s.p>.346&&s.p<.744){
      const stops=entryCurve
      const n=stops.findIndex(pair=>pair[0]>=s.p)
      const [l,a]=stops[n-1],[r,b]=stops[n]
      s={...s,p:lerp(a,b,(s.p-l)/(r-l))}
    }
    if(!s.view){
      if(drag)resetDrag()
      rig?.frame(s)
      return
    }
    if(!layout||width!==s.w||height!==s.h)measure(s)
    const {p,reduced}=s,x=reduced?0:s.x,y=reduced?0:s.y
    const step=reduced?1:1-Math.exp(-Math.min(s.dt||.016,.1)*18)
    const bridge=!reduced&&p>=.509&&p<.648
    const filing=p>=(reduced ? .572 : .523)
    readingList=p<=(reduced ? .572 : .515)
    readingAssets=filing&&(reduced||p>=(readingAssets ? .642 : .646))
    const showBrief=!filing||(bridge&&p<.556)
    mat.style.opacity=reduced?Number(filing):fade(.496,.527,p)
    brief.style.visibility=showBrief?'visible':'hidden'
    brief.style.opacity=reduced?'1':String(1-fade(.5,.526,p))
    brief.inert=!readingList
    ledger.style.visibility=readingList?'':'hidden'
    archive.style.visibility=filing||bridge?'visible':'hidden'
    archive.style.opacity=filing||bridge?1:0
    canvas.style.clipPath=readingAssets?layout.mask:''
    register.style.visibility=readingAssets?'visible':'hidden'
    cassetteDeck.hidden=!bridge
    indexButton.hidden=!readingAssets
    archive.inert=!readingAssets
    if(archive.inert&&drag)resetDrag()
    const pos=passage(p,briefStops),idx=passage(p,assetStops)
    const i=jobPin??detent(pos,job), j=assetPin??detent(idx,item)
    labels(i,j)
    const target=jobPin??(reduced?i:pos)
    const leaf=drag&&ignoreTap?clamp(drag.from+drag.shift,0,records.length-1):assetPin??(reduced?j:idx)
    roll=manualRoll?lerp(roll,target,step):target
    tray=manualTray?lerp(tray,leaf,step):leaf
    if(Math.abs(target-roll)<.001){manualRoll=false;roll=target}
    if(Math.abs(leaf-tray)<.001){manualTray=false;tray=leaf}

    if(showBrief)reader(x,y)
    if(p>.12&&!rig)rig=projection(canvas,api,kit=>cabinet(kit,sheets,one('logo'),cassettes))
    if(!rig)return
    // Keep the folder hidden while the last reader photos are on screen. The
    // GPU can prepare the full-size prints before the final photo changes hands.
    if(p<.12){rig.frame({...s,view:0});return}
    const pose=folderPose(s,layout,tray)
    backup.style.visibility=filing?'':'hidden'
    if(filing&&!canvas.classList.contains('is-rendered'))paperFallback(pose)
    if(bridge&&canvas.dataset.cassetteReady!=='true')fallbackCassettes(s,pose)
    rig.frame({...s,pose,bridge})
  }
  function paperFallback(pose){
    const {cx,cy,size,sink,rx,ry,rz}=pose
    backup.style.clipPath=readingAssets?layout.mask:''
    pocket.style.width=4.64*size+'px'
    pocket.style.transform=move(cx-2.32*size,cy+(sink-1.11)*size)+
      ` rotateX(${-rx}rad) rotateY(${ry}rad) rotateZ(${-rz}rad)`
    sheets.forEach((el,i)=>{
      const a=printPose(pose,i)
      el.hidden=!a.visible
      if(a.visible)el.style.transform=move(a.x*size,-a.y*size)+` rotate(${-a.rz}rad)`
    })
  }
  function fallbackCassettes(s,pose){
    cassettes.forEach((el,i)=>{
      const a=cassetteMotion(s,pose,i)
      const y=lerp(a.y-pose.size*pose.sink,pose.cy-pose.size*.35,a.feed)
      el.style.width=a.width+'px'
      el.style.transform=move(a.x,y)+` translate(-50%,-50%) perspective(750px) rotateZ(${-a.roll}rad) rotateY(${a.yaw}rad) rotateX(${-a.pitch}rad)`
      el.style.opacity=a.alpha*(1-fade(.39,.83,a.feed))
      el.style.setProperty('--ho-reflection',`${42+(s.x||0)*12+22*a.fan}%`)
    })
  }
  function dispose(){
    if(!alive)return
    alive=false;closeCollection();observer?.disconnect();resetDrag();rig?.dispose()
  }
  signal.addEventListener('abort',dispose,{once:true})
  return {frame,resize,reset,dispose}
}

// One optical path for the HTML print, the fallback and the Three.js camera.
const field=27
function folderPose(s,b,tray){
  const {w,h,p,reduced}=s
  const seat=reduced?1:fade(.576,.642,p)
  const intake=reduced?1:fade(.540,.609,p)
  const expose=reduced?1:fade(.613,.669,p)
  const x=reduced?0:s.x*intake, y=reduced?0:s.y*intake
  const page=tray*expose
  const flex=Math.sin((page%1)*Math.PI)**2
  const focal=h/(2*Math.tan(field*Math.PI/360))
  const unit=Math.min(b.w/5.64,b.h/5.22)
  // The lip starts below the frame even on a tall phone. At z=.346 the
  // projected image spans 3.81 × 2.60 of the same units used by the reader.
  const start=b.unit*focal/(focal+.346*b.unit)
  const sink=(1-intake)*Math.max(3.46,(h-b.center)/start+1.55)
  const arch=4*seat*(1-seat)
  return {
    w,h,x,y,seat,intake,expose,page,unit,focal,sink,flex,
    cx:lerp(w*.5,b.x+b.w*.5,seat),
    cy:lerp(b.center,b.y+b.h*.518,seat)-h*.046*arch,
    size:lerp(start,unit,seat),
    rx:-.26*intake+.11*seat-y*.071+.026*flex,
    ry:.17*intake-.29*seat+x*.117,
    rz:.075*intake-.147*seat+.019*x
  }
}
function printPose({page,expose,intake,sink,w,h,unit},i){
  const exit=clamp(page-i)
  const focus=fade(i-.94,i-.08,page)
  const side=i%2?1:-1
  const stack=(1-focus)*expose
  const fan=4*intake*(1-intake)
  // Lift through the opening before turning the paper towards the viewer.
  const clear=fade(.30,1,exit)
  return {
    visible:exit<1&&expose>.08,clear,
    x:side*(.19*stack+.035*i*fan)-(w/unit+4)*.52*clear,
    y:sink+intake*(-.20+.013*i)-.265*(1-expose)+.06*i*fan+1.10*focus*expose+exit*3.85+clear*(h/unit*.52),
    z:.333-i*.056+clear*.62,
    rz:side*(.071+.012*i)*stack+.035*focus*expose+.029*i*side*fan+.27*clear
  }
}

// A gusseted paper wallet. All dimensions are local to its lower fold.
function cabinet({T,renderer,canvas},originals,brand,cassettes){
  const world=new T.Scene(), camera=new T.PerspectiveCamera(field,1,.1,80)
  const wallet=new T.Group(), face=new T.Group()
  world.add(wallet);wallet.add(face)
  camera.position.z=12
  const doc=brand.ownerDocument, owned=new Set()
  function keep(obj){owned.add(obj);return obj}
  function mesh(group,geo,mat,x=0,y=0,z=0){
    const m=new T.Mesh(keep(geo),keep(mat))
    m.position.set(x,y,z)
    group.add(m)
    return m
  }
  function plane(group,w,h,mat,x,y,z){
    return mesh(group,new T.PlaneGeometry(w,h),mat,x,y,z)
  }
  function surface(w,h,read=false){
    const c=doc.createElement('canvas')
    c.width=w;c.height=h
    return c.getContext('2d',{willReadFrequently:read})
  }
  function texture(g){
    const t=keep(new T.CanvasTexture(g.canvas))
    t.colorSpace=T.SRGBColorSpace
    return t
  }
  // A repeatable fine grain for the dyed board, separate from the photographic emulsion.
  const fibres=new Uint8Array(256*256)
  let seed=71
  for(let i=0;i<fibres.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    fibres[i]=seed>>>24
  }
  const grain=keep(new T.DataTexture(fibres,256,256,T.RedFormat))
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.magFilter=T.LinearFilter
  grain.minFilter=T.LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.repeat.set(.77,.77)
  grain.needsUpdate=true
  const board=(color,bumpScale=.0015)=>new T.MeshStandardMaterial({
    color,roughness:.68,bumpMap:grain,bumpScale,side:T.DoubleSide
  })
  const light=new T.DirectionalLight(0xffffff,2.27)
  light.position.set(-3,6,6)
  const rim=new T.DirectionalLight(0xffffff,1.18)
  rim.position.set(3,1,-2)
  world.add(light,rim,new T.HemisphereLight(0xffffff,0xc2cee9,1.52))
  const back=new T.Shape()
  back.moveTo(-2.32,-1.92)
  back.lineTo(2.32,-1.92);back.lineTo(2.32,1.00)
  back.quadraticCurveTo(2.32,1.11,2.21,1.11)
  back.lineTo(-.54,1.11);back.bezierCurveTo(-.79,1.11,-.72,1.38,-.98,1.38)
  back.lineTo(-2.2,1.38);back.quadraticCurveTo(-2.32,1.38,-2.32,1.26)
  back.closePath()
  const cut=path=>new T.ExtrudeGeometry(path,{depth:.035,bevelSize:.014,bevelThickness:.013,bevelSegments:3,curveSegments:12})
  mesh(wallet,cut(back),board(0x0d3acd))
  const front=new T.Shape()
  front.moveTo(-2.32,0);front.lineTo(2.32,0);front.lineTo(2.32,2.24)
  front.quadraticCurveTo(2.32,2.35,2.21,2.35)
  front.lineTo(1.57,2.35);front.bezierCurveTo(1.26,2.35,1.27,2.03,1.03,2.03)
  front.lineTo(-2.2,2.03);front.quadraticCurveTo(-2.32,2.03,-2.32,1.91)
  front.closePath()
  face.position.set(0,-1.92,.46)
  mesh(face,cut(front),board(0x0d3acd))
  const seam=board(0x092ea7)
  for(const y of [.077,.12,.163])mesh(face,new T.BoxGeometry(4.60,.012,.012),seam,0,y,.05)
  mesh(wallet,new T.BoxGeometry(4.64,.043,.46),seam,0,-1.918,.231)
  const silver=new T.MeshStandardMaterial({color:0xe5e9f0,metalness:.37,roughness:.29})
  for(const x of [-2.145,2.145]){
    const ring=mesh(face,new T.TorusGeometry(.046,.017,10,36),silver,x,.345,.057)
    mesh(face,new T.CircleGeometry(.04,28),new T.MeshBasicMaterial({color:0x041331}),x,ring.position.y,.054)
  }
  // Contact shadows are printed into a soft mask, so no shadow map or additional pass.
  const g=surface(384,256)
  g.shadowColor='#000';g.shadowBlur=15;g.fillStyle='#000'
  g.shadowOffsetX=400
  g.fillRect(-368,32,320,192)
  const mask=texture(g)
  function shade(group,w,h,x,y,z,opacity){
    const mat=new T.MeshBasicMaterial({color:0x041331,map:mask,transparent:true,opacity,depthWrite:false})
    return plane(group,w*1.2,h*4/3,mat,x,y,z)
  }
  shade(wallet,4.8,3.26,.1,-.56,-.15,.58)
  const mark=plane(face,1.99,.419,new T.MeshBasicMaterial({transparent:true,depthWrite:false}),-.953,1.39,.056)
  mark.visible=false
  const shadow=surface(4,128), grad=shadow.createLinearGradient(0,0,0,128)
  grad.addColorStop(0,'rgba(4,19,49,0)')
  grad.addColorStop(.77,'rgba(4,19,49,.10)')
  grad.addColorStop(1,'rgba(4,19,49,.64)')
  shadow.fillStyle=grad;shadow.fillRect(0,0,4,128)
  const lipShadow=plane(wallet,4.5,.39,new T.MeshBasicMaterial({map:texture(shadow),transparent:true,depthWrite:false}),0,.29,.419)
  const leaves=originals.map((img,i)=>{
    const leaf=new T.Group()
    wallet.add(leaf)
    mesh(leaf,new T.BoxGeometry(3.96,2.76,.022),board(0xf7f8f4,.0004))
    const print=plane(leaf,3.81,2.60,new T.MeshBasicMaterial({color:0xffffff}),0,.005,.013)
    const cast=shade(leaf,3.98,2.81,.014,-.027,-.023,.32)
    return {leaf,img,print,i,cast}
  })
  let retired=false
  for(const page of leaves){
    page.pending=true
    page.img.decode().then(()=>retired?null:preparePixels(page.img))
      .then(pixels=>{if(!retired)page.pixels=pixels})
      .catch(()=>{}).finally(()=>page.pending=false)
  }
  const courier=new T.Group()
  world.add(courier)
  const foilGeometry=keep(new T.PlaneGeometry(1,.69))
  const slides=cassettes.map((record,i)=>{
    const plate=new T.Group(), g=surface(640,442,true), map=keep(new T.Texture())
    map.colorSpace=T.SRGBColorSpace
    courier.add(plate)
    const stock=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.03,toneMapped:false})
    const edge=mesh(plate,new T.BoxGeometry(1,.69,.017),new T.MeshStandardMaterial({
      color:0xb4c9ed,metalness:.28,roughness:.38,transparent:true
    }))
    const base=new T.Mesh(foilGeometry,keep(stock))
    base.position.z=.011;plate.add(base)
    const sheen=keep(new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{glint:{value:.5},strength:{value:0}},
      vertexShader:`
        varying vec2 texel;
        void main(){texel=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
      `,
      fragmentShader:`
        varying vec2 texel;
        uniform float glint;
        uniform float strength;
        void main(){
          float field=texel.x+texel.y*.36-glint;
          float sweep=exp(-24.0*abs(field));
          vec3 spectral=.64+.36*cos(13.0*field+vec3(.12,2.5,4.3));
          float radius=length((texel-vec2(glint,.61))*vec2(1.,.69));
          float ring=pow(abs(cos(21.*radius)),11.);
          float foil=(1.-smoothstep(.0,.31,abs(field)))*(.12+.13*ring);
          float ruling=.70+.30*cos((texel.x-texel.y*.68)*970.0);
          float bevel=(1.0-smoothstep(0.0,.02,min(min(texel.x,1.0-texel.x),min(texel.y,1.0-texel.y))));
          gl_FragColor=vec4(spectral,(.32*sweep*ruling+.52*bevel+foil)*strength);
        }
      `
    }))
    const gloss=new T.Mesh(foilGeometry,sheen)
    gloss.position.z=.014;plate.add(gloss)
    plate.visible=false
    return {record,i,g,map,stock,sheen,plate,edge,drawn:false}
  })
  const landing=new T.Vector3(), origin=new T.Vector3()
  function loadCassettes(){
    for(const slide of slides){
      if(slide.drawn)continue
      const img=slide.record.querySelector('img')
      if(img&&!img.complete)continue
      const {g}=slide,{width,height}=g.canvas
      g.save()
      g.translate(0,height);g.scale(1,-1)
      paintCassette(g,slide.record,slide.i)
      g.restore()
      const data=new Uint8Array(g.getImageData(0,0,width,height).data.buffer)
      pixelsForTexture(slide.map,{width,height,data})
      slide.map.needsUpdate=true
      renderer.initTexture?.(slide.map)
      slide.drawn=true
      break
    }
    return slides.every(slide=>slide.drawn)
  }
  function fileCassettes(s){
    const {bridge,pose}=s
    courier.visible=bridge&&cardsLoaded
    if(!courier.visible)return
    const {cx,cy,focal,x,y}=pose
    for(const {i,plate,stock,sheen,edge,drawn} of slides){
      const a=cassetteMotion(s,pose,i)
      plate.visible=drawn&&a.alpha>.025
      if(!plate.visible)continue
      const z=-(4-i)*.20
      const screen=(12-z)/focal
      origin.set((a.x-cx)*screen,(cy-a.y)*screen,z)
      // Once aligned, the stock goes through the opening in wallet coordinates.
      // The existing front board and its lip shadow occlude it in the depth buffer.
      landing.set((i-2)*.075,lerp(1.15+(4-i)*.11,-1.15,a.feed),.392-i*.024)
      wallet.localToWorld(landing)
      const seat=fade(.57,.605,s.p)
      plate.position.copy(origin).lerp(landing,seat)
      plate.scale.setScalar(lerp(a.width*screen,wallet.scale.x*2.67,seat))
      plate.rotation.set(a.pitch-y*.04,a.yaw+x*.065,a.roll)
      stock.opacity=a.alpha
      edge.material.opacity=a.alpha
      sheen.uniforms.glint.value=.44+x*.35+y*.10+a.fan*.34+a.feed*.31+(i-2)*.078
      sheen.uniforms.strength.value=a.alpha*(.83+.17*a.fan)
    }
  }
  function load(){
    if(!mark.visible&&brand.complete&&brand.naturalWidth){
      const g=surface(1024,216)
      g.drawImage(brand,0,0,1024,216)
      g.globalCompositeOperation='source-in'
      g.fillStyle='#fff';g.fillRect(0,0,1024,216)
      mark.material.map=texture(g);mark.material.needsUpdate=true;mark.visible=true
    }
    for(const page of leaves){
      const {img,print}=page
      if(print.material.map||!img.complete||!img.naturalWidth||!img.naturalHeight)continue
      if(page.pending)continue
      let tex
      if(page.pixels){
        tex=keep(new T.Texture())
        pixelsForTexture(tex,page.pixels)
        tex.colorSpace=T.SRGBColorSpace
      }else{
        if(!page.paper){
          page.paper=surface(img.naturalWidth,img.naturalHeight)
          page.paper.drawImage(img,0,0)
          break
        }
        tex=texture(page.paper)
      }
      const ratio=(3.81/2.60)/(img.naturalWidth/img.naturalHeight)
      tex.repeat.set(Math.min(1,ratio),Math.min(1,1/ratio))
      const [x=.5,y=.5]=img.style.objectPosition.split(' ').filter(Boolean).map(v=>parseFloat(v)/100)
      tex.offset.set((1-tex.repeat.x)*x,(1-tex.repeat.y)*(1-y))
      tex.anisotropy=4;tex.needsUpdate=true
      renderer.initTexture?.(tex)
      print.material.map=tex;print.material.needsUpdate=true
      // Decoding and uploading five full-resolution photos at once stalls the
      // transition. Finish at most one upload during a single animation frame.
      break
    }
    return leaves.every(a=>a.print.material.map)
  }
  let loaded=false,cardsLoaded=false,lastDraw=null,compiling=false,prepared=false
  function render(s){
    if(!loaded||(!mark.visible&&brand.naturalWidth))loaded=load()
    if(loaded&&!cardsLoaded)cardsLoaded=loadCassettes()
    if(!loaded||compiling)return false
    if(!prepared&&renderer.compileAsync){
      compiling=true
      renderer.compileAsync(world,camera).catch(()=>{}).finally(()=>{prepared=true;compiling=false})
      return false
    }
    const {w,h,x,y,cx,cy,focal,size,sink,flex,rx,ry,rz,page,seat,intake,expose,unit}=s.pose
    if(!unit||!w||!h)return false
    const next=[w,h,cx,cy,size,x,y,page,seat,intake,expose,mark.visible,s.bridge?s.p:0,cardsLoaded]
    if(lastDraw&&next.every((value,i)=>value===lastDraw[i]))return true
    lastDraw=next
    camera.setViewOffset(w,h,w*.5-cx,h*.5-cy,w,h)
    const scale=size*12/focal
    wallet.scale.setScalar(scale)
    wallet.position.y=-sink*scale
    wallet.rotation.set(rx,ry,rz)
    light.position.set(-3+x*1.1,6-y,6)
    face.rotation.x=.067+.39*(1-intake)+.115*(1-expose)+.079*flex
    lipShadow.material.opacity=intake*(.58-.19*flex)
    for(const {leaf,i,cast} of leaves){
      const a=printPose(s.pose,i)
      leaf.visible=a.visible
      if(!a.visible)continue
      leaf.position.set(a.x,a.y,a.z)
      leaf.rotation.set(-.30*a.clear,.28*a.clear,a.rz)
      cast.material.opacity=.32*(1-a.clear)
    }
    wallet.updateMatrixWorld(true)
    fileCassettes(s)
    renderer.render(world,camera)
    if(cardsLoaded&&canvas.dataset.cassetteReady!=='true')canvas.dataset.cassetteReady='true'
  }
  return {
    render,
    resize(){lastDraw=null},
    dispose(){
      retired=true
      for(const page of leaves)page.pixels=null
      delete canvas.dataset.cassetteReady
      for(const resource of owned)resource.dispose()
      owned.clear()
      world.clear()
    }
  }
}
