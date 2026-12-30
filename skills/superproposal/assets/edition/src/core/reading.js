// A firm reading position for data-heavy passages. Only a continuous, fast wheel
// gesture is braked. A new stroke, reverse movement, scroll bar or jump is immediate.
const measured=new Set(['overview','comparison','product','network','case-list','markets','operations','budget','expenses','orders','milestones','funnel','deposit','spend','allocation','audiences','benchmark','gantt','weeks','weekly','platform','rhythm','creators','brief','decision','pricing','gallery','wall'])
const slideKeys={
 overview:[.04],
 operations:[.025,.38,.705,.96],allocation:[.78],benchmark:[.044,.27,.50,.72,.935],platform:[.11,.27,.43,.59,.75,.91],brief:[.06,.206,.345,.42,.519,.711,.76,.818,.892,.966],
 product:[.061,.49,.94],'case-list':[.21,.70],creators:[.055,.68],pricing:[.23],orders:[.16,.91],milestones:[.14,.72],funnel:[.045,.423,.89],network:[.06,.82],audiences:[.035,.82],
 gallery:[.22,.322,.426,.53,.634,.738,.842,.946],album:[.045,.925]
}
export function readingPace(){
  let list=[],height=900,lastTime=0,direction=0,total=0,brake=null,first=0,samples=[]
  function clear(){
    brake=null;lastTime=0;total=0;direction=0;samples.length=0
  }
  function plan(records,h,weekCount){
    height=h
    const candidates=[]
    for(const r of records){
      if(!measured.has(r.def.id)&&r.def.id!=='album')continue
      const points=r.def.id==='benchmark'&&typeof innerWidth==='number'&&innerWidth>=1100&&h>=730?[.044]:r.def.id==='weeks'?Array.from({length:weekCount},(_,i)=>i/(weekCount-1)):slideKeys[r.def.id]||[r.def.spot||0]
      for(const marker of points)candidates.push(r.top+(r.isPin?marker*r.distance:0))
      if(!r.isPin&&r.distance>h*.47){
        const count=Math.ceil(r.distance/(h*.83))
        for(let j=1;j<=count;j++)candidates.push(r.top+r.distance*j/count)
      }
    }
    list=candidates.sort((a,b)=>a-b).filter((k,i,arr)=>i===0||k-arr[i-1]>h*.17)
    clear()
  }
  function wheel(data,curve){
    const {event}=data
    if(!curve||event.type!=='wheel'||event.ctrlKey||event.metaKey||Math.abs(data.deltaX)>Math.abs(data.deltaY)||!data.deltaY||event.target?.closest?.('dialog,[data-native],.kc-scroll,.menu-chapters,.ksg-scroll,[data-lenis-prevent]'))return
    const t=event.timeStamp||performance.now(),dir=Math.sign(data.deltaY)
    const power=Math.abs(data.deltaY)
    const current=curve.targetScroll
    const gap=t-lastTime
    // Separate strokes by the input stream, not by total animation time. A
    // single trackpad flick can keep sending a long, diminishing tail.
    if(dir!==direction||gap>155||Math.abs(current-scrollY)>height*1.42){
       clear();direction=dir;first=current
    }
    while(samples.length&&t-samples[0].at>155)total-=samples.shift().power
    samples.push({at:t,power});total+=power
    lastTime=t
    if(brake){
      const after=t-brake.start
      const restarted=after>170&&brake.down&&power>brake.recent*1.57&&power>24
      const sustained=after>640&&power>brake.peak*.72&&power>=brake.recent*.985
      brake.peak=Math.max(brake.peak,power)
      brake.down=brake.down||power<brake.peak*.48
      brake.recent=power
      if(!restarted&&!sustained){
        if(event.cancelable)event.preventDefault()
        return false
      }
      first=current;total=power;brake=null;samples=[{at:t,power}]
    }
    const surge=total>height*.192||power>height*.15
    if(!surge)return
    const top=Math.min(current,scrollY)-.52*height
    const end=Math.max(current,scrollY)+.95*height
    const inside=list.some(s=>s>=top&&s<=end)
    const maxAhead=(inside?.62:1.3)*height
    const room=Math.max(0,maxAhead-dir*(current-scrollY))
    const speed=Math.min(Math.abs(data.deltaY),room)
    let limit=null
    for(const pos of list){
      const d=(pos-current)*dir
      if(d>1&&d<=speed+.25&&(pos-first)*dir>height*.145&&(limit===null||limit>d))limit=d
    }
    if(limit!==null){
      brake={start:t,peak:power,recent:power,down:false}
      data.deltaY=dir*limit
    }else if(speed<.35){
      if(event.cancelable)event.preventDefault()
      return false
    }else data.deltaY=dir*speed
  }
  return {wheel,plan,clear}
}
