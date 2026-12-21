import{requireAccess}from'../lib/access.js';
import{read}from'../lib/store.js';
export default async function handler(req,res){res.setHeader('Cache-Control','private, no-store');if(!requireAccess(req,res))return;if(req.method!=='GET')return res.status(405).end();try{const d=await read();if(!d)return res.status(503).json({error:'数据正在准备中'});res.json(d)}catch{res.status(503).json({error:'数据暂时无法读取'})}}
