import fs from 'node:fs/promises';
import path from 'node:path';
import {eachView,scroll} from './runner.mjs';
const dir=path.resolve(process.argv[3]||'work/shots');
await fs.mkdir(dir,{recursive:true});
const shots=[];
await eachView(async(page,tag,h)=>{
  const plan=await page.evaluate(()=>{
    const points=[['opening',0]],vh=innerHeight;
    document.querySelectorAll('section,footer,header,[data-pin]').forEach((s,i)=>{
      const top=s.getBoundingClientRect().top+scrollY,span=Math.max(0,s.offsetHeight-vh);
      if(!s.offsetHeight||s.querySelector('section'))return;
      for(const p of span>vh*.4?[0,.25,.5,.75,1]:[0])points.push([i+'-'+(s.id||s.tagName)+'-'+p,top+span*p]);
    });
    points.push(['end',document.documentElement.scrollHeight-vh]);
    return points;
  });
  for(const [name,y] of plan){
    await scroll(page,y,Number(process.env.QA_SETTLE_MS||1200));
    const actual=await page.evaluate(()=>scrollY);
    const file=tag+'-'+name.replace(/[^a-z0-9_.-]/gi,'_')+'.jpg';
    const {data}=await page.cdp('Page.captureScreenshot',{format:'jpeg',quality:86,fromSurface:true});
    await fs.writeFile(path.join(dir,file),Buffer.from(data,'base64'));
    shots.push({file,y,actual});
  }
  console.log(tag,plan.length);
});
await fs.writeFile(path.join(dir,'shots.json'),JSON.stringify(shots,null,2));
await fs.writeFile(path.join(dir,'index.html'),'<meta charset=utf-8><style>body{background:#222;color:white;font:14px sans-serif}figure{display:inline-block;margin:8px}img{max-width:425px;height:235px;object-fit:contain}</style>'+shots.map(({file})=>`<figure><a href="${file}"><img src="${file}"></a><figcaption>${file}</figcaption></figure>`).join(''));
process.stdout.write('',()=>process.exit(0));
