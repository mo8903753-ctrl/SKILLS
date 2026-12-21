import{requireAccess}from'../lib/access.js';
import{sync}from'../lib/sync.js';import{read}from'../lib/store.js';
import{acquireRefresh,releaseRefresh,AUTO_MS}from'../lib/refresh-policy.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');if(!requireAccess(req,res))return;if(req.method!=='POST')return res.status(405).end();
 const mode=req.body?.mode==='auto'?'auto':'manual';let lockId;
 try{
  const gate=await acquireRefresh(mode);
  if(!gate.allowed){
   if(gate.status===200){res.setHeader('X-Next-Auto-Refresh',String(gate.retryAt));const d=await read();if(!d)throw Error('Data missing');return res.json(d)}
   res.setHeader('Retry-After',String(Math.max(1,Math.ceil((gate.retryAt-Date.now())/1000))));return res.status(gate.status).json({error:gate.reason,retryAt:gate.retryAt});
  }
  lockId=gate.lockId;res.setHeader('X-Next-Auto-Refresh',String(Date.now()+AUTO_MS));const d=await sync();try{await releaseRefresh(lockId)}catch{/* The bounded lease remains as fallback. */}lockId=null;res.json(d);
 }catch{if(lockId)try{await releaseRefresh(lockId)}catch{}lockId=null;res.status(503).json({error:'更新暂未完成，保留最近一次数据。'})}
}
