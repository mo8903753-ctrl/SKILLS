// Chapter navigation uses a single composited mask at a time. The cut is made
// only once every segment covers the viewport, even on a slow projector.
const palette=['#062699','#0d3acd','#1648ee','#5884fe','#a5c5ff','#d9e4ff','#f7f8f4']
const profiles={
 pricing:'tag',operations:'focus',budget:'rows',expenses:'rows',
 orders:'sources',milestones:'wave',rhythm:'wave',funnel:'cells',conversion:'cells',deposit:'receipt',
 product:'fold',gallery:'prints',creative:'prints',album:'prints',wall:'prints',
 case:'prints','case-list':'prints',creators:'prints',platform:'prints',
 window:'ruler',gantt:'ruler',weeks:'ruler',launch:'ruler',shipment:'ruler',spend:'ruler',
 fitting:'focus',cover:'focus',brief:'folder',legacy:'folder',end:'fold'
}
const slide=(axis,x)=>axis==='x'?'translate3d('+x+'%,0,0)':'translate3d(0,'+x+'%,0)'
function fill(root,plan,item,dir){
 const id=item.id,kind=profiles[id]||profiles[item.section]||([0,1].includes(item.ch)?'focus':item.ch===4?'fold':'paper')
 const dark='#041331',blue='#0d3acd',white='#f7f8f4',orange='#ff8156'
 const pieces=[]
 const add=(color,axis,rank,shape='',size='')=>{
   const node=document.createElement('div')
   node.className='swipe-part '+shape
   node.style.cssText='background-color:'+color+';'+size
   root.append(node)
   pieces.push({node,axis,rank})
   return node
 }
 if(kind==='sources'||kind==='rows'){
    const rows=kind==='rows',series=rows?plan.budget:plan.sources
    const t=series.reduce((a,b)=>a+(rows?b.amount:b.pct),0)
    let edge=0
    for(const [i,b] of series.entries()){
       const share=(rows?b.amount:b.pct)/t*100
       add(rows?(i<2?[blue,'#113fbf'][i]:palette[i]):[blue,'#edf2ff','#7faaff','#274f9a',orange,'#b7d2ff'][i],rows?'y':'x',i/(series.length-1),'',
         (rows?'left:':'top:')+edge+'%;'+(rows?'width:':'height:')+'calc('+share+'% + 1.5px)')
       edge+=share
    }
 }else if(kind==='wave'){
    add('#acc9ff','y',0,'swipe-wave')
    add(blue,'y',.56,'swipe-wave')
    add(dark,'y',1,'swipe-wave')
 }else if(kind==='ruler'){
    const n=innerWidth<690?7:14
    for(let i=0;i<n;i++)add(i===Math.floor(n*.42)?orange:i%2?'#0d3acd':'#0b34bd','y',i/(n-1),'swipe-week','left:'+i*100/n+'%;width:calc('+100/n+'% + 1.3px)')
 }else if(kind==='prints'||kind==='cells'){
    const cols=innerWidth>innerHeight?4:3,rows=innerWidth>innerHeight?3:4
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
       const w=100/cols,h=100/rows,r=(i+j)/(cols+rows-2)
       const stage=add(i+j===2?(kind==='prints'?'#a4c8ff':'#305ffe'):(j+i)%2?'#1039bc':blue,
           'both',r,'swipe-pixel','top:'+h*j+'%;left:'+w*i+'%;width:calc('+w+'% + 1.6px);height:calc('+h+'% + 1.6px)')
       stage.style.transformOrigin=dir>0?'0% 100%':'100% 0'
    }
 }else if(kind==='tag'||kind==='receipt'){
    const tone=kind==='receipt'?dark:blue
    add(tone,'y',0)
    add(white,'y',.49,'swipe-tag')
    add(tone,'y',1,'swipe-paper')
 }else if(kind==='focus'){
    const shade=item.id==='cover'?dark:blue
    add('#b6d2ff','iris',0,'swipe-lens')
    add(shade,'iris',.52,'swipe-lens')
    add(dark,'iris',1,'swipe-lens')
 }else if(kind==='folder'){
    add(dark,'x',0)
    add(white,'x',.52)
    add(blue,'x',1,'swipe-file')
 }else{
    add(blue,'y',0)
    add(kind==='fold'?white:dark,'y',.52)
    add(item.ch===4?orange:item.id==='end'?'#090909':blue,'y',1,'swipe-fold')
 }
 return {pieces,kind}
}

