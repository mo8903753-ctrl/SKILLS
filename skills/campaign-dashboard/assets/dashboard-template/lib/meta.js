import{budget}from'./metrics.js';
import config from '../project.json' with {type:'json'};
const ACCOUNTS=config.accounts;
const MAPPING=config.campaigns;
async function graph(path,params){let out=[],after;for(let i=0;i<50;i++){const u=new URL('https://graph.facebook.com/v23.0/'+path);Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));u.searchParams.set('limit','500');if(after)u.searchParams.set('after',after);const r=await fetch(u,{headers:{Authorization:`Bearer ${process.env.META_ACCESS_TOKEN}`},signal:AbortSignal.timeout(25000)}),b=await r.json();if(!r.ok||b.error)throw Error('Meta read failed '+(b.error?.code||r.status));if(!Array.isArray(b.data))return b;out.push(...b.data);if(!b.paging?.next)return out;after=b.paging.cursors?.after;if(!after)throw Error('Incomplete pagination')}throw Error('Pagination limit')}
const count=(arr,event)=>Number(arr?.find(a=>a.action_type===event)?.value||0);
export async function collectMeta(old){if(!config.since||!ACCOUNTS.length||!Object.keys(MAPPING).length)throw Error('Campaign account mapping pending');if(!process.env.META_ACCESS_TOKEN)throw Error('Missing configuration');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),checkedAt=new Date().toISOString(),ads=[],audiences=[],budgets=[];
 for(const id of ACCOUNTS){const account=await graph(id,{fields:'id,name,currency,timezone_name,is_prepay_account,balance,amount_spent,spend_cap'});if(account.currency!=='USD'||account.timezone_name!=='Asia/Shanghai')throw Error('Account configuration changed');
 const campaigns=await graph(id+'/campaigns',{fields:'id,name'}),ids=campaigns.filter(c=>MAPPING[c.id]).map(c=>c.id);
 // Forecast uses all account spending, including campaigns outside the dashboard.
 const recent=await graph(id+'/insights',{level:'account',time_range:JSON.stringify({since:new Date(Date.parse(today)-3*86400000).toISOString().slice(0,10),until:today}),time_increment:'1',fields:'date_start,spend'});
 if(ids.length||recent.some(r=>Number(r.spend)>0))budgets.push(budget(account,recent,today,checkedAt));if(!ids.length)continue;
 const common={time_range:JSON.stringify({since:config.since,until:today}),time_increment:'1',filtering:JSON.stringify([{field:'campaign.id',operator:'IN',value:ids}]),use_unified_attribution_setting:'true',action_report_time:'impression'};
 const [insights,creativeRows,adsets,demographics]=await Promise.all([
 graph(id+'/insights',{...common,level:'ad',fields:'date_start,campaign_id,adset_id,adset_name,ad_id,ad_name,spend,impressions,inline_link_clicks,actions'}),
 graph(id+'/ads',{fields:'id,creative{image_url,thumbnail_url,instagram_permalink_url,effective_object_story_id,object_story_spec}'}),
 graph(id+'/adsets',{fields:'id,name,targeting'}),
 graph(id+'/insights',{...common,level:'campaign',breakdowns:'age,gender',fields:'date_start,campaign_id,spend,impressions,inline_link_clicks,actions'})]);
 const creatives=new Map(creativeRows.map(a=>[a.id,a.creative||{}])),targets=new Map(adsets.map(a=>[a.id,a]));
 for(const a of insights){const m=MAPPING[a.campaign_id],c=creatives.get(a.ad_id)||{},story=c.effective_object_story_id?.match(/^(\d+)_(\d+)$/);if(!m)continue;const row={date:a.date_start,stage:m.stage,objective:m.objective,id:a.ad_id,name:a.ad_name,adsetId:a.adset_id,adsetName:a.adset_name||targets.get(a.adset_id)?.name||'未命名受众',spend:Number(a.spend),results:count(a.actions,m.event),revenue:null,impressions:Number(a.impressions),clicks:Number(a.inline_link_clicks||0),url:c.instagram_permalink_url||(story?`https://www.facebook.com/${story[1]}/posts/${story[2]}`:null),imageUrl:c.image_url||c.object_story_spec?.video_data?.image_url||null,thumbnailUrl:c.thumbnail_url||null};ads.push(row);audiences.push({...row,dimension:'adset',name:row.adsetName,id:row.adsetId,url:null,imageUrl:null,thumbnailUrl:null})}
 for(const a of demographics){const m=MAPPING[a.campaign_id];if(m)audiences.push({date:a.date_start,stage:m.stage,objective:m.objective,dimension:'demographic',id:a.age+'|'+a.gender,name:`${a.age} 岁 · ${{male:'男性',female:'女性',unknown:'性别未知'}[a.gender]||a.gender}`,spend:Number(a.spend),results:count(a.actions,m.event),impressions:Number(a.impressions),clicks:Number(a.inline_link_clicks||0)})}
 }
 const groups=new Map();for(const a of ads){const k=a.date+'|'+a.stage+'|'+a.objective;if(!groups.has(k))groups.set(k,{date:a.date,stage:a.stage,objective:a.objective,spend:0,results:0,revenue:null,impressions:0,clicks:0});const g=groups.get(k);for(const f of ['spend','results','impressions','clicks'])g[f]+=a[f]}
 const data={projectName:config.name,currency:'USD',timezone:'Asia/Shanghai',updatedAt:checkedAt,rows:[...groups.values()].sort((a,b)=>a.date.localeCompare(b.date)),ads,audiences,budgets,wix:old?.wix||null};return data;
}
