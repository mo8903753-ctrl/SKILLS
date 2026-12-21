export const ratio=(a,b)=>a==null||b==null||b<=0?null:a/b;
export function metrics(rows){const total=key=>!rows.length||rows.some(r=>r[key]==null)?null:rows.reduce((n,r)=>n+r[key],0);const spend=total('spend'),results=total('results'),clicks=total('clicks'),impressions=total('impressions');return{spend,results,clicks,impressions,ctr:ratio(clicks,impressions),cpc:ratio(spend,clicks),cpm:impressions>0&&spend!=null?spend*1000/impressions:null,cvr:ratio(results,clicks),cpl:ratio(spend,results)}}
export function budget(account,daily,today,checkedAt=new Date().toISOString()){
 const cap=Number(account.spend_cap)/100,spent=Number(account.amount_spent)/100,remaining=cap>0?Math.round(Math.max(0,cap-spent)*100)/100:null;
 const days=Array.from({length:3},(_,i)=>new Date(Date.parse(today+'T00:00:00Z')-(i+1)*86400000).toISOString().slice(0,10));
 const complete=days.map(date=>daily.find(d=>d.date_start===date));const average=complete.every(Boolean)?complete.reduce((n,r)=>n+Number(r.spend),0)/3:null;
 const depletion=remaining!=null&&average>0?new Date(Date.parse(checkedAt)+remaining/average*86400000).toISOString():null;
 return{accountName:account.name,remaining,spendingLimit:cap>0?cap:null,spent,averageDailySpend:average,estimatedDepletionAt:depletion,recommendedTopUpAt:depletion?new Date(Math.max(Date.parse(checkedAt),Date.parse(depletion)-86400000)).toISOString():null,billingType:account.is_prepay_account?'prepay':'monthly',checkedAt};
}
