import {data as brief} from '../settings.js'
import { money, num, plans } from '../model/finance.js'

// One pin. The second route is a part of the first, not a second instance.
export const forecastStops = Object.freeze({ milestones: .14, rhythm: .72 })

function forecastData(plan) {
  const rows=plan.months.map((r,i)=>({...r,orders:r.orderSum,date:r.label||('M'+(i+1)),amount:Math.round(r.amount+r.sub),cumulative:Math.round(r.total)}))
  const actions=plan.months.map(v=>v.note)
  const data=rows.map((r,i)=>({label:r.label||('M'+(i+1)),index:i,value:r.cumulative,share:num(100*r.cumulative/plan.target)+'%',action:actions[i],orders:num(r.orders),spend:money(r.spend),detail:'累计 '+num(r.orders)+' 单 · 广告 '+money(r.spend)}))
  return {rows,pages:[data.slice(0,3),data.slice(3)],peak:Math.max(...rows.map(r=>r.amount)),period:brief.goalLabel,deadline:brief.period,zone:'展示累计进度 · 金额取整',budget:'广告费 '+money(plan.adTotal)}
}
const pct = n => +(100*n).toFixed(5) + '%'
const clamp = (n,lo=0,hi=1) => Math.min(hi,Math.max(lo,n))
function scaleLabel(value) {
  return value >= 1000000 ? '$' + num(value/1000000) + 'M' : '$' + Math.round(value/1000) + 'K'
}

// Bar centres, cumulative samples and pointer hit zones use the same day bins.
function plots(rows, peak, target) {
  const n = rows.length
  const x = i => (i + .5) / n
  const closing = rows.slice(-3).reduce((a,b) => a.amount > b.amount ? a : b)
  const points = rows.map((r,i) => `${x(i)*1000},${(1-r.cumulative/target)*1000}`).join(' ')
  const ratio = r => pct(r.amount/peak)
  return `<div class="kfc-area kfc-amount" aria-hidden="true">
    <div class="kfc-scale"><b>分期</b><span>${scaleLabel(peak)}</span><i>${scaleLabel(peak/2)}</i><em>$0</em></div>
    <div class="kfc-field">
      <div class="kfc-bars">${rows.map((r,i) => `<i class="kfc-bar" data-period="${i<3?'opening':i>=n-3?'closing':'mid'}"
        style="height:${ratio(r)};--delay:${i/n*240}ms"></i>`).join('')}</div>
      ${[rows[0],closing].map((r,i) => `<div class="kfc-peak" style="${i?'right':'left'}:${'0%'};bottom:${ratio(r)}">
        <span>${r.day===1?'首期':r.day===n?'末期':'第 '+r.day+' 期'}</span>${scaleLabel(r.amount)}</div>`).join('')}
    </div>
  </div>
  <div class="kfc-area kfc-cumulative" aria-hidden="true">
    <div class="kfc-scale"><b>累计</b><span>${scaleLabel(target)}</span><em>$0</em></div>
    <div class="kfc-field">
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <polygon points="0,1000 ${points} 1000,0 1000,1000"/>
        <polyline points="0,1000 ${points} 1000,0" vector-effect="non-scaling-stroke"/>
      </svg>
      <i class="kfc-point" style="top:${pct(1-rows[2].cumulative/target)}"></i>
    </div>
  </div>`
}

function caption(r) {
  return '第 ' + r.day + ' 期，' + r.date + ' 起，当期销售 ' + money(r.amount) +
    '，累计销售 ' + money(r.cumulative) + '，累计 ' + num(r.orders) + ' 单，累计广告预算 ' + money(r.spend)
}

function chapter(list,i) {
  return `<div class="kfc-page" role="group" aria-label="${i?'分阶段销售目标':'首发累计目标'}"${i?' inert':''}>
    ${list.map(d=>`<button type="button" data-kfc-day="${d.index}" aria-pressed="${d.index===2}">
      <span class="kfc-line"><b>${d.label}</b><strong>${money(d.value)}</strong><em>${d.share}</em></span>
      <span class="kfc-detail">${i ? d.detail : `<span class="kfc-prefix">累计 </span>${d.orders} 单 <span class="kfc-sep">· </span>广告 ${d.spend}`}</span>
      <span class="kfc-action">${d.action}</span>
    </button>`).join('')}
  </div>`
}

