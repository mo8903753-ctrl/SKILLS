// Technical checks only. Production, visual sign-off and CRM verification are distinct.
import {eachView,scroll} from './runner.mjs';
const reports={};
await eachView(async(page,tag,vh)=>{
  const r=reports[tag]=await page.evaluate(()=>{
    const failures=[];
    const body=document.body;
    const visible=e=>e&&e.getClientRects().length&&e.checkVisibility({opacityProperty:true,visibilityProperty:true});
    const h=body.querySelector('h1');
    if(!visible(h)||!h.innerText.trim()||h.getBoundingClientRect().top>=innerHeight||h.getBoundingClientRect().bottom<=0) failures.push('hero headline');
    if(!body.innerText.trim()||body.innerText.trim().length>5000) failures.push('text length');
    if(document.documentElement.scrollWidth>innerWidth+1) failures.push('horizontal overflow');
    const families=new Set(),backgrounds=[];
    let chars=0,small=0,borders=0;
    const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const n=walker.currentNode,e=n.parentElement,t=n.textContent.trim();
      if(!t||!visible(e)||e.closest('script,style,noscript'))continue;
      const s=getComputedStyle(e),px=parseFloat(s.fontSize);
      families.add(s.fontFamily.split(',')[0]);
      if(px<12) failures.push('below 12px: '+t.slice(0,18));
      if(px<=12)small+=t.length;
      chars+=t.length;
    }
    if(!chars||small/Math.max(chars,1)>.05||chars>5000) failures.push('text budget');
    if(families.size>3) failures.push('font count');
    for(const e of body.querySelectorAll('*')){
      if(!visible(e)||e.closest('form,.wix-form-placeholder')) continue;
      const s=getComputedStyle(e);
      if(s.backdropFilter!=='none'||s.filter.includes('blur('))failures.push('filter');
      if(['Top','Right','Bottom','Left'].some(k=>parseFloat(s['border'+k+'Width'])>0)){
        borders++;
        if(!e.closest('table,footer'))failures.push('border outside table/footer');
      }
      if(e.matches('section,header,footer,main>div')){
        const c=s.backgroundColor.match(/[\d.]+/g)?.map(Number);
        if(c&&(c[3]??1)>=.5&&!backgrounds.some(b=>b.every((v,i)=>Math.abs(v-c[i])<14))) backgrounds.push(c.slice(0,3));
      }
    }
    if(borders>6||backgrounds.length>3)failures.push('border/background budget');
    const sections=[...body.querySelectorAll('section[data-scene],section[data-pin]')];
    const pins=sections.filter(s=>s.hasAttribute('data-pin'));
    if(!sections.length||!pins.length)failures.push('no registered scenes or pins');
    const planned=Number(body.dataset.plannedPins||0);
    if(planned&&planned!==pins.length)failures.push('motion plan mismatch');
    const effects=pins.map(p=>p.dataset.motion).filter(Boolean);
    if(!planned&&body.dataset.demo!=='true'&&new Set([...effects,...pins.map(p=>p.dataset.accent).filter(Boolean)]).size<8) failures.push('eight distinct motion declarations required');
    if(effects.some((m,i)=>i>0&&m===effects[i-1]))failures.push('adjacent repeated motion');
    const slots=[...body.querySelectorAll('.wix-form-placeholder')];
    if(slots.length!==3||new Set(slots.map(s=>s.dataset.formId)).size!==3) failures.push('three distinct slots required');
    const top=e=>Math.round(e.getBoundingClientRect().top+scrollY);
    const media=[...body.querySelectorAll('img,video,canvas')].filter(visible);
    if(!media.some(e=>top(e)<innerHeight&&top(e)+e.offsetHeight>0&&e.offsetWidth*e.offsetHeight>=.25*innerWidth*innerHeight)) failures.push('missing hero media');
    return {planned,failures,chars,small,fonts:[...families],borders,backgrounds,viewport:[innerWidth,innerHeight],demo:body.dataset.demo==='true',mock:!!body.querySelector('[data-mock]'),
      pins:pins.map(e=>({id:e.id,y:top(e),span:e.offsetHeight-innerHeight})),
      slots:slots.map(top),media:media.length,scenes:sections.length};
  });
  if(!r.demo&&(r.pins.length<(r.planned||6)||r.scenes<6))r.failures.push('six pins/scenes required');
  if(r.demo&&process.env.QA_FIXTURE!=='1')r.failures.push('demo cannot be delivered');
  for(const pin of r.pins){
    const samples=[];
    if(!pin.id||pin.span<vh){r.failures.push('invalid pin '+pin.id); continue}
    for(const fraction of [.16,.76]){
      await scroll(page,pin.y+pin.span*fraction);
      samples.push(await page.evaluate(id=>{
        const p=document.getElementById(id);
        const stage=[...p.querySelectorAll('*')].find(e=>getComputedStyle(e).position==='sticky');
        if(!stage)return null;
        const box=stage.getBoundingClientRect();
        return {top:box.top,height:box.height,scroll:scrollY,state:[stage,...stage.querySelectorAll('*')].map(e=>{
          const s=getComputedStyle(e);
          return [s.transform,s.clipPath,s.opacity,s.backgroundSize,s.letterSpacing,e.innerText?.slice(0,50),e.dataset.frame].join('/');
        }).join('|')};
      },pin.id));
    }
    const [a,b]=samples;
    if(!a||!b||Math.abs(a.top-b.top)>3||Math.abs(a.top)>vh*.15||a.height<vh*.75||b.scroll-a.scroll<vh*.3||a.state===b.state)r.failures.push('pin motion '+pin.id);
  }
  for(const [i,y] of r.slots.entries()){
    await scroll(page,Math.max(0,y-vh*.45));
    const err=await page.evaluate(i=>{
      const slot=document.querySelectorAll('.wix-form-placeholder')[i];
      const nodes=document.querySelectorAll('#'+CSS.escape(slot.dataset.formId||'missing'));
      if(nodes.length!==1)return 'missing/duplicate component';
      const f=nodes[0],a=slot.getBoundingClientRect(),b=f.getBoundingClientRect();
      if(i===0&&a.bottom+scrollY>innerHeight+1)return 'below fold';
      if(!(a.width&&a.height)||['left','top','width','height'].some(k=>Math.abs(a[k]-b[k])>2))return 'geometry';
      for(const sel of ['input[type=email]','button,[type=submit],[role=button]']){
        const control=f.querySelector(sel);
        if(!control||control.disabled||!control.checkVisibility({opacityProperty:true,visibilityProperty:true}))return 'control';
        const c=control.getBoundingClientRect();
        if(!control.contains(document.elementFromPoint(c.x+c.width/2,c.y+c.height/2)))return 'obstructed';
      }
    },i);
    if(err)r.failures.push('form '+i+' '+err);
  }
  const media=await page.evaluate(async()=>{
    const errors=[];
    const check=async e=>{
      const timeout=new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),8000));
      try{
        if(e.tagName==='IMG'){e.loading='eager';await Promise.race([e.decode(),timeout]);if(!e.naturalWidth)throw Error('image')}
        else{
          if(!e.currentSrc&&!e.src&&!e.querySelector('source[src]'))throw Error('missing source');
          if(e.poster){const im=new Image();im.src=e.poster;await Promise.race([im.decode(),timeout])}
          else throw Error('missing poster');
          if(e.readyState<2){
            e.preload='auto';
            await Promise.race([new Promise((ok,bad)=>{e.addEventListener('loadeddata',ok,{once:true});e.addEventListener('error',bad,{once:true});e.load()}),timeout]);
          }
          if(e.error||!e.videoWidth||!(e.duration>0))throw Error('video');
        }
      }catch(err){errors.push((e.currentSrc||e.src||e.tagName).split('?')[0]+' '+err)}
    };
    await Promise.all([...document.querySelectorAll('img,video')].map(check));
    return {errors,resources:performance.getEntriesByType('resource').reduce((a,e)=>a+e.transferSize,0),paint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime};
  });
  r.failures.push(...media.errors);
  r.transferBytes=media.resources;r.fcpMs=media.paint;
  r.failures=[...new Set(r.failures)];
  console.log(tag,JSON.stringify(r));
});
const ok=Object.values(reports).every(r=>!r.failures.length);
const fixture=Object.values(reports).some(r=>r.demo);
console.log((fixture?'FIXTURE':'GATE')+': '+(ok?'PASS':'FAIL'));
if(!ok)process.exitCode=1;
// Chrome may leave an idle transport open after Browser.close on macOS.
process.stdout.write('',()=>process.exit(ok?0:1));
