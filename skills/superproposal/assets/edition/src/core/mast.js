import {chapters,mainIDs,tones,ns,ringArrow,plus,wordmark,clip,photo,on} from './ui.js'
const quick=[['operations','运营'],['budget','预算'],['orders','订单来源'],['formats','获客'],['wall','素材墙'],['pricing','定价'],['gantt','排期'],['creators','KOL'],['case-list','案例']]
export const topics=['概览','人群','定价','预算','获客','执行']
const motifs=['daylight','indoor','poppy','forest','walk','gathering']
export function mastHTML(index){
 const chaptersMarkup=chapters.map((name,i)=>`<li style="--i:${i}"><a href="#${mainIDs[i]}" data-open-ch="${i}">${clip(name)}<sup>${ns(i)}</sup></a></li>`).join('')
 const menuPages=chapters.map((name,i)=>`<section data-menu-ch="${i}" style="--menu-ink:${tones[i]}" ${i===0?'':'hidden'}>
   <div class="menu-still">${photo(motifs[i],'','','loading="lazy"')}<div class="menu-grain"></div><span>${ns(i)}/05</span></div>
   <div class="menu-links">${index.filter(s=>s.ch===i).map((s,j)=>`<a href="#${s.id}"><span>${ns(j+1)}</span><b>${s.name}</b>${ringArrow()}</a>`).join('')}</div></section>`).join('')
 return `<header id="mast">
    <a href="#cover" class="mast-brand" aria-label="MadSpace · 返回封面">${wordmark()}</a>
    <button type="button" class="mast-report" aria-expanded="false" aria-controls="index-menu"><span class="mast-ch"></span><span class="mast-read">${clip('阅读方案')}${plus}</span></button>
    <nav class="mast-quick" aria-label="常用主题">${quick.filter(([id])=>index.some(i=>i.id===id)).map(([id,name])=>`<a href="#${id}">${clip(name)}</a>`).join('')}</nav>
    <nav class="mast-short" aria-label="重点讲解"><button type="button" data-back aria-label="上一个重点">${ringArrow(180)}</button><output data-key-index></output><button type="button" data-next aria-label="下一个重点">${ringArrow()}</button><button data-meeting type="button" title="返回完整方案">完整方案</button></nav>
    <button class="mast-last" type="button" aria-expanded="false" aria-controls="case-menu">${clip('服务实绩')}${plus}</button>
    <button class="mast-mobile" type="button" aria-controls="index-menu" aria-expanded="false">目录 ${plus}</button>
    <i class="mast-progress"></i>
  </header>
  <div id="menu-mask" hidden></div>
  <aside id="index-menu" class="drawer" aria-label="方案目录" aria-modal="true" role="dialog" hidden>
    <div class="menu-nav">
      <div class="menu-top"><span>方案目录</span><button class="meeting-entry" data-meeting type="button" aria-pressed="false">重点讲解</button><button data-shut aria-label="关闭方案目录">${plus}</button></div>
      <ul>${chaptersMarkup}</ul>
      <div class="menu-hint"><div class="menu-steps"><button type="button" data-back aria-label="上一主题">${ringArrow(180)}</button><span id="where"></span><button type="button" data-next aria-label="下一主题">${ringArrow()}</button></div><button type="button" data-tour>自动导览</button><button type="button" data-toggle-motion>减少动态</button></div>
    </div>
    <div class="menu-chapters" data-lenis-prevent>${menuPages}</div>
  </aside>
  <aside id="case-menu" class="drawer" aria-label="案例与资源" aria-modal="true" role="dialog" hidden>
    <div class="menu-top"><span>案例与资源</span><button data-shut aria-label="关闭案例与资源">${plus}</button></div>
    <div class="case-inside">${[['company','公司介绍'],['matrix','达人合作'],['creators','评测人选'],['case-list','迈思案例'],['platform','服务实绩'],['brief','品牌方配合'],['legacy','项目资产']].filter(([id])=>index.some(i=>i.id===id)).map(([id,v],i)=>`<a href="#${id}">${clip(v)}<sup>${ns(i+1)}</sup></a>`).join('')}</div>
    <div class="menu-hint"><span>MadSpace</span><a class="source-link" href="#gantt">全案周计划 ↗</a></div>
  </aside>`
}
export function setupMast({lock,step,motion}){
 const q=s=>document.querySelector(s), qa=s=>Array.from(document.querySelectorAll(s))
 const mast=q('#mast'),mask=q('#menu-mask'),primary=q('#index-menu'),secondary=q('#case-menu')
 let drawer=null,chapter=-1,openCh=-1,opener=null,up=true,baseline=0,peek=false,last=-1
 const groups=qa('[data-open-ch]'),links=qa('[data-menu-ch]'),navLinks=qa('.mast-quick a,.menu-links a,.case-inside a')
 const settings=q('[data-toggle-motion]')
 function choose(i){
   if(openCh===i)return
   openCh=i
   primary.style.setProperty('--drawer',tones[i])
   primary.dataset.appearance=[0,3].includes(i)?'dark':'light'
   groups.forEach((g,n)=>g.classList.toggle('chosen',i===n))
   links.forEach((el,n)=>{el.hidden=n!==i})
   q('.menu-chapters').scrollTop=0
 }
 function hide(focus=false){
   if(!drawer)return
   let v=drawer
   drawer=null; document.body.classList.remove('menu-is-open')
   q('main').inert=false
   qa('[aria-controls="'+v.id+'"]').forEach(el=>el.setAttribute('aria-expanded','false'))
   mask.hidden=true;v.hidden=true
   lock(false)
   if(focus&&opener)opener.focus({preventScroll:true})
 }
 function toggle(next,btn){
   if(!drawer&&document.documentElement.hasAttribute("data-locked"))return
   if(drawer===next){hide(true);return}
   hide()
   opener=btn||q('.mast-report');drawer=next;choose(Math.max(0,chapter))
   settings.textContent=motion()?'开启动效':'减少动态'
   document.body.classList.add('menu-is-open')
   q('main').inert=true
   lock(true);mast.classList.remove('tucked');mask.hidden=false;next.hidden=false
   qa('[aria-controls="'+next.id+'"]').forEach(el=>el.setAttribute('aria-expanded','true'))
   if(!btn)next.querySelector('[data-shut]').focus({preventScroll:true})
 }
 settings.addEventListener('click',()=>{motion(!motion());hide(true)})
 for(let btn of qa('#mast [aria-controls]'))btn.addEventListener('click',()=>toggle(q('#'+btn.getAttribute('aria-controls')),btn))
 for(const btn of qa('[data-shut],#menu-mask'))btn.addEventListener('click',()=>hide(true))
 groups.forEach((g,i)=>{
   g.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&innerWidth>760)choose(i)})
   g.addEventListener('focus',()=>{if(innerWidth>760)choose(i)})
   g.addEventListener('click',e=>{if(innerWidth<=760&&i!==openCh){e.preventDefault();e.stopPropagation();choose(i)}})
 })
 document.addEventListener('keydown',e=>{
   if(!drawer)return
   if(e.key==='Escape'){e.preventDefault();hide(true)}
   if(e.key==='Tab'){
     let f=[...drawer.querySelectorAll('button,a')].filter(el=>el.getClientRects().length)
     if(!f.length)return
     if(!drawer.contains(document.activeElement)||(!e.shiftKey&&document.activeElement===f.at(-1))||(e.shiftKey&&document.activeElement===f[0])){
       e.preventDefault();(e.shiftKey?f.at(-1):f[0]).focus()
     }
   }
 })
 window.addEventListener('pointermove',e=>{
   if(e.pointerType==='touch')return
   peek=e.clientY<62
   if(peek) mast.classList.remove('tucked')
 },{passive:true})
 const meter=q('.mast-progress'),chapterLabel=q('.mast-ch')
 function tick(item,y,max){
   if(chapter!==item.ch){
     chapter=item.ch;mast.style.setProperty('--navtone',tones[chapter])
     mast.dataset.hue=[0,3].includes(chapter)?'dark':'light'
     chapterLabel.textContent=chapter?ns(chapter)+'  /  '+chapters[chapter]:''
   }
   if(last!==item.id){
     last=item.id
     const position=navLinks.filter(a=>a.closest('.menu-links')).findIndex(a=>a.hash==='#'+item.id)
     q('#where').textContent=ns(position+1)+' / '+ns(links.reduce((n,l)=>n+l.querySelectorAll('.menu-links a').length,0))
     for(const a of navLinks){if(a.hash==='#'+item.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')}
     mast.classList.toggle('from-top',item.id==='cover')
   }
   const diff=y-baseline
   if(diff>28||diff< -12||y<8){
     up=diff<0||y<8;baseline=y
     mast.classList.toggle('tucked',!up&&!peek&&!drawer&&y>innerHeight*.38&&y<max-4&&!mast.matches(':focus-within'))
   }
   meter.style.transform='scaleX('+Math.max(0,Math.min(1,y/max))+')'
 }
 return {tick,hide,toggle:()=>toggle(primary),open:()=>!!drawer,show:()=>{baseline=scrollY;mast.classList.remove('tucked')}}
}
