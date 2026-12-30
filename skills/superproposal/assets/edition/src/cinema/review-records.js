export const creatorSource='历史数据以原片公开记录为准，合作待洽谈。'
export const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
import {data} from '../settings.js'
export function reviewPlan(p){
 const roles=data.reviewMix?.[p.target]||[0,1,2].map((_,k)=>data.creators.filter((c,i)=>i%3===k).length)
 const reviews=roles.reduce((a,b)=>a+b,0)
 const count=[Math.floor(reviews/3),Math.floor(reviews/3)]
 count.push(reviews-count[0]-count[1])
 const batches=(p.crowd?['预热','首发','中后段']:['M1–M2','M3–M4','M5–M6']).map((name,i)=>({name,count:count[i]}))
 const budget=p.budget.find(r=>r.name.includes('KOL'))?.amount||0
 return {roles,reviews,batches,budget,how:p.isJP?'媒体与达人合作共用该项预算。':'先核实选题、内容授权与发布时间，再分批跟进。'}
}
