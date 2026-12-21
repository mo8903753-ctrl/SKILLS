// Progressive scroll scene. Layout reads precede paint. Keep links in normal flow.
export const segment = (p, a=0, b=1) => Math.min(1, Math.max(0,(p-a)/(b-a)));
export const smooth = p => p*p*(3-2*p);
export function scene(root, paint, {reduced=1, top=0}={}) {
  const mq=matchMedia('(prefers-reduced-motion: reduce)');
  let tick=0, current, last, active=true;
  function draw(t) {
    tick=0;
    if (!active || document.hidden) return;
    const rect=root.getBoundingClientRect();
    const start=typeof top==='function'?top():top;
    const range=rect.height-innerHeight+start;
    const target=mq.matches || range<=0 ? reduced : segment((start-rect.top)/range);
    const dt=last==null?16:Math.min(80,t-last);
    last=t;
    if (current==null || mq.matches || range<=0) current=target;
    else current+=(target-current)*(1-Math.exp(-dt/85));
    if(Math.abs(current-target)<.0005) current=target;
    paint(current, mq.matches);
    if (current!==target) request();
  }
  function request(){if(!tick && active) tick=requestAnimationFrame(draw)}
  const io=new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting;
    if(active){current=last=undefined;request()}
  },{rootMargin:'20% 0px'});
  const ro=new ResizeObserver(request);
  io.observe(root); ro.observe(root);
  const events=[[window,'scroll'],[window,'resize'],[window,'pageshow'],[document,'visibilitychange'],[mq,'change']];
  events.forEach(([o,e])=>o.addEventListener(e,request,{passive:true}));
  request();
  return ()=>{ active=false; cancelAnimationFrame(tick); io.disconnect(); ro.disconnect();
    events.forEach(([o,e])=>o.removeEventListener(e,request)) };
}
