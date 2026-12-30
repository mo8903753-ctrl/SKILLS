import { money } from '../model/finance.js'
import { clamp, fade, targetButtons, daysButtons } from '../core/ui.js'

/** Keep the copy, phase boundaries and accounting in one place. */
function calendar(plan) {
  const copy=plan.stages.map(r=>[r.key,r.name,r,r.note,r.segments.map(s=>s.note)])
  const stages = copy.map(([key, name, phase, note, tasks]) => ({
    key, name, note, ...phase,
    ticks:phase.daily.flatMap((_,i)=>{
      const day=i+1
      const mark=key==='live' ? i%30===0 && day<=phase.days-4 : phase.segments.some(r=>r.start===day)
      return mark || day===phase.days ? [day] : []
    }),
    share:'占广告费 '+(phase.amount*100/plan.adTotal).toFixed(1)+'%',
    rows:phase.segments.map((s,i)=>({
      ...s, name:s.name, id:key+'-'+i, task:tasks[i] || note,
      range:s.days===1 ? '第 '+s.start+' 天' : '第 '+s.start+'–'+s.end+' 天'
    }))
  }))
  return {
    stages, total:money(plan.adTotal),test:'',
    peak:Math.max(...stages.flatMap(d=>d.daily))
  }
}

function phaseLabel(d) {
  return `<button type="button" data-csp-phase="${d.key}" aria-pressed="${d.key==='live'}">
    <span>${d.name} <span>${d.days} 天</span></span><strong>${money(d.amount)}</strong>
    <span class="csp-share">${d.share}</span><span class="csp-avg">日均 ${money(d.avg)}</span>
  </button>`
}

// The canvas carries no type. Each hit area also contains a measured, flat
// silhouette for first paint, printing and machines without Canvas 2D.
function plot(d, peak) {
  const marks=d.ticks.map(day=>{
    const pos=(day-.5)*100/d.days
    return `<span style="left:${pos}%"><i>D${day}</i></span>`
  })
  return `<div class="csp-plot" data-csp-key="${d.key}" role="group" aria-label="${d.name}每日广告预算">
    <div class="csp-scale" aria-hidden="true"><span>${money(peak)}</span><span>${money(peak/2)}</span><span>$0</span></div>
    <div class="csp-dial">
      <canvas aria-hidden="true"></canvas>
      <div class="csp-pick">${d.rows.map(r=>`<button type="button" data-csp-pick="${r.id}" style="flex:${r.days}" aria-pressed="false"
        aria-label="${d.name}，${r.range}，日均 ${money(Math.round(r.avg))}，小计 ${money(r.amount)}，${r.task}">
        ${d.daily.slice(r.start-1,r.end).map(v=>`<i style="height:${90*v/peak}%"></i>`).join('')}
      </button>`).join('')}</div>
    </div>
    <div class="csp-marks" aria-hidden="true">${marks.join('')}</div>
  </div>`
}

function ledger(d) {
  const single=d.rows.every(r=>r.days===1)
  return `<article class="csp-ledger${single?' csp-single':''}" data-csp-key="${d.key}" aria-label="${d.name}投放安排">
    <div class="csp-detail"><b>日均 ${money(d.avg)}</b><span>${d.share}</span></div>
    <div class="csp-labels"><span>时段${single?'':'<i>与跟踪</i>'}</span>${single?'<span>日预算</span>':'<span>日均约</span><span>小计</span>'}<span>执行与跟踪</span></div>
    <div class="csp-rows">${d.rows.map(r=>`<button type="button" data-csp-pick="${r.id}" aria-pressed="false">
      <span>${single?r.range:`<b>${r.name}</b><span>${r.range}</span>`}</span>
      <span>${money(Math.round(r.avg))}</span>${single?'':`<span>${money(r.amount)}</span>`}<span>${r.task}</span>
    </button>`).join('')}</div>
  </article>`
}

export function markup(plan,def) {
  const {stages,total,test,peak}=calendar(plan)
  return `<div class="csp" style="--csp-cols:repeat(${stages.length},minmax(0,1fr))" data-csp-open="live">
    <div class="csp-head">
      <h2>逐日广告预算</h2>
      <div class="csp-controls">${targetButtons(plan)}${daysButtons(plan)}</div>
    </div>
    <div class="csp-phases" role="group" aria-label="选择投放阶段">${stages.map(phaseLabel).join('')}</div>
    <div class="csp-plots">${stages.map(d=>plot(d,peak)).join('')}</div>
    <div class="csp-book">${stages.map(ledger).join('')}</div>
  </div>`
}

