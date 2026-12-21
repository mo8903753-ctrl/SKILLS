import{authorized}from'../lib/access.js';
export default function handler(req,res){res.setHeader('Cache-Control','private, no-store');if(req.method!=='GET')return res.status(405).end();res.status(authorized(req)?200:401).json({authenticated:authorized(req)})}
