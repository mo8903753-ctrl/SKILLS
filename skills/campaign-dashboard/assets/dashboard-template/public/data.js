const validMedia=v=>{try{const u=new URL(v);return u.protocol==='https:'?u.href:null}catch{return null}};
export const objectives={email:{name:'邮箱收集',result:'新增邮箱',unit:'个',color:'#3d7251'},deposit:{name:'订金收集',result:'订金订单',unit:'笔',color:'#94ad73'},follower:{name:'KS 关注',result:'新增 KS 关注',unit:'人',color:'#c9b68a'},purchase:{name:'KS 下单',result:'归因订单',unit:'笔',color:'#3d7251'}};
export const fields=['spend','results','revenue','impressions','clicks','ks_pledged','ks_backers','ks_tracked_revenue','ks_tracked_backers','canceled_amount','canceled_backers','ks_views'];
export function validateData(data){
 if(!data||data.currency!=='USD')throw Error('currency 必须为 USD；请先按已确认汇率转换金额。');
 if(!Array.isArray(data.rows)||data.rows.length>20000)throw Error('rows 必须是数组，最多 20,000 条。');
 if(typeof data.timezone!=='string'||!data.timezone)throw Error('请提供报表 timezone。');
 try{new Intl.DateTimeFormat('zh-CN',{timeZone:data.timezone})}catch{throw Error('报表时区无效。')}
 const keys=new Set();
 const rows=data.rows.map((r,i)=>{
  if(!r||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)throw Error(`第 ${i+1} 行日期无效。`);
  if(!['pre','live'].includes(r.stage)||!objectives[r.objective]||(r.stage==='live')!==(r.objective==='purchase'))throw Error(`第 ${i+1} 行阶段与目标不匹配。`);
  const key=[r.date,r.stage,r.objective].join('|');if(keys.has(key))throw Error(`第 ${i+1} 行与前面的日期、阶段、目标重复。`);keys.add(key);
  const row={date:r.date,stage:r.stage,objective:r.objective};
  for(const f of fields){if(r[f]===undefined||r[f]===null){row[f]=null;continue}if(typeof r[f]!=='number'||!Number.isFinite(r[f])||r[f]<0)throw Error(`第 ${i+1} 行 ${f} 必须为非负数或 null。`);if(['results','impressions','clicks','ks_backers','ks_tracked_backers','canceled_backers','ks_views'].includes(f)&&!Number.isInteger(r[f]))throw Error(`第 ${i+1} 行 ${f} 必须是整数。`);row[f]=r[f]}
  return row;
 });
 if(data.ads!==undefined&&!Array.isArray(data.ads))throw Error('ads 必须是数组。');
 const ads=(data.ads||[]).map((a,i)=>{
  if(!a||typeof a.name!=='string'||!objectives[a.objective]||!['pre','live'].includes(a.stage)||(a.stage==='live')!==(a.objective==='purchase'))throw Error(`广告 ${i+1} 的名称或目标无效。`);
  const check=validateData({currency:'USD',timezone:data.timezone,rows:[{...a,date:a.date}]});
  let url=null;if(a.url){try{const u=new URL(a.url);if(u.protocol!=='https:')throw Error();url=u.href}catch{throw Error(`广告 ${i+1} 的链接须为 HTTPS。`)}}
  const imageUrl=validMedia(a.imageUrl),thumbnailUrl=validMedia(a.thumbnailUrl);return {...check.rows[0],id:String(a.id||i),name:a.name.slice(0,160),adsetId:a.adsetId,adsetName:a.adsetName,url,imageUrl,thumbnailUrl};
 });
 return {currency:'USD',timezone:data.timezone,projectName:String(data.projectName||'我的众筹项目').slice(0,60),wix:data.wix||null,meta:data.meta||null,syncStatus:data.syncStatus||null,audiences:data.audiences||[],budgets:data.budgets||[],updatedAt:typeof data.updatedAt==='string'&&Number.isFinite(Date.parse(data.updatedAt))?data.updatedAt:null,rows,ads};
}
export const sum=(rows,key)=>!rows.length||rows.some(r=>r[key]===null||r[key]===undefined)?null:rows.reduce((s,r)=>s+r[key],0);
export const ratio=(a,b)=>a===null||b===null||b<=0?null:a/b;
export const total=rows=>Object.fromEntries(fields.map(f=>[f,sum(rows,f)]));
