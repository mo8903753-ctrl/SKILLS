import {mediaPath,ns,on} from '../core/ui.js'
import {data} from '../settings.js'
import {actionPlan} from './actions.js'
import {esc} from './sheets.js'
const image=(name,alt)=>`<img src="${esc(mediaPath(name))}" alt="${esc(alt)}" decoding="async">`
function journeys(p){
 return actionPlan(p).map((row,i)=>data.wall.slice(i*3,i*3+3).map((item,j)=>[
   '素材 '+ns(j+1),`<small>${esc(row.name)}</small><h4>${esc(item.title)}</h4>${image(item.photo,item.title)}<p>${esc(item.note)}</p>`]))
}
export function journeyMarkup(){
  return `<section class="journey" aria-label="素材预览">
    <div class="journey-chrome"><b>素材预览</b><span>轮播展示</span></div>
    <div class="journey-stage">
      <div class="journey-location" aria-hidden="true">${data.wall.filter((_,i)=>i%3===0).slice(0,7).map(x=>x.photo).map(key=>image(key,'')).join('')}</div>
      <div class="journey-device"><div class="journey-glass">
        <div class="journey-status" aria-hidden="true"><b>9:41</b><svg width="36" height="11" viewBox="0 0 36 11"><path d="M1 9V7m3 2V5m3 4V3m3 6V1" stroke="currentColor" stroke-width="2"/><rect x="17" y="1.5" width="16" height="8" rx="2" fill="none" stroke="currentColor"/><rect x="19" y="3" width="12" height="5" rx="1"/><path d="M35 4v3" stroke="currentColor"/></svg></div>
        <div class="journey-panel"></div></div></div>
      <div class="journey-steps" role="group" aria-label="查看素材">
        ${Array.from({length:4},()=>'<button type="button"></button>').join('')}
      </div>
    </div>
  </section>`
}

export function mountJourney(root,plan,signal){
  const routes=journeys(plan)
  const panel=root.querySelector('.journey-panel')
  const buttons=[...root.querySelectorAll('.journey-steps button')]
  const backdrops=[...root.querySelectorAll('.journey-location img')]
  let route=routes[0],index=0,elapsed=0,manual=false,quiet=false,transition,focusWithin=false,last=0

  function show(next,animate){
    const direction=next<index?-1:1
    index=next
    root.style.setProperty('--skew',quiet?'0deg':((index%2?-1:1)*9)+'deg')
    transition?.cancel()
    panel.innerHTML=route[index][1]
    panel.dataset.page=panel.querySelector('small').textContent.split(' · ')[0]
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
    if(animate&&!quiet)transition=panel.animate?.([
      {opacity:.32,transform:'translateX('+direction*42+'%)'},{opacity:1,transform:'none'}
    ],{duration:410,easing:'cubic-bezier(.22,.72,.22,1)'})
  }

  buttons.forEach((button,i)=>on(button,'click',()=>{manual=true;show(i,true)},signal))
  on(root,'focusin',()=>{focusWithin=true},signal)
  on(root,'focusout',event=>{focusWithin=root.contains(event.relatedTarget)},signal)

  return {
    display(step,reduced){
      quiet=reduced
      route=routes[step];elapsed=0;last=null;manual=false
      root.dataset.action=step
      backdrops.forEach((img,i)=>img.classList.toggle('here',i===step))
      buttons.forEach((button,i)=>{
        button.hidden=i>=route.length
        button.innerHTML=button.hidden?'':`<span aria-hidden="true">${ns(i+1)}</span>${route[i][0]}`
      })
      show(0,true)
    },
    frame({dt,reduced,navigating},visible,progress){
      quiet=reduced
      if(quiet)transition?.cancel()
      if(!visible||quiet||manual||focusWithin||navigating)return
      if(last==null){
        last=progress
        // A reverse scroll enters from the confirmation screen. Deep links
        // start on the action's own page instead of showing the same ad twice.
        if(progress>.87)show(route.length-1,false)
        else if(route===routes[1]&&progress>.3)show(1,false)
        return
      }
      if(Math.abs(progress-last)>.012){
        const forward=progress>last
        const k=Math.min(route.length-1,Math.floor(Math.max(0,progress-.12)*route.length/.8))
        if(forward?k>index:k<index){show(k,true);elapsed=0}
        last=progress
        return
      }
      if(index>=route.length-1)return
      elapsed+=dt
      if(elapsed>=2.7){elapsed=0;show(index+1,true)}
    },
    dispose(){transition?.cancel()}
  }
}