export function passage(root,plan,item,dir,seek,complete){
 const animations=new Set()
 let stopped=false,mid=false,timer=0,raf=0
 root.classList.add('swipe-live')
 const {pieces,kind}=fill(root,plan,item,dir)
 root.dataset.effect=kind
 function cancel(){
   if(stopped)return
   stopped=true;clearTimeout(timer);cancelAnimationFrame(raf)
   for(let a of animations){a.onfinish=null;a.cancel()}
   animations.clear()
   root.replaceChildren();root.classList.remove('swipe-live')
   delete root.dataset.effect
 }
 function play(enter){
    for(const {node,axis,rank} of pieces){
      const up=enter?dir:-dir
      const idle=axis==='both'?'scale(.015)':axis==='iris'?'scale(.001)':slide(axis,104*up)
      const center=axis==='both'||axis==='iris'?'scale(1)':'translate3d(0,0,0)'
      const before=enter?idle:center,after=enter?center:idle
      const delay=enter?rank*88:(1-rank)*68
      const travel=node.animate([{transform:before},{transform:after}],{
        duration:enter?238:296,delay,fill:'both',
        easing:enter?'cubic-bezier(.69,.04,.32,.99)':'cubic-bezier(.6,.02,.17,1)'
      })
      animations.add(travel)
    }
 }
 function close(){if(stopped)return;cancel();complete()}
 function turn(){
    if(stopped||mid)return
    mid=true;clearTimeout(timer)
    // The background underneath is opaque for the full render seek, including
    // a browser being throttled while the presenter has another window open.
    for(const a of animations){a.onfinish=null;a.finish()}
    seek()
    if(stopped)return
    if(document.hidden){close();return}
    raf=requestAnimationFrame(()=>{
       if(stopped)return
       play(false)
       timer=setTimeout(close,380)
    })
 }
 try{
   play(true)
   timer=setTimeout(turn,335)
 }catch{
   cancel()
   if(!mid)seek()
   complete()
 }
 return {cancel}
}

// Enter on an immediately readable value. Only the illustration travels to its
// natural stop. The plan, labels and selected values remain at their final state.
const beats={
  expenses:[.08,1320],orders:[.1,1640],wall:[.54,1370],markets:[.022,740],
  spend:[.02,960],allocation:[.142,1590],matrix:[.367,890],creators:[.012,580],
  network:[.025,560],fitting:[.071,1400],conversion:[.237,1040],
  'case-list':[.03,940],pricing:[.03,890],legacy:[.642,880],logic:[0,1020]
}
export function arrive(item){
 const key=beats[item.id]
 if(key&&item.rec.isPin&&item.spot>key[0])return {start:performance.now(),rec:item.rec,key}
 return null
}
export function entrance(progress,beat,rec,now){
 if(!beat||rec!==beat.rec)return progress
 const [from,duration]=beat.key
 const t=Math.max(0,Math.min(1,(now-beat.start)/duration))
 return t>=1?progress:from+(progress-from)*t*t*(3-2*t)
}


// Continue from the chosen menu row to a full-frame chapter plate.
export function menuCut(root,plan,item,dir,seek,complete,source){
 const el=document.createElement('div'),word=document.createElement('b'),index=document.createElement('i')
 el.className='ed-menu-cut'
 el.style.background=['#08090e','#082058','#103acd','#071732','#a93810','#122e53'][item.ch]
 index.textContent=item.id==='operations'?'03  /  MARKETING GALLERY':'0'+item.ch+'  /  '+('$'+plan.target.toLocaleString('en-US'))
 word.append(index,document.createTextNode(item.name));el.append(word);el.setAttribute('aria-hidden','true')
 document.body.append(el)
 const [x,y]=source,radius=Math.hypot(innerWidth,innerHeight)
 const motion=el.animate([{clipPath:'circle(1px at '+x+'px '+y+'px)'},{clipPath:'circle('+radius+'px at '+x+'px '+y+'px)'}],{duration:360,easing:'cubic-bezier(.42,0,.14,1)',fill:'both'})
 word.animate([{opacity:0,transform:'translateY(80%)'},{opacity:1,transform:'none'}],{duration:350,delay:45,easing:'cubic-bezier(.16,1,.3,1)',fill:'both'})
 let ended=false,turned=false
 function cancel(){ended=true;clearTimeout(guard);el.remove()}
 function turn(){
   if(ended||turned)return
   turned=true;seek()
   if(ended)return
   const exit=el.animate([{transform:'none'},{transform:'translateY(-101%)'}],{duration:480,delay:85,easing:'cubic-bezier(.71,0,.18,1)',fill:'both'})
   word.animate([{transform:'none'},{transform:'translateY(48%) scale(.91)'}],{duration:460,fill:'both'})
   exit.onfinish=()=>{if(!ended){cancel();complete()}}
 }
 const guard=setTimeout(()=>{if(ended)return;turn();cancel();complete()},1210)
 motion.onfinish=turn
 return {cancel}
}
