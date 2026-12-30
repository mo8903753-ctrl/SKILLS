import {data,options,goals} from '../settings.js'
export const num=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2})
export const money=(n,k)=> (n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:k??(Number.isInteger(n)?0:2),maximumFractionDigits:2})
export const round=n=>Math.round(n*100)/100
export function makePlan(target=goals[0],days=options[0]){
 const v=data.variants.find(x=>x.value===days)
 const p=v?.scenarios.find(s=>s.target===target)
 if(!p)throw Error('目标与方案不匹配')
 return {...p,days,market:data.market,period:v.period,isJP:data.isJP,crowd:data.crowd,attribution:data.attribution,blended:p.target,marketingPct:round(p.rate*100)}
}
export const plans=goals.map(goal=>makePlan(goal))
