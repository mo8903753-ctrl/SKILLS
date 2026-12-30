// Duration inside a scene, followed by the duration of its transition.
export const timeline = {
 cover:[4.2,1.2], overview:[5.6,1.12],logic:[3.55,.99],
 product:[12.3,1.58],fitting:[15.84,1.03],
 comparison:[5.1,1.78],pricing:[7.25,.94],
 targets:[2.44,.94],operations:[20,1.15],budget:[5.65,1.3],expenses:[7.93,1.14],orders:[10.66,1.07],milestones:[10.9,1.08],funnel:[12.8,1.1],
 reach:[2.42,.96],gallery:[26.8,1.15],album:[7.25,.87],creative:[5.25,.92],spend:[7.95,1.07],allocation:[5.75,1.14],markets:[10.38,1.08],audiences:[9.4,1.06],benchmark:[8.73,1.19],
 execution:[2.5,1],gantt:[4.65,1.85],weeks:[25.68,.87],weekly:[.17,.87],
 network:[9.2,.88],creators:[8.85,.9],'case-list':[8.62,1.1],platform:[20.4,1.21],
 brief:[18.2,1.08],decision:[3.43,.96],end:[3.26,0]
}
const clamp=x=>Math.max(0,Math.min(1,x))
function camera(p,focus){
 const slope=1/(1-focus),edge=.5*focus*slope
 if(p<focus)return edge*(p/focus)**2
 if(p>1-focus)return 1-edge*((1-p)/focus)**2
 return edge+(p-focus)*slope
}
export function makeTour(records,height){
 let cues=[],duration=0
 const add=(s,from,to,edge=.21)=>{
   if(s<=0)return
   cues.push({start:duration,end:duration+s,s,from,to,edge})
   duration+=s
 }
 for(let i=0;i<records.length;i++){
   let r=records[i],next=records[i+1]
   let [play=2,travel=1.1]=timeline[r.def.id]||[]
   let end=r.top+Math.max(0,r.distance)
   // Hold the full title for the introduction. The shared stage moves only during the cue.
   if(next)end=next.def.id==='overview'?r.top:Math.min(end,next.top)
   const wait=Math.max(0,r.height/height-2.3)
   const span=play+(r.isPin?0:Math.min(wait*1.46,9))
   if(r.def.id==='weekly')add(travel,r.top,next.top,.42)
   else{
     add(span,r.top,end,span>4?.115:.26)
     if(next)add(travel,end,next.top,.36)
   }
 }
 const read=t=>{
   const cue=cues.find(v=>t<v.end)||cues.at(-1)
   const p=clamp((t-cue.start)/cue.s)
   return cue.from+(cue.to-cue.from)*camera(p,cue.edge)
 }
 function locate(y){
   const cue=cues.find(v=>y<=v.to+1)||cues.at(-1)
   if(cue.from===cue.to)return cue.start
   const f=clamp((y-cue.from)/(cue.to-cue.from))
   let lo=0,hi=1
   for(let step=0;step<16;step++){const probe=(lo+hi)*.5;if(camera(probe,cue.edge)<f)lo=probe;else hi=probe}
   return cue.start+cue.s*(lo+hi)*.5
 }
 return {duration,read,locate}
}
