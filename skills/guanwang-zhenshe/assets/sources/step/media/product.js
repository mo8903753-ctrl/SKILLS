"use strict";
const $ = (s, p = document) => p.querySelector(s),
  all = (s, p = document) => [...p.querySelectorAll(s)];
const m = matchMedia("(max-width:820px)"),
  rm = matchMedia("(prefers-reduced-motion:reduce)");
const cap = (n) => Math.min(1, Math.max(n, 0)),
  smooth = (n) => cap(n) ** 2 * (3 - 2 * cap(n));
const part = (n, a, b) => smooth((n - a) / (b - a));
const progress = (e) => {
  const r = e.getBoundingClientRect();
  return cap(-r.top / Math.max(1, r.height - e.firstElementChild.offsetHeight));
};
let frame=0, playRequest=0;
const belt=$(".belt"), track=$(".track"), playing=all(".loop");
function wake() {
  playRequest = 0;
  for (const v of playing) {
    const r = v.getBoundingClientRect();
    const play =
      !document.hidden &&
      !rm.matches &&
      r.top < innerHeight &&
      r.bottom > 0 &&
      r.left < document.documentElement.clientWidth &&
      r.right > 0;
    if (play) {
      if (!v.getAttribute("src")) v.src = v.dataset.src;
      if (v.paused) v.play().catch(() => {});
    } else if (!v.paused) v.pause();
  }
}
function requestWake() {
  if (!playRequest) playRequest = requestAnimationFrame(wake);
}
document.addEventListener("visibilitychange", requestWake);
// The wardrobe moves on one continuous circular track. Re-targeting a move
// keeps both the position and velocity, including on rapid direction changes.
function initWardrobe() {
  const box = $(".wardrobe"), options = $(".switch");
  const items = all("img", box), buttons = all("button", options);
  const count = items.length;
  let selected = 0, angle = 0, target = 0, speed = 0;
  let next = 0, tick = 0, previous = 0, visible = false, holdUntil = 0;
  const distance = v => v - count * Math.round(v / count);

  function paint() {
    let x = 0, load = 0, width = 0;
    for (let i = 0; i < count; i++) {
      const d = distance(i - angle), gap = Math.abs(d);
      const photo = items[i];
      if (gap >= .98) {
        photo.style.visibility = "hidden";
        photo.style.opacity = 0;
        continue;
      }
      const depth = smooth(gap);
      const opacity = 1 - part(gap,.29,.85);
      const drift = Math.sin(d * Math.PI * .61);
      const offset = drift * (i === 1 ? 25 : 31);
      const scale = 1 - .43 * part(gap, 0, .74);
      const rise = depth * (i === 0 ? -10 : 6);
      const tilt = drift * (i === 0 ? 8 : -7);
      photo.style.visibility = "visible";
      photo.style.opacity = opacity.toFixed(4);
      photo.style.transform =
        'translate3d('+offset+'%,'+rise+'%,0) rotate('+tilt+'deg) scale('+scale+')';
      x += opacity * drift;
      width += [0.73,1.24,.83][i] * opacity;
      load += opacity;
    }
    box.style.setProperty('--spread', Math.max(.63,width / Math.max(1,load)));
    box.style.setProperty('--weight', String(.16+.62*Math.cos(angle*Math.PI)**2));
    box.style.setProperty('--foot', x*62+'%');
    box.style.setProperty('--glow', x*22+'%');
  }
  function settle(){
    angle = selected;
    target = selected;
    speed = 0;
    cancelAnimationFrame(tick);
    tick = 0;
    box.classList.remove("moving");
    paint();
  }
  function move(t){
    const delta = Math.max(0,Math.min(.064,(t-previous)/1000));
    previous = t;
    const rate = 6.35, e = Math.exp(-rate * delta);
    const x = angle - target, q = speed + rate*x;
    angle = target + (x + q*delta)*e;
    speed = (speed-rate*q*delta)*e;
    if (Math.abs(angle-target)<.0008 && Math.abs(speed)<.012) return settle();
    paint();
    tick = requestAnimationFrame(move);
  }
  function marker() {
    const btn = buttons[selected];
    options.style.setProperty("--selector-x",btn.offsetLeft+"px");
    options.style.setProperty("--selector-width",btn.offsetWidth+"px");
  }
  function queue(){
    clearTimeout(next);
    if (rm.matches || document.hidden || !visible) return;
    next = setTimeout(()=>choose((selected+1)%count),Math.max(4750,holdUntil-performance.now()));
  }
  function choose(i,manual=false) {
    if (manual) holdUntil=performance.now()+9400;
    selected = i;
    $(".mode-note").textContent = ["Mode A", "Mode B", "Mode C"][i];
    buttons.forEach((button,j)=>{
      button.setAttribute("aria-pressed", i===j);
      items[j].setAttribute("aria-hidden",i!==j);
      items[j].classList.toggle("chosen",i===j);
    });
    marker();
    target = angle + distance(i-angle);
    if (rm.matches || !visible) settle();
    else if (!tick && Math.abs(angle-target)>.0001) {
      previous = performance.now();
      box.classList.add("moving");
      tick = requestAnimationFrame(move);
    }
    queue();
  }
  buttons.forEach((button,i)=>{
    button.onclick=()=>choose(i,true);
    button.onkeydown = ev=>{
      const to = {ArrowRight:(i+1)%count,ArrowLeft:(i+count-1)%count,Home:0,End:count-1}[ev.key];
      if(to===undefined) return;
      ev.preventDefault();
      buttons[to].focus({preventScroll:true});
      choose(to,true);
    };
  });
  let down;
  box.onpointerdown = e=>{
    if(!e.isPrimary || e.button!==0)return;
    down=[e.clientX,e.clientY];
    box.setPointerCapture(e.pointerId);
    clearTimeout(next);
  };
  box.onpointerup = e=>{
    if (!down) return;
    const dx=e.clientX-down[0],dy=e.clientY-down[1];
    down=null;
    if (Math.abs(dx)>36 && Math.abs(dx)>1.3*Math.abs(dy))
      choose((selected+(dx<0?1:-1)+count)%count,true);
    else queue();
  };
  box.onpointercancel=()=>{down=null;queue()};
  new ResizeObserver(marker).observe(options);
  document.fonts.ready.then(()=>{marker();options.classList.add("live")});
  new IntersectionObserver(([e])=>{
    visible=e.isIntersecting && e.intersectionRatio>=.35;
    if(!visible)settle();
    queue();
  },{threshold:[0,.35]}).observe(box);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)settle();
    queue();
  });
  choose(0);
}
initWardrobe();

