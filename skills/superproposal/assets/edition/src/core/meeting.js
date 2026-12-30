// The discussion starts with the contribution plan, then follows the operating decisions.
export const principal=[
 'cover','overview','operations','budget','orders','milestones',
 'fitting','audience','pricing','funnel','conversion','deposit',
 'formats','capture','reserve','notify','review','sales','remind',
 'wall','gantt','matrix','case-list','platform','brief','legacy','decision','end'
]
export function sequence(items,meeting){
 return meeting?principal.map(id=>items.findIndex(n=>n.id===id)).filter(i=>i>=0):items.map((q,i)=>i)
}
export function cueAt(order,original,direction){
 const i=order.indexOf(original)
 if(i>=0)return order[i+direction]??-1
 // Scrolling into a supporting section still shows its own cue. A step joins
 // the next (or preceding) key topic in physical page order.
 const visible=order.filter(k=>(k-original)*direction>0)
 return visible.sort((a,b)=>direction*(a-b))[0]??-1
}
export function labelTime(seconds){
  return Math.floor(seconds/60)+' 分 '+String(seconds%60).padStart(2,'0')+' 秒'
}