export function markup(plan,def) {
  const data = forecastData(plan)
  const { rows, peak } = data
  const r = rows[2]
  return `<div class="kfc-scene" style="--kfc-at:${pct(2.5/rows.length)}">
    <div class="kfc-head">
      <h2>销售节奏</h2>
      <div class="kfc-period">
        <span class="kfc-range"><span>${data.period}</span> <span>${data.deadline}</span></span>
        <span>${data.zone}</span>
      </div>
      <div class="kfc-options">
        <div role="group" aria-label="选择销售目标"><span>测算目标</span>
          ${plans.map(p=>`<button type="button" data-target="${p.target}" aria-label="测算目标 ${money(p.target)}" aria-pressed="${p.target===plan.target}">${scaleLabel(p.target)}</button>`).join('')}
        </div>

      </div>
    </div>
    <div class="kfc-chart" tabindex="0" role="slider" aria-label="选择销售期份，左右键分期查看" aria-orientation="horizontal"
      aria-valuemin="1" aria-valuemax="6" aria-valuenow="3" aria-valuetext="${caption(r)}">
      ${plots(rows,peak,plan.blended)}
      <div class="kfc-calendar" aria-hidden="true">
        <div class="kfc-ticks">${rows.map((r,i)=>`<i style="left:${pct((i+.5)/rows.length)}"><span data-kfc-tick="${i}">${r.date}</span></i>`).join('')}</div>
      </div>

    </div>
    <div class="kfc-read">
      <div class="kfc-date">
        <button type="button" data-kfc-step="-1" aria-label="前一期">‹</button>
        <span><b data-kfc="day">第 3 期</b><em data-kfc="date">销售期</em></span>
        <button type="button" data-kfc-step="1" aria-label="后一期">›</button>
      </div>
      <div><span>当期销售目标</span><strong data-kfc="amount">${money(r.amount)}</strong></div>
      <div><span>累计销售目标</span><strong data-kfc="total">${money(r.cumulative)}</strong></div>
      <div class="kfc-extra"><span>累计订单<span class="kfc-qualifier">目标</span></span><strong data-kfc="orders">${num(r.orders)} 单</strong></div>
      <div class="kfc-extra"><span>累计广告预算</span><strong data-kfc="spend">${money(r.spend)}</strong></div>
    </div>
    <div class="kfc-daily-access sr-only" role="region" aria-label="每期销售目标与广告安排">
      <ol>${rows.map(row=>`<li>${caption(row)}</li>`).join('')}</ol>
    </div>
    <div class="kfc-sheet">
      <div class="kfc-tools">
        <div role="group" aria-label="销售阶段">
          <button type="button" data-kfc-page="0" aria-pressed="true">前段<span>累计</span></button>
          <button type="button" data-kfc-page="1" aria-pressed="false">后段<span>累计</span></button>
        </div>
        <p>${data.budget}</p>
      </div>
      <div class="kfc-window"><div class="kfc-roll">${data.pages.map(chapter).join('')}</div></div>
    </div>
  </div>`
}