// Desktop keeps the last panel and the printer in the same sticky viewport.
// The four existing gallery stops retain their previous physical distances.
const lead = .351, pitch = 1.26, entrance = 4.22, stageStart = 5.28;
const voice = $("#voice"), camera = $(".grip", voice), copy = $(".nightcopy",voice);
const title = $("#voice-heading"), facts = $(".features", copy);
const lines = [title, $("p",copy), ...all(":scope > div", facts), $("a",copy)];
const short = matchMedia("(max-height:520px)");
let grip, viewportHeight, travel, spacing, lastPosition = null;
let current = 0, smoothY = 0, desired = 0, tick = 0, prior = 0;

function prepare(){
  if (rm.matches || grip) return;
  grip = window.createProductGrip(camera);
}
new IntersectionObserver(([e],observer)=>{
  if (e.isIntersecting) {prepare();observer.disconnect()}
},{rootMargin:"135% 0px"}).observe(belt);

// One camera moves the original hero into the actual typographic bounds of the o.
const prologue=$(".prologue"), pin=$(".opening-pin"), hero=$(".forest"),
  story=$("#story"), glyph=$(".voice-o"), baseline=$("i",glyph), macro=$(".silver-macro");
const metrics=document.createElement("canvas").getContext("2d");
const mix=(a,b,t)=>a+(b-a)*t;
let viewportWidth, openingRun, stageGeometry, previousOpen=null;

