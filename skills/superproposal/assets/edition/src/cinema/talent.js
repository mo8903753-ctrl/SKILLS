import {data} from "../settings.js"
import {plans,makePlan,money} from '../model/finance.js'
import {creators} from '../model/creators.js'
import {asset,cycle,fade,lerp,on} from '../core/ui.js'
import {reviewPlan, escapeText as esc} from './review-records.js'

const teams=data.blocks.matrix.rows.map(([name,body,label])=>[label,name,body])
function programme(plan){
  return plans.map(base=>{
    const p=base.target===plan.target?plan:makePlan(base.target,plan.days)
    const roles=reviewPlan(p).roles
    const review=reviewPlan(p)
    return {
      review,target:p.target,active:p.target===plan.target,label:money(p.target),
      fee:money(review.budget),count:review.reviews,roles
    }
  })
}
function comparison(goals){
  return goals.map(g=>`
    <button class="kt-goal" type="button" aria-pressed="${g.active}" data-target="${g.target}">
      <span class="kt-target"><span><i>目标</i> ${g.label}</span><span>${g.count} 条</span></span>
      <strong>${g.fee}</strong>
      <span class="kt-mix">${g.roles.map((n,k)=>`<span>${teams[k][0]} <i>${n}<em> 位</em></i></span>`).join('')}</span>
    </button>`).join('')
}