// One active pin per document. Keep intentional choices when the host replaces
// the section for a goal/term change. No storage, URL or global handlers.
const choices = new WeakMap()
export function mount(root,plan,api,def) {
  const scene = root.querySelector('.kfc-scene')
  const one = q => scene.querySelector(q)
  const all = q => [...scene.querySelectorAll(q)]
  const {rows} = forecastData(plan)
  const count = rows.length
  const chart = one('.kfc-chart'), timeline = one('.kfc-calendar')
  const ticks = all('.kfc-ticks i'), bars = all('.kfc-bar'), point = one('.kfc-point')
  const pages = all('.kfc-page'), tabs = all('[data-kfc-page]')
  const steps = all('[data-kfc-step]'), links = all('[data-kfc-day]')
  const read = Object.fromEntries(all('[data-kfc]').map(n=>[n.dataset.kfc,n]))
  const titles = tabs.map(el=>el.textContent)
  const host = root.ownerDocument
  const saved = choices.get(host) || {day:null, page:null}
  const ctrl = new AbortController()
  const listen = (el,type,fn) => el.addEventListener(type,fn,{signal:ctrl.signal})
  let day = 2, page = 0, pinned = saved.page, drag = null
  let state = null, width = 0
  const remember = () => choices.set(host,{day,page:pinned})
  function resize() {
    cancel()
    width = timeline.clientWidth
    if(!width)return
    const half = ticks[0].firstElementChild.offsetWidth / 2 + 2
    const gap = 2 * half + 12
    let previous = -Infinity
    ticks.forEach((tick,i)=>{
      const x = width*(i+.5)/count
      const centre = clamp(x,half,width-half)
      const dx = centre-x
      const visible = i===count-1 || (centre-previous>=gap && width-half-centre>=gap)
      if(visible)previous=centre
      tick.classList.toggle('kfc-labelled',visible)
      tick.firstElementChild.style.transform = 'translateX(calc(-50% + '+dx.toFixed(2)+'px))'
    })
  }

  function choose(index,manual=true) {
    const i = clamp(index,0,count-1)
    if(i!==day){
      bars[day].classList.remove('is-selected')
      day = i
      const r = rows[i]
      const values = {day:'第 '+r.day+' 期',date:'销售期',amount:money(r.amount),
        total:money(r.cumulative),orders:num(r.orders)+' 单',spend:money(r.spend)}
      for(const key in values)if(read[key].textContent!==values[key])read[key].textContent=values[key]
      chart.setAttribute('aria-valuenow',r.day)
      chart.setAttribute('aria-valuetext',caption(r))
      bars[i].classList.add('is-selected')
      point.style.top=pct(1-r.cumulative/plan.blended)
      steps[0].disabled=i===0
      steps[1].disabled=i===count-1
      links.forEach(el=>el.setAttribute('aria-pressed',+el.dataset.kfcDay===day))
      scene.style.setProperty('--kfc-at',pct((day+.5)/count))
    }
    if(manual)remember()
  }
  // Both sheets reserve the same row. Swap at the boundary without moving type.
  function show(next) {
    if(page===next)return
    if(pages[page].contains(host.activeElement))tabs[next].focus({preventScroll:true})
    page=next
    scene.classList.toggle('kfc-full',page===1)
    pages.forEach((el,i)=>{
      el.inert=i!==page
      tabs[i].setAttribute('aria-pressed',i===page)
    })
  }
  function scrollPage(p) {
    return p>(page ? .425 : .465) ? 1 : 0
  }
  function setPin(next) {
    pinned=next
    remember()
    tabs.forEach((el,i)=>{
      el.toggleAttribute('data-kfc-pinned',pinned===i)
      el.setAttribute('aria-label',titles[i]+(pinned===i?'，再次选择以恢复随滚动切换':''))
    })
  }
  function pin(next) {
    setPin(next)
    if(next!==null)show(next)
    else if(state)show(scrollPage(state.p))
  }
  function reset() {
    if(ctrl.signal.aborted)return
    cancel()
    // The host supplies the jump destination on the next visible frame.
    setPin(null)
  }

  function frame(s) {
    if(ctrl.signal.aborted)return
    if(!s.view){cancel();state=null;return}
    state=s
    if(s.view>=.38 || s.reduced)chart.classList.add('is-drawn')
    if(!width)resize()
    const next=pinned??scrollPage(s.p)
    // Change the split between the two axes, never the selected date or its values.
    const mix=s.reduced||pinned!=null?next:Math.min(1,Math.max(0,(s.p-.29)/.4))
    const size=23+Math.round(mix*mix*(3-2*mix)*22*10)/10
    if(scene.style.getPropertyValue('--phase-height')!==size+'%')scene.style.setProperty('--phase-height',size+'%')
    if(!drag && next!==page)show(next)
  }

  function cancel(){
    const old=drag
    drag=null
    if(old && chart.hasPointerCapture?.(old.id))chart.releasePointerCapture(old.id)
  }
  function seek(e,finish) {
    const d=drag
    if(!d || d.id!==e.pointerId)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(!d.horizontal){
      if(Math.max(Math.abs(dx),Math.abs(dy))>7){
        if(Math.abs(dy)>=Math.abs(dx))return cancel()
        d.horizontal=true
      }else if(!finish)return
    }
    const index=Math.floor(clamp((e.clientX-d.left)/d.width)*count)
    choose(!d.horizontal && Number.isInteger(d.label) ? d.label : index)
    if(finish)cancel()
  }
  listen(chart,'pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||drag)return
    const box=timeline.getBoundingClientRect()
    if(!box.width||e.clientX<box.left)return
    chart.classList.add('is-drawn')
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,width:box.width,left:box.left,
      label:Number(e.target.dataset.kfcTick),horizontal:false}
    chart.setPointerCapture(e.pointerId)
  })
  listen(chart,'pointermove',e=>{if(drag)seek(e,false)})
  listen(chart,'pointerup',e=>seek(e,true))
  for(const event of ['pointercancel','lostpointercapture'])listen(chart,event,e=>{if(drag?.id===e.pointerId)cancel()})
  listen(chart,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    const index={Home:0,End:count-1,ArrowLeft:day-1,ArrowRight:day+1,ArrowUp:day+1,ArrowDown:day-1}[e.key]
    if(!Number.isInteger(index))return
    e.preventDefault()
    e.stopPropagation()
    choose(index)
  })
  steps.forEach(b=>listen(b,'click',()=>{choose(day+Number(b.dataset.kfcStep))}))
  tabs.forEach((b,i)=>listen(b,'click',()=>pin(pinned===i?null:i)))
  links.forEach(b=>listen(b,'click',()=>{
    const index=+b.dataset.kfcDay
    const release=pinned===page && index===day
    choose(index,false)
    pin(release?null:page)
  }))
  function dispose(){cancel();ctrl.abort();state=null}
  chart.classList.add('is-mounted')
  resize()
  choose(saved.day??2,false)
  bars[day].classList.add('is-selected')
  if(pinned!==null)pin(pinned)
  if(api.signal?.aborted)dispose()
  else api.signal?.addEventListener('abort',dispose,{once:true,signal:ctrl.signal})
  return {frame,resize,reset,dispose}
}