// Read the inner and outer profile of the actual italic o once per font.
// Interpolating one contour avoids a double outline at the end of the drop.
const bridge=document.createElementNS('http://www.w3.org/2000/svg','svg');
const ring=document.createElementNS(bridge.namespaceURI,'path');
bridge.setAttribute('aria-hidden','true');
bridge.classList.add('letter-bridge');
ring.setAttribute('fill-rule','evenodd');
bridge.append(ring);
pin.append(bridge);
let profile, cachedFont="";
function sampleO(style){
  const font=style.fontStyle+' '+style.fontWeight+' 540px '+style.fontFamily;
  if(font===cachedFont) return;
  cachedFont=font;
  const ctx=metrics;
  ctx.canvas.width=ctx.canvas.height=640;
  ctx.font=font;
  const o=ctx.measureText('。');
  const r=(o.actualBoundingBoxAscent+o.actualBoundingBoxDescent)/2;
  ctx.fillText('。',320-(o.actualBoundingBoxRight-o.actualBoundingBoxLeft)/2,
    320+(o.actualBoundingBoxAscent-o.actualBoundingBoxDescent)/2);
  const pixels=ctx.getImageData(0,0,640,640).data;
  profile=Array.from({length:144},(_,i)=>{
    const a=i*Math.PI/72, x=Math.cos(a),y=Math.sin(a);
    let first=0,last=0;
    for(let n=1;n<=Math.min(319,Math.ceil(r*1.65));n++){
      if(pixels[(Math.round(320+n*y)*640+Math.round(320+n*x))*4+3]>=128){
        if(!first) first=n;
        last=n;
      }
    }
    return [x,y,first/r||.64,last/r||1];
  });
}
function letterform(p,size){
  const v=part(p,.557,.645), open=part(p,.531,.633);
  let outer='',inner='';
  for(const [x,y,inside,outside] of profile){
    const a=mix(size,stageGeometry.radius*outside,v);
    const b=stageGeometry.radius*open*mix(.62,inside,v);
    outer+=(outer?'L':'M')+(x*a).toFixed(2)+' '+(y*a).toFixed(2);
    if(b>0)inner+=(inner?'L':'M')+(x*b).toFixed(2)+' '+(y*b).toFixed(2);
  }
  ring.setAttribute('d',outer+'Z'+(inner?inner+'Z':''));
}

