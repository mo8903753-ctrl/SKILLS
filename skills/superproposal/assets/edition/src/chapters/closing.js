import {hero,spread,photo,asset,source,known,wordmark,ns,ringArrow,clamp,lerp,fade,bell,targetButtons,daysButtons,chapters,mainIDs,on} from '../core/ui.js'
import {money,num,plans} from '../model/finance.js'
import {data} from '../settings.js'
export const lastPage={
 markup:p=>`<div class="end-paper">
  <div class="end-line"><div><p>${data.product}</p><span>${data.heading}</span></div>
  ${[['测算目标',money(p.target)],['营销预算',money(p.marketing)],['预估订单',num(p.orders)]].map(([a,b])=>`<div><strong>${b}</strong><span>${a}</span></div>`).join('')}</div>
  <div class="end-main"><p class="end-giant">${data.product}</p><div class="end-bottom"><nav aria-label="返回章节">${chapters.map((c,i)=>`<a href="#${mainIDs[i]}">${c}</a>`).join('')}</nav>
   <strong>${p.period}</strong></div></div>
  <div class="end-signoff"><span>${data.heading}</span>${wordmark()}<a href="#cover">返回封面 ${ringArrow(-90)}</a></div>
 </div>`,
 mount(root){
    const txt=root.querySelector('.end-giant'),year=root.querySelector('.end-bottom strong'),nums=[...root.querySelectorAll('.end-line>div')]
    return {frame({view,h,w,x,y,p,top,mobile,reduced}){
       const a=reduced?1:fade(h*.92,0,top)
       txt.style.transform=`translate3d(${-w*.32*(1-a)}px,0,0)`
       year.style.transform=`translate3d(${w*.28*(1-a)}px,0,0)`
       nums.forEach((n,i)=>n.style.transform=`translateY(${-(1-a)*(1+i*.31)*100}%)`)
    }}
 }
}