export function markup(plan){
  const goals=programme(plan)
  const current=goals.find(g=>g.active)
  const {review}=current
  return `<div class="kt-talent">
    <div class="kt-head">
      <div class="kt-title"><h2>达人合作</h2><p>每位拟发布一条内容，按实谈确认</p></div>
      <div class="kt-options" role="group" aria-label="按销售目标比较达人预算与发布数量">${comparison(goals)}</div>
    </div>
    <div class="kt-stage" data-kt-act="0">
      <div class="kt-intro">
        <div class="kt-trial"><h3>一周实测</h3>
          <p>${data.creators[0].angle}</p>
        </div>
        <div class="kt-reel"></div>
      </div>
      <div class="kt-matrix" inert>
        <div class="kt-stack"></div>
        <div class="kt-programme">
          <div class="kt-tabs" role="group" aria-label="合作计划">
            <button type="button" aria-pressed="true">合作形式</button>
            <button type="button" aria-pressed="false">发布批次</button>
          </div>
          <div class="kt-roles">
            <div class="kt-total"><h3>合作形式</h3><span>拟邀 <b>${current.count}</b> 位</span></div>
            ${teams.map(([,title,detail],i)=>`<div class="kt-role">
              <h4>${title}</h4><span><b>${current.roles[i]}</b> 位</span>
              <p>${detail}</p><i aria-hidden="true" style="--share:${current.roles[i]/current.count}"></i>
            </div>`).join('')}
          </div>
          <div class="kt-batches" hidden>
            <div class="kt-total"><h3>发布批次</h3><span>${plan.period} · ${review.reviews} 条</span></div>
            <div class="kt-runs">
              ${review.batches.map(({name,count},batch)=>`<div class="kt-run">
                <div class="kt-examples"><span>${name}</span>
                ${creators.map((c,i)=>Math.min(review.batches.length-1,Math.floor(i*review.batches.length/creators.length))===batch?
                  `<button type="button" data-example="${i}" aria-label="查看${name}选题示例 · ${esc(c.name)}">${asset(c.image,'','','loading="lazy"')}</button>`:'').join('')}</div><b>${count}<small> 条</small></b>
                <i aria-hidden="true" style="--share:${count/review.reviews}"></i>
              </div>`).join('')}
            </div>
            <p class="kt-how">${review.how}</p>
            <p class="kt-measure">缩略图为拟邀频道过往作品，供各批次选题参考。</p>
          </div>
        </div>
      </div>
      <div class="kt-space" aria-hidden="true">
        ${creators.map(c=>`<div class="kt-print">${asset(c.image,esc(c.name)+' 过往作品','','loading="lazy" draggable="false"')}</div>`).join('')}
      </div>
      <div class="kt-credit">
        <div class="kt-channel"><span>候选频道 · 合作待洽谈</span>
          ${creators.map((c,i)=>`<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer" lang="en" title="${esc(c.title)}"${i?' hidden':''}>${esc(c.name)} ↗</a>`).join('')}
        </div>
        <div class="kt-turn" role="group" aria-label="查看候选频道的过往作品">
          <button type="button" aria-label="上一个频道">←</button>
          ${creators.map((c,i)=>`<button type="button" aria-label="${esc(c.name)}" aria-pressed="${i===0}">${asset(c.avatar,'','','loading="lazy" draggable="false"')}</button>`).join('')}
          <button type="button" aria-label="下一个频道">→</button>
        </div>
      </div>
    </div>
  </div>`
}

// Measure both ends without changing layout. Keep the original 16:9 covers intact.
function slot(el){
  return {x:el.offsetLeft+el.clientWidth/2,y:el.offsetTop+el.clientHeight/2,
    w:el.clientWidth,h:el.clientHeight}
}
export function mount(root,plan,api){
  const n=creators.length
  const one=name=>root.querySelector('.kt-'+name)
  const all=name=>Array.from(root.querySelectorAll('.kt-'+name))
  const stage=one('stage'),space=one('space'),prints=all('print')
  const links=all('channel a'),turns=all('turn button'),tabs=all('tabs button')
  const matrix=one('matrix'),roles=one('roles'),batches=one('batches')
  const listen=(el,type,cb)=>on(el,type,cb,api.signal)
  let box,manual=false,drag=null,offset=0,target=0,selected=-1,act=-1,fold=0,last=''
  let tabPin=null,tab=-1
  function resize(){box=null;last=''}
  function showTab(index){
    if(tab===index)return
    tab=index
    tabs.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
    roles.hidden=index!==0
    batches.hidden=index!==1
  }
  tabs.forEach((button,i)=>listen(button,'click',()=>{
    tabPin=i
    showTab(i)
  }))
  function release(){
    const id=drag?.id
    drag=null
    if(id!=null&&space.hasPointerCapture(id))space.releasePointerCapture(id)
  }
  turns.forEach((button,i)=>listen(button,'click',()=>{
    manual=true
    const start=Math.round(target)
    const step=i===0?-1:i===n+1?1:cycle(i-1-start+n/2,n)-n/2
    target=start+step
  }))
  const examples=all('examples button')
  examples.forEach(el=>listen(el,'click',()=>turns[Number(el.dataset.example)+1].click()))
  listen(space,'pointerdown',e=>{
    if(act<0||!e.isPrimary||e.button!==0||document.documentElement.classList.contains('quiet'))return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,origin:offset,held:false}
  })
  listen(space,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||!box)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.held){
      if(Math.hypot(dx,dy)<7)return
      if(Math.abs(dx)<Math.abs(dy)||(e.pointerType==='mouse'&&!(e.buttons&1)))return release()
      space.setPointerCapture(e.pointerId)
      drag.held=manual=true
    }
    offset=target=drag.origin-dx/Math.max(60,box.reel.w*.28)
  })
  function end(e){
    if(drag?.id!==e.pointerId)return
    if(drag.held)target=Math.round(offset)
    release()
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture','pointerleave'])listen(space,event,end)
  function frame({p,view,x=0,y=0,reduced,dt=.016}){
    if(api.signal.aborted)return
    if(!view){release();act=-1;last='';return}
    if(!box){
      if(!space.clientWidth||!space.clientHeight)return
      box={reel:slot(one('reel')),stack:slot(one('stack'))}
    }
    const next=+(p>=.50)
    const forming=fade(.445,.62,p)
    showTab(tabPin??Number(p>=.884))
    const step=act<0||reduced?1:1-Math.exp(-dt*19)
    const approach=(a,b)=>Math.abs(a-b)<.001?b:lerp(a,b,step)
    if(act!==next){
      if(next===0&&matrix.contains(document.activeElement))turns[selected+1]?.focus({preventScroll:true})
      act=next
      stage.dataset.ktAct=String(act)
      matrix.inert=!act
      if(act)release()
      else tabPin=null
    }
    fold=approach(fold,reduced?act:forming)
    if(!manual)target=reduced?0:Math.round(fade(.08,.46,p)*5)
    if(!drag?.held)offset=approach(offset,target)
    if(reduced)x=y=0
    const key=[offset,fold,x,y].map(v=>v.toFixed(4)).join('/')
    if(last===key)return
    last=key
    const current=cycle(Math.round(offset),n)
    if(selected!==current){
      selected=current
      examples.forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.example)===current)))
      links.forEach((link,i)=>{
        link.hidden=i!==current
        turns[i+1].setAttribute('aria-pressed',String(i===current))
      })
    }
    const {reel,stack}=box
    const width=Math.min(reel.w*.76,reel.h*1.66)
    const compact=Math.min(stack.w*.75,stack.h*1.53)
    const size=lerp(width,compact,fold)
    const cx=lerp(reel.x,stack.x,fold),cy=lerp(reel.y,stack.y,fold)
    prints.forEach((el,i)=>{
      const angle=(i-offset)*2*Math.PI/n
      const side=Math.sin(angle),back=1-Math.cos(angle)
      const orbit=Math.sin(fold*Math.PI)
      const dx=side*size*lerp(1.12,.20,fold)+fold*back*size*.035
      const dy=size*(back*lerp(.065,-.093,fold)-.066*orbit)
      const z=-size*back*lerp(.84,.19,fold)
      const yaw=-side*lerp(42,5,fold)+x*2
      const roll=side*(fold*7+orbit*15)
      el.style.width=size+'px'
      el.style.transform=`translate(-50%,-50%) translate3d(${cx+dx}px,${cy+dy}px,${z}px) rotateZ(${roll}deg) rotateY(${yaw}deg) rotateX(${-y*2}deg)`
      el.style.opacity=1-fade(.9,1.5,back)*(1-fold)
      el.style.setProperty('--kt-shade',Math.min(.5,back*.36))
    })
  }
  function reset(){release();manual=false;tabPin=null;act=-1;last=''}
  return {frame,resize,reset,dispose:release}
}
