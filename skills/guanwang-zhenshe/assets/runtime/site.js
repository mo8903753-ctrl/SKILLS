'use strict';
const $=s=>document.querySelector(s), list=s=>Array.from(document.querySelectorAll(s));
const unit=t=>Math.max(0,Math.min(1,t)), ramp=(v,a,b)=>unit((v-a)/(b-a)), smooth=t=>t*t*(3-2*t), ease=(v,a,b)=>smooth(ramp(v,a,b));
const body=document.body, is=k=>body.classList.contains(k), B=is('gallery'), home=is('home');
const frame=$('.frame,.stage'),root=frame.parentElement,shots=list('.shot,.chapter'), model=$('canvas')?mountProduct($('canvas')):()=>{};
const narrow=matchMedia('(max-width:900px),(max-aspect-ratio:1/1),(max-height:520px)'), reduce=matchMedia('(prefers-reduced-motion:reduce)');
let lenis,flow,raf=0,pos=0,follow=0,last=0,halt=false,active=-1,dx=0,dy=0;
const H=()=>Math.max(1,frame.clientHeight), travel=()=>root.offsetHeight-H();
const walls=list('.wall picture').filter(x=>!x.closest('.movie')).length+list('.wall .movie').length;
const extra=.84*(walls-1), end2=24.88+extra;
const starts=[0,1.78,5.44,7.29,10.08,12.45,16,21.24+extra,end2,end2+2.57,31.33+extra,34.53+extra];
const targets=[0,4.2,6.47,8.32,11.11,13.48,20.84,23.26+extra,end2+1.03,end2+3.6,32.82+extra,36.08+extra];
const jump=y=>lenis?lenis.scrollTo(y,{immediate:true,force:true}):window.scrollTo({top:y,behavior:'instant'});
function anchor(){
 if(!B||flow||!location.hash)return;
 const idx=shots.findIndex(s=>'#'+s.id===location.hash);
 if(idx>=0)jump(H()*targets[idx]);
 if(location.hash==='#top')jump(0);
}
function show(el,v){el.style.visibility=v?'visible':'hidden';el.inert=!v}
function video(){
 list('video').forEach(v=>{
  const p=v.closest('.shot,.chapter,.panel,.opening')||v;
  const r=p.getBoundingClientRect();
  if(!document.hidden&&!halt&&!reduce.matches&&!p.inert&&r.top<innerHeight&&r.bottom>0&&r.right>0&&r.left<innerWidth){
   if(v.paused)v.play().catch(()=>{});
  }else v.pause();
 });
}
if($('.pause'))$('.pause').onclick=e=>{halt=!halt;e.target.innerText=halt?'▶':'Ⅱ';video()};
document.addEventListener('visibilitychange',video);
const dialog=$('.menu');
$('.nav').onclick=()=>dialog.showModal();
list('dialog').forEach(d=>{d.querySelector('button').onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()}});
list('nav a').forEach(a=>a.onclick=()=>{dialog.close();requestAnimationFrame(anchor)});
const picks=list('.pick'),zoom=$('.zoom'),buy=$('.buy');
function choose(b,save=false){
 const index=picks.indexOf(b);
 if(!B){
  for(const link of list('a[href^="product.html"],a[href^="index.html"]')){
   const u=new URL(link.href);
   u.searchParams.set('option',index);
   link.setAttribute('href',u.pathname.split('/').pop()+u.search+u.hash);
  }
  if(save){
   const u=new URL(location.href);u.searchParams.set('option',index);
   if(location.protocol!=='file:')history.replaceState(history.state,'',u);
  }
 }
 picks.forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
 const img=zoom.querySelector('img');img.src=b.dataset.src;img.alt=b.innerText;
 buy.hidden=!b.dataset.url;
 if(!buy.hidden)buy.href=b.dataset.url;else buy.removeAttribute('href');
}
picks.forEach(b=>b.onclick=()=>choose(b,true));
const restorePick=()=>choose(picks[Number(new URLSearchParams(location.search).get('option'))]||picks[0]);
restorePick();addEventListener('pageshow',restorePick);
zoom.onclick=()=>{const v=$('.viewer');v.querySelector('img').src=zoom.querySelector('img').src;v.showModal()};
if(B)$('.split input').oninput=e=>$('.split').style.setProperty('--cut',e.target.value+'%');
function film(y){
 const u=(travel()/H()-4.38)/4.42, lift=ramp(y,.6,1.6);
 const t=y<4.38?(y-1.6)/2.78:1+(y-4.38)/u;
 const index=y<1.6?0:Math.max(1,Math.min(5,Math.round(t)));
 model(unit(is('step')?(y-.38)/4:t));
 shots.forEach((el,i)=>{
  const d=t-i,c=el.querySelector('.copy');
  const mix=i===0?1:i===1?1:ease(d,-.64,-.19);
  const on=i===0?lift<1:i===1?t<1.84:d>-.65&&d<1;
  show(el,on);el.inert=i!==index;
  el.style.opacity=i===0&&is('step')?1-lift:mix;
  el.style.transform=i===0?(is('step')?'scale('+(1.45-.45*lift)+')':'translateY('+(-100*lift)+'%)'):'';
  c.style.opacity=i===0?1-ease(lift,.047,.16):i===1?ease(t,.78,1.04)*(1-ease(t,1.38,1.63)):ease(d,-.39,-.13)*(1-ease(d,.38,.63));
  c.style.transform=i?'translateY('+(-d*(i===1?20:34))+'svh)':'';
 });
 $('.sequence').style.transform='scaleX('+((index+1)/6)+')';
 return index;
}
function detail(y){
 const p=unit(y/2.8),cl=ease(p,.038,.354),fall=ease(p,.337,.583),open=$('.opening'),dot=$('.dot'),strip=$('.strip');
 const r=dot.getBoundingClientRect(),w=frame.clientWidth,h=H(),rad=Math.min(w,h)/2;
 const z=(rad*(1-.72*cl)*(1-fall)+fall*r.width/2)/rad;
 open.style.clipPath='inset('+cl*(h/2-rad)+'px '+cl*(w/2-rad)+'px round '+rad*cl+'px)';
 open.style.transform='translate('+ease(p,.078,.536)*(r.left+r.width/2-w/2)+'px,'+((r.top+r.height/2-h/2)*fall-.19*h*cl*(1-fall))+'px) scale('+z+')';
 open.querySelector('h1').style.opacity=1-ease(p,.02,.13);
 show(open,p<.645);$('.statement').style.opacity=ease(p,.554,.657)*(1-ease(p,.77,1));
 const v=unit((y-3)/4.5)*3,i=Math.floor(v),k=i+ease(v-i,.14,.89);
 strip.style.transform='translateX('+(100*(1-ease(p,.77,1))-k*100-100*ease(y,7.65,8.65))+'%)';
 const end=$('.finale');show(end,y>7.65);end.style.clipPath='inset(0 0 0 '+(100*(1-ease(y,7.65,8.65)))+'%)';
 const a=ramp(y,8.65,11.5);model(a);
 end.querySelector('.copy').style.opacity=ease(a,.705,.87);
 end.querySelector('.copy').style.transform='translateX('+(1-ease(a,.751,.89))*65+'px)';
 return y<2.8?0:y<8.2?1+Math.round(k):5;
}
function gallery(y){
 let idx=0;
 const clock=y-Math.min(10.2,Math.max(0,y-5.44))-Math.min(6.1,Math.max(0,y-end2));
 const raw=clock-Math.min(extra,Math.max(0,clock-10.64));
 shots.forEach((el,i)=>{
  const t=i?ease(y,starts[i],starts[i]+(i===1?1.51:.95)):1;
  const on=t>0&&(i===11||y<starts[i+1]+(i===0?1.51:.95));
  show(el,on);
  if(t>.5)idx=i;
  if(on&&i){
   const x=(1-t)*125,side=i%2;
   el.style.clipPath=side?'polygon('+x*.8+'% 0,100% 0,100% 100%,'+x+'% 100%)':'polygon(0 0,'+(100-x*.8)+'% 0,'+(100-x)+'% 100%,0 100%)';
   el.querySelector('.copy').style.translate=((side?1:-1)*(1-t)*72)+'vw 0';
  }
 });
 for(let i=0;i<shots.length;i++)shots[i].inert=i!==idx;
 const q=Math.pow(1-ramp(raw,0,1.24),2.3);
 $('.left').style.clipPath='polygon(0 0,'+(35-dx)*q+'% 0,'+(33-dx)*q+'% '+(30+dy)+'%,'+(54-dx)*q+'% 100%,0 100%)';
 $('.right').style.clipPath='polygon('+(100-(40-dx)*q)+'% 0,100% 0,100% 100%,'+(100-(20-dx)*q)+'% 100%)';
 $('#home').style.setProperty('--rise',(-130*ramp(raw,.08,1.05))+'%');
 const ribbon=$('.ribbon');
 ribbon.style.translate=-(ribbon.scrollWidth-ribbon.clientWidth)*ease(raw,2.68,5.53)+'px 0';
 model(ease(y,10.42,12.45));
 const cam=ease(raw,9.14,10.43),wall=$('.wall');
 wall.style.transform='scale('+Math.exp(Math.log(.48)*cam)+')';
 const j=unit((clock-10.64)/extra)*(walls-1),n=Math.floor(j);
 wall.firstElementChild.style.translate='0 '+(-100*(n+ramp(j-n,.075,.925)))+'%';
 $('#art .copy').style.opacity=1-ease(raw,9.14,9.75);
 $('.fan').style.setProperty('--spread',ease(raw,11.65,13.8));
 return idx;
}
function tick(now){
 raf=0;
 if(flow){video();return}
 const aim=Math.max(0,Math.min(travel(),-root.getBoundingClientRect().top));
 const g=1-Math.exp(-Math.min(48,Math.max(1,now-last))/51);last=now;
 if(B||is('step')||Math.abs(pos-aim)>H()*3){pos=follow=aim}
 else{follow+=(aim-follow)*g;pos+=(follow-pos)*g}
 const y=pos/H(),idx=B?gallery(y):home?film(y):detail(y);
 frame.dataset.playhead=y.toFixed(3);frame.dataset.scene=idx;
 if(B)$('header').classList.toggle('solid',[1,2,3,4,7,8,9,10].includes(idx));
 if(idx!==active||$('video')){active=idx;video()}
 if(Math.abs(pos-aim)>.1)queue();
}
function queue(){if(!raf)raf=requestAnimationFrame(tick)}
function layout(){
 flow=reduce.matches||(!home&&narrow.matches);body.classList.toggle('flow',flow);
 lenis?.destroy();lenis=null;
 if(B&&!flow&&window.Lenis)lenis=new Lenis({lerp:.105,wheelMultiplier:1.05,autoRaf:true});
 for(const el of list('.stage [style],.frame [style],main [inert]')){el.removeAttribute('style');el.inert=false}
 if(B&&!flow)root.style.height=(38.3+extra)*100+'svh';
 if(flow){delete frame.dataset.playhead;delete frame.dataset.scene;model(1);root.style.height=''}
 if(B)$('.split').style.setProperty('--cut',$('.split input').value+'%');
 follow=pos=Math.max(0,-root.getBoundingClientRect().top);queue();
}
let pointer=0,stepFrame=0;
function interrupt(){cancelAnimationFrame(stepFrame);stepFrame=0;pointer=0}
for(const event of ['pointerdown','keydown','touchstart','resize','pagehide','hashchange'])addEventListener(event,interrupt,true);
function glide(to,ms){
 const start=performance.now(),from=scrollY;
 cancelAnimationFrame(stepFrame);
 const move=now=>{
  const f=unit((now-start)/ms);
  scrollTo({top:from+(to-from)*smooth(f),behavior:'instant'});
  if(f<1)stepFrame=requestAnimationFrame(move);else stepFrame=0;
 };
 stepFrame=requestAnimationFrame(move);
}
addEventListener('wheel',e=>{
 if(flow||!is('step')||!home||narrow.matches||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.deltaX||!e.cancelable||document.querySelector('dialog[open]'))return;
 if(!e.deltaMode&&Math.abs(e.deltaY)<40){interrupt();return}
 const y=scrollY/H(),s=Math.sign(e.deltaY),end=travel()/H(),u=(end-4.38)/4.42;
 if(y>end+.99||y<=0&&s<0)return;
 const stops=[0,1.18,4.38+.06*u,...[1,2,3,4].map(i=>4.38+i*u),end+1];
 const z=(s>0?stops:stops.reverse()).find(v=>(v-y)*s>.012);
 if(z===undefined)return;
 e.preventDefault();if(performance.now()<pointer)return;
 const ms=z===1.18?800:z===4.38+.06*u?1350:790;pointer=performance.now()+ms;glide(z*H(),ms);
},{passive:false});
addEventListener('pointermove',e=>{if(B&&!flow&&scrollY<innerHeight*1.25){dx=(e.clientX/innerWidth-.5)*11;dy=(e.clientY/innerHeight-.5)*9;queue()}});
addEventListener('scroll',queue,{passive:true});addEventListener('resize',layout);
reduce.onchange=layout;narrow.onchange=layout;addEventListener('hashchange',()=>requestAnimationFrame(anchor));
layout();requestAnimationFrame(anchor);document.fonts.ready.then(queue);