// Each front face shares the same dollar scale and grows from the baseline.
function paint(sheet,p,selected){
  const {ctx:g,width:w,height:h,stage,faces,ridge}=sheet
  const n=stage.days, step=w/n
  const focus=stage.rows.find(r=>r.id===selected)
  g.clearRect(0,0,w,h)
  for(let i=0;i<n;i++){
    const shift=i/n*.16
    const q=fade(shift,.32+shift,p)
    const top=h-(h-ridge[i])*q,dy=h-top
    if(dy<.3)continue
    const active=focus&&i>=focus.start-1&&i<focus.end
    const x=i*step, width=Math.max(1,step-Math.min(3,step*.13))
    g.fillStyle=active?faces[i].active:faces[i].ink
    g.fillRect(x,top,width,dy)
    g.fillStyle=faces[i].bevel
    g.fillRect(x,top,width,dy)
    g.fillStyle=active?'#ff8156':'#a8c4ff'
    g.fillRect(x,top,width,Math.min(dy,2))
  }
}

// Front faces do not depend on the camera. Reuse their measured geometry
// and material until the size (or the plan itself) changes.
function measure(sheet,peak,ratio) {
  const {canvas,ctx,stage}=sheet
  const {width,height}=canvas.getBoundingClientRect()
  if(sheet.width===width && sheet.height===height && sheet.ratio===ratio)return
  Object.assign(sheet,{width,height,ratio})
  if(!ctx || !width || !height)return
  const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio))
  if(canvas.width!==w)canvas.width=w
  if(canvas.height!==h)canvas.height=h
  ctx.setTransform(w/width,0,0,h/height,0,0)
  const step=width/stage.days
  sheet.ridge=stage.daily.map(v=>height-height*.9*v/peak)
  sheet.faces=sheet.ridge.map((v,i)=>{
    const a=i*step
    const face=color=>{
      const ink=ctx.createLinearGradient(a,v,a,height)
      ink.addColorStop(0,color)
      ink.addColorStop(1,'#071f68')
      return ink
    }
    const bevel=ctx.createLinearGradient(a,v,a+step,v)
    bevel.addColorStop(0,'rgba(255,255,255,.24)')
    bevel.addColorStop(.04,'rgba(255,255,255,.03)')
    bevel.addColorStop(.91,'rgba(4,19,49,.08)')
    bevel.addColorStop(1,'rgba(4,19,49,.56)')
    return {bevel,ink:face('#0d3acd'),active:face('#416cf1')}
  })
}

export function mount(root,plan,api,def) {
  const el=root.querySelector('.csp')
  const {stages,peak}=calendar(plan)
  const sheets=stages.map((stage,index)=>{
    const canvas=el.querySelector(`.csp-plot[data-csp-key="${stage.key}"] canvas`)
    return {canvas,ctx:canvas.getContext('2d'),stage,index}
  })
  const phases=[...el.querySelectorAll('[data-csp-phase]')]
  const picks=[...el.querySelectorAll('[data-csp-pick]')]
  const memory='calendar-spend.'+(def?.id || 'spend')
  const choice=api.value?.(memory,null)
  let dirty=true, dead=false, prev=null, selected
  function choose(key,id) {
    const stage=stages.find(d=>d.key===key) || stages.at(-1)
    selected=stage.rows.find(r=>r.id===id)?.id || null
    el.dataset.cspOpen=stage.key
    for(const b of phases)b.setAttribute('aria-pressed',String(b.dataset.cspPhase===stage.key))
    for(const b of picks)b.setAttribute('aria-pressed',String(b.dataset.cspPick===selected))
    dirty=true
  }
  choose(choice?.key,choice?.id)
  function select(e) {
    const btn=e.target.closest('[data-csp-phase],[data-csp-pick]')
    if (!btn || dead) return
    const key=btn.dataset.cspPhase || btn.closest('[data-csp-key]').dataset.cspKey
    const id=btn.dataset.cspPick
    const phase=stages.find(d=>d.key===key)
    if(id)choose(key,id===selected ? null : id)
    else choose(key,phase.rows.reduce((a,b)=>b.avg>a.avg?b:a).id)
    api.remember?.(memory,{key,id:selected})
  }
  el.addEventListener('click',select,{signal:api.signal})
  function resize(){dirty=true}
  function frame(s){
    if(dead || api.signal?.aborted || !s.view)return
    const p=s.reduced||selected ? 1 : Math.min(.5,s.p)
    const x=s.reduced ? 0 : s.x||0, y=s.reduced ? 0 : s.y||0
    if(!dirty && prev && prev.p===p && prev.reduced===s.reduced)return
    if(dirty){
      const ratio=Math.min(2,globalThis.devicePixelRatio||1)
      for(const a of sheets)measure(a,peak,ratio)
    }
    for(const a of sheets){
      if(!a.ctx || !a.width || !a.height)continue
      paint(a,p,selected)
      if(dirty)a.canvas.classList.add('csp-ready')
    }
    prev={p,x,y,reduced:s.reduced}
    dirty=false
  }
  function dispose(){
    dead=true
    el.removeEventListener('click',select)
    for(const a of sheets){
      a.canvas.classList.remove('csp-ready')
      a.canvas.width=a.canvas.height=0
    }
  }
  return {frame,resize,dispose}
}
