// Bundled in a private closure with cfg, urls and css. The host owns all email data.
const el=(tag,cls,text)=>{
  const n=document.createElement(tag);
  if(cls) n.className=cls;
  if(text) n.textContent=text;
  return n;
};
const offer=cfg.offer;
class Landing extends HTMLElement {
  connectedCallback(){
    if(this.life) return;
    this.life=new AbortController();
    const {signal}=this.life;
    this.classList.add('lp-zhenshe');
    this.replaceChildren(el('style','',css));
    const part=this.getAttribute('part')||'all';
    const pins=[],slots=[];
    const reduced=matchMedia('(prefers-reduced-motion:reduce), (max-height:600px)');
    this.observer=new IntersectionObserver(entries=>{
      for(const e of entries){
        if(e.isIntersecting&&!reduced.matches) e.target.play().catch(()=>{});
        else e.target.pause();
      }
    });
    for(const s of cfg.scenes.filter(s=>part==='all'||s.part===part)){
      const section=el('section'), stage=el('div','lp-stage');
      section.id=s.id;
      section.dataset.scene=s.id;
      section.append(stage);
      stage.append(el(s.id==='hero'?'h1':'h2','',s.title));
      if(s.copy) stage.append(el('p','',s.copy));
      if(s.file){
        const video=/\.(mp4|webm)$/i.test(s.file);
        const media=el(video?'video':'img','lp-visual');
        if(video){
          Object.assign(media,{playsInline:true,muted:true,loop:true,poster:urls[s.poster],preload:'metadata'});
          media.setAttribute('aria-label',s.alt);
          this.observer.observe(media);
        } else {
          media.alt=s.alt;
          media.loading=s.id==='hero'?'eager':'lazy';
        }
        media.src=urls[s.file];
        stage.append(media);
      }
      if(s.motion){
        section.dataset.motion=s.motion;
        if(s.accent) section.dataset.accent=s.accent;
        section.dataset.pin='';
        pins.push(section);
      }
      if(s.slot!=null){
        section.dataset.slot=s.slot;
        const box=el('div','lp-signup'), slot=el('div','wix-form-placeholder');
        slot.dataset.formId=cfg.target.forms[s.slot];
        const msg=el('p','',offer.signup), link=el('a');
        box.append(msg,slot,link);
        section.append(box);
        slots.push({slot,msg,link});
      }
      this.append(section);
    }
    const fit=()=>{
      for(const p of pins){
        p.removeAttribute('data-flow');
        const stage=p.querySelector('.lp-stage');
        const text=stage.querySelector('p')||stage.querySelector('h1,h2');
        const bounds=text.getBoundingClientRect();
        const top=stage.getBoundingClientRect().top;
        const limit=innerWidth<=760 ? .32 : p.dataset.slot==='0' ? .71 : .96;
        if(bounds.bottom-top>innerHeight*limit||stage.firstElementChild.getBoundingClientRect().top<top){
          p.dataset.flow='';
        }
      }
    };
    const layout=()=>{
      for(const {slot,msg,link} of slots){
        const live=offer.launch&&Date.now()>=Date.parse(offer.launch);
        const ended=offer.end&&Date.now()>=Date.parse(offer.end);
        const url=ended?offer.endedUrl:live?offer.liveUrl:'';
        msg.hidden=slot.hidden=Boolean(live);
        link.hidden=!url;
        link.style.display=url?'inline-block':'none';
        if(url){link.href=url;link.textContent=ended?'View updates':'View campaign'}
        const matches=document.querySelectorAll('#'+CSS.escape(slot.dataset.formId));
        if(matches.length!==1){slot.dataset.aligned='false';continue}
        const form=matches[0];
        if(!this.saved.has(form)) this.saved.set(form,[form.style.cssText,form.hidden]);
        form.hidden=Boolean(live);
        if(live) continue;
        const r=slot.getBoundingClientRect();
        form.style.width=r.width+'px';
        form.style.transform='none';
        const b=form.getBoundingClientRect();
        form.style.transform='translate3d('+(r.left-b.left)+'px,'+(r.top-b.top)+'px,0)';
        slot.dataset.aligned='true';
      }
    };
    this.saved=new Map();
    this.resize=new ResizeObserver(layout);
    this.resize.observe(this);
    const update=()=>{
      this.frame=0;
      const rects=pins.map(p=>p.getBoundingClientRect());
      pins.forEach((p,i)=>{
        const r=rects[i];
        const progress=reduced.matches?1:Math.min(1,Math.max(0,-r.top/Math.max(1,r.height-innerHeight)));
        p.style.setProperty('--p',progress.toFixed(4));
      });
    };
    const queue=()=>{if(!this.frame)this.frame=requestAnimationFrame(update)};
    window.addEventListener('scroll',queue,{passive:true,signal});
    window.addEventListener('resize',()=>{fit();layout();queue()},{signal});
    reduced.addEventListener('change',()=>{this.querySelectorAll('video').forEach(v=>{v.pause();this.observer.unobserve(v);this.observer.observe(v)});queue()},{signal});
    document.fonts.ready.then(()=>{if(!signal.aborted){fit();layout();queue()}});
    let attempts=0;
    this.timer=setInterval(()=>{
      if(++attempts<=12||offer.launch) layout();
      else clearInterval(this.timer);
    },1000);
    fit();layout();update();
  }
  disconnectedCallback(){
    this.life?.abort();this.life=null;
    this.observer?.disconnect();this.resize?.disconnect();
    clearInterval(this.timer);cancelAnimationFrame(this.frame);this.frame=0;
    for(const [node,[style,hidden]] of this.saved||[]){node.style.cssText=style;node.hidden=hidden}
  }
}
if(!customElements.get(cfg.tag)) customElements.define(cfg.tag,Landing);