function measure(){
  const stack=m.matches && !rm.matches;
  if (stack && macro.parentElement!==pin) pin.append(macro);
  if (!stack && macro.parentElement!==track) track.prepend(macro);
  macro.style.transform="";
  macro.style.visibility="";
  hero.style.removeProperty("transform");
  hero.style.removeProperty("clip-path");
  hero.style.removeProperty("--ink-mix");
  hero.style.removeProperty("--copy");
  hero.style.visibility=pin.style.visibility=story.style.visibility="";
  story.style.opacity=glyph.style.visibility="";
  hero.inert=false;
  hero.removeAttribute("aria-hidden");
  viewportHeight = stack?pin.offsetHeight:belt.firstElementChild.offsetHeight;
  viewportWidth = pin.clientWidth;
  travel = Math.max(1, belt.offsetHeight - viewportHeight);
  spacing = $(".chapter").getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap);
  openingRun=rm.matches?0:stack?(prologue.offsetHeight/viewportHeight-1):travel/viewportHeight-9.6;
  previousOpen=lastPosition=null;
  bridge.style.visibility="hidden";
  if(rm.matches)return;
  const box=hero.getBoundingClientRect(), photo=$('img',hero).getBoundingClientRect();
  const focus = getComputedStyle($('.atelier-hero',hero));
  const sx=box.width*Number(focus.getPropertyValue('--focus-x'));
  const sy=box.height*Number(focus.getPropertyValue('--focus-y'));
  const mark=baseline.getBoundingClientRect(), style=getComputedStyle(glyph);
  metrics.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
  const o=metrics.measureText('。');
  const tx=mark.x-box.x+(o.actualBoundingBoxRight-o.actualBoundingBoxLeft)/2;
  const ty=mark.y-box.y+(o.actualBoundingBoxDescent-o.actualBoundingBoxAscent)/2;
  const radius=(o.actualBoundingBoxAscent+o.actualBoundingBoxDescent)/2;
  const crop=Math.min(Math.min(photo.width*.28,photo.height*.30),sx-1,box.width-sx-1,sy-1,box.height-sy-1);
  sampleO(style);
  stageGeometry={boxLeft:hero.offsetLeft,boxTop:hero.offsetTop,sx,sy,tx,ty,radius,crop,w:box.width,h:box.height,
    peak:Math.min(box.height*.188,box.width*.28,crop),
    corner:parseFloat(getComputedStyle(hero).borderRadius)};
  hero.style.transformOrigin=sx+'px '+sy+'px';
}
function renderOpening(value){
  const p=cap(value);
  const cover=part(p,.77,1);
  if(previousOpen===p) return 1-cover;
  previousOpen=p;

  const {boxLeft,boxTop,sx,sy,tx,ty,radius,crop,w,h,peak,corner}=stageGeometry;
  const closing=part(p,.055,.41), drop=part(p,.407,.591);
  const ink=part(p,.48,.524);
  const centerX=mix(sx,tx,part(p,.072,.54));
  const centerY=mix(sy,h*.277,part(p,.08,.416))+(ty-h*.277)*drop;
  const size=mix(mix(crop,peak,closing),radius,drop);
  const scale=size/crop;
  const circular=part(p,.08,.41);
  const cut=[sy-crop,w-sx-crop,h-sy-crop,sx-crop].map(x=>(x*closing).toFixed(3)+'px');
  const rounding=mix(corner,crop,circular);
  hero.style.clipPath='inset('+cut.join(' ')+' round '+rounding+'px)';
  hero.style.transform='translate3d('+(centerX-sx)+'px,'+(centerY-sy)+'px,0) scale('+scale+')';
  hero.style.setProperty('--copy',1-part(p,.02,.127));
  hero.style.setProperty('--ink-mix',ink);
  hero.inert=p>.15;
  const useBridge=p>=.524 && p<.645;
  hero.setAttribute("aria-hidden",String(p>=.524));
  hero.style.visibility=p>=.524?'hidden':'visible';
  if(useBridge){
    bridge.style.transform='translate3d('+(boxLeft+centerX)+'px,'+(boxTop+centerY)+'px,0)';
    letterform(p,size);
  }
  bridge.style.visibility=useBridge?'visible':'hidden';
  story.style.opacity=part(p,.554,.657);
  glyph.style.visibility=p>=.645 && cover<1?'visible':'hidden';
  story.style.visibility=cover===1?'hidden':'visible';
  if(m.matches){
    macro.style.visibility=cover>0?'visible':'hidden';
  }
  return 1-cover;
}
const storyPosition = () => openingRun * .708;
const comparisonPosition = () => travel / viewportHeight - .21;
const wheelSteps = window.bindSceneWheel(belt, () => viewportHeight, () => {
  const start = openingRun + stageStart;
  const span = travel / viewportHeight - start;
  return [
    [0, 0],
    [storyPosition(), 1050],
    ...all(".chapter").map((_, i) => [openingRun + lead + i * pitch, 800]),
    [start + span * .035, 920],             // Ink banks
    [start + span * .365, 1050],            // Nozzle plates and UV lights
    [comparisonPosition(), 1130],           // Full printer and ink choices
    [travel / viewportHeight + 1, 720]      // Print gallery
  ];
});
function jump(){
  if (!location.hash) return;
  const el = document.getElementById(location.hash.slice(1));
  if (!el) return;
  const start=belt.getBoundingClientRect().top+scrollY;
  if(!rm.matches && el===story){
    scrollTo({top:start+viewportHeight*storyPosition(),behavior:"instant"});
  }else if (!rm.matches && !m.matches && (el.classList.contains("chapter") || el===voice)){
    const unit=el===voice?comparisonPosition():openingRun+lead+all(".chapter").indexOf(el)*pitch;
    scrollTo({top:start+viewportHeight*unit,behavior:"instant"});
  }else if (el===voice && !rm.matches) {
    scrollTo({top:scrollY+voice.getBoundingClientRect().bottom-voice.firstElementChild.offsetHeight,behavior:"instant"});
  }else if(el.id==="specs"){
    $("#wear").scrollIntoView({block:"start",behavior:"instant"});
  }else el.scrollIntoView({block:"start",behavior:"instant"});
  scrollUpdate(true);
}
// Replaying the opening link should still work when the fragment is unchanged.
$(".explore-field").addEventListener("click",event=>{
  if(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||rm.matches)return;
  event.preventDefault();
  if(location.hash!=="#story")history.pushState(null,"","#story");
  const start=belt.getBoundingClientRect().top+scrollY;
  scrollTo({top:start+viewportHeight*storyPosition(),behavior:"smooth"});
});

