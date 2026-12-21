import{get,put}from'@vercel/blob';
import{randomUUID}from'node:crypto';
import{KEY}from'./store.js';
const LIMIT_KEY=KEY.replace('dashboard.json','refresh-policy.json');
export const AUTO_MS=2*60*60*1000,MANUAL_MS=2*60*1000,HOUR_MS=60*60*1000;
export function decideRefresh(state,mode,now){
 const manual=(state.manual||[]).filter(t=>t>now-HOUR_MS);
 if(state.lockUntil>now)return{allowed:false,status:409,retryAt:state.lockUntil,reason:'正在更新数据，请稍后查看。'};
 if(mode==='auto'){
  const next=(state.lastStartedAt||0)+AUTO_MS;
  if(next>now)return{allowed:false,status:200,retryAt:next,reason:'尚未到自动更新时间'};
 }else{
  const next=Math.max((state.lastStartedAt||0)+MANUAL_MS,manual.length>=10?manual[manual.length-10]+HOUR_MS:0);
  if(next>now)return{allowed:false,status:429,retryAt:next,reason:manual.length>=10?'最近一小时已刷新十次，请稍后重试。':'两次刷新至少间隔两分钟。'};
 }
 return{allowed:true,state:{...state,manual:mode==='manual'?[...manual,now]:manual,lastStartedAt:now,lockUntil:now+310000,lockId:randomUUID()}};
}
async function loadState(){const r=await get(LIMIT_KEY,{access:'private',useCache:false});return r?.stream?{state:JSON.parse(await new Response(r.stream).text()),etag:r.blob.etag}:{state:{},etag:null}}
async function writeState(state,etag){return put(LIMIT_KEY,JSON.stringify(state),{access:'private',addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{}),contentType:'application/json',cacheControlMaxAge:0})}
export async function acquireRefresh(mode){
 for(let attempt=0;attempt<5;attempt++){
  const {state,etag}=await loadState();const decision=decideRefresh(state,mode,Date.now());if(!decision.allowed)return decision;
  try{await writeState(decision.state,etag);return{allowed:true,lockId:decision.state.lockId}}catch(e){if(attempt===4)throw e}
 }
}
export async function releaseRefresh(lockId){
 for(let attempt=0;attempt<5;attempt++){
  const {state,etag}=await loadState();if(state.lockId!==lockId)return;
  try{await writeState({...state,lockId:null,lockUntil:0},etag);return}catch(e){if(attempt===4)throw e}
 }
}
