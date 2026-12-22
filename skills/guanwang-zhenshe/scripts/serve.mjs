import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root=fs.realpathSync(process.argv[2]||'.');
const types={glb:'model/gltf-binary',html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',mp4:'video/mp4',webm:'video/webm',webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',svg:'image/svg+xml',woff2:'font/woff2',avif:'image/avif'};
http.createServer((req,res)=>{
  try {
    const url=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=fs.realpathSync(path.join(root,url,url.endsWith('/')?'index.html':''));
    if(path.relative(root,file).startsWith('..')||!fs.statSync(file).isFile()) throw Error();
    const {size}=fs.statSync(file);
    let start=0,end=size-1;
    const range=req.headers.range;
    if(range){
      const m=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(m){
        start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
        if(m[1]&&m[2]) end=Math.min(end,Number(m[2]));
      }
      if(!m||start>end) return res.writeHead(416,{'Content-Range':'bytes */'+size}).end();
      res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
    }
    res.writeHead(range?206:200,{'Content-Type':types[path.extname(file).slice(1)]||'application/octet-stream','Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'no-store'});
    if(!size||req.method==='HEAD') return res.end();
    const stream=fs.createReadStream(file,{start,end});
    res.on('close',()=>stream.destroy());
    stream.on('error',()=>res.destroy()).pipe(res);
  } catch {res.writeHead(404).end();}
}).listen(Number(process.argv[3]||8796),'127.0.0.1',()=>console.log('Serving',root));