function renderVoice(t){
  const compact=m.matches && !short.matches;
  if (!rm.matches) {
    prepare();
    grip(t);
  }
  const entered=part(t,.762,.914);
  voice.style.setProperty("--reading",part(t,.705,.87).toFixed(4));
  copy.inert=entered<.85;
  copy.style.visibility=entered===0 ? "hidden" : "visible";
  for (let i=0;i<lines.length;i++){
    const v=part(t,.751+i*.014,.876+i*.014);
    lines[i].style.opacity=v.toFixed(4);
    lines[i].style.transform=compact ?
      'translate3d(0,'+(-19*(1-v))+'px,0)' :
      'translate3d('+(1-v)*(i===0?78:54)+'px,0,0)';
  }
  voice.style.setProperty("--screen", (part(t,.635,.927)*.15).toFixed(4));
}
function compose(pos){
  if(lastPosition===pos && !(m.matches && pos===0 && voice.getBoundingClientRect().top < viewportHeight && !camera.classList.contains('rendered')))return;
  lastPosition=pos;
  if(rm.matches){
    track.style.transform="";
    renderVoice(1);
  } else if (m.matches) {
    track.style.transform="";
    if (pos > 0 || voice.getBoundingClientRect().top < viewportHeight) renderVoice(pos);
    else {copy.inert=true;copy.style.visibility="hidden";}
  } else {
    const xIn = renderOpening(pos / openingRun);
    pos = Math.max(0,pos-openingRun);
    const strip=cap((pos-lead)/(pitch*3))*3;
    const i=Math.floor(strip);
    const end=part(pos,entrance,stageStart);
    const x=i+part(strip-i,.14,.89);
    const move=-xIn*viewportWidth+spacing*x + end*(track.offsetWidth + 2*track.offsetLeft + 2);
    track.style.transform="translate3d("+(-move)+"px,0,0)";
    track.style.visibility=end>=1?"hidden":"visible";
    voice.style.visibility=pos>=entrance?"visible":"hidden";
    voice.style.opacity=pos>=entrance?1:0;
    if(pos>=entrance) {
      voice.style.clipPath=end>=1?"none":"inset(0 0 0 "+(100*(1-end))+"%)";
      renderVoice(cap((pos-stageStart)/(travel/viewportHeight-openingRun-stageStart)));
    } else {
      copy.inert=true;
      copy.style.visibility="hidden";
    }
    requestWake();
  }
}
// Native scrolling stays in control; the camera settles between wheel detents.
function follow(now) {
  tick=0;
  const dt = Math.max(1,Math.min(60,now-prior)); prior=now;
  const gain=1-Math.exp(-dt/42);
  smoothY+=(desired-smoothY)*gain;
  current+=(smoothY-current)*gain;
  if(Math.abs(desired-current)<.00016 && Math.abs(desired-smoothY)<.00016)current=smoothY=desired;
  compose(current);
  if(current!==desired) tick=requestAnimationFrame(follow);
}
function scrollUpdate(reset=false){
  frame=0;
  const mobile=m.matches;
  if(reset){
    measure();
    track.style.visibility=voice.style.visibility=voice.style.opacity=voice.style.clipPath="";
  }
  if(mobile && !rm.matches) macro.style.transform="translate3d("+renderOpening(progress(prologue))*100+"vw,0,0)";
  const source=mobile ? voice : belt;
  const rect=source.getBoundingClientRect();
  desired=rm.matches?1:mobile?progress(voice):cap(-rect.top/travel)*travel/viewportHeight;
  if(reset||wheelSteps.active||rm.matches||rect.top>0||rect.bottom<innerHeight||Math.abs(desired-current)>1.45){
    cancelAnimationFrame(tick); tick=0;
    current=smoothY=desired;
    compose(current);
  } else if (!tick && current!==desired) {
    prior=performance.now();
    tick=requestAnimationFrame(follow);
  }
  requestWake();
}
const refresh=()=>{
  if(wheelSteps.active){
    cancelAnimationFrame(frame);
    scrollUpdate();
  } else if(!frame) frame=requestAnimationFrame(()=>scrollUpdate());
};
function refreshLayout(){cancelAnimationFrame(frame);scrollUpdate(true)}
addEventListener("scroll",refresh,{passive:true});
addEventListener("resize",refreshLayout);
addEventListener("pageshow",refreshLayout);
addEventListener("hashchange",jump);
addEventListener("load",()=>{refreshLayout();if(location.hash) requestAnimationFrame(jump)});
document.fonts.ready.then(()=>{cachedFont="";refreshLayout()});
rm.onchange=()=>location.reload();
refreshLayout();
