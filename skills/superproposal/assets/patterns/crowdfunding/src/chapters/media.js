import {money} from '../model/finance.js'
import {targetButtons, daysButtons} from '../core/ui.js'

const head = (p, name, title, note, controls='') => `
  <div class="pm-head">
    <div class="pm-meta"><strong>待填${name}</strong>
      <span>待填${money(p.target)}待填${p.days}待填</span>${controls}</div>
    <div><h2>04. ${title}</h2><p>${note}</p></div>
  </div>`
const stages = patternInput("chapters/media.stages")
const tasks = patternInput("chapters/media.tasks")
const range = s => s.days===1 ? '待填'+s.start+'待填' : '待填'+s.start+'–'+s.end+'待填'
const detail = s => `<span>${range(s)}</span><span>待填${money(s.amount)}</span><span>待填${money(s.avg)}</span>`

function chart(p,key) {
  const {segments,days,amount}=p.ads[key]
  const [name,unit,note]=stages[key]
  const peak=Math.max(...segments.map(s=>s.avg))
  const initial=segments.findIndex(s=>s.avg===peak)
  const share=key==='test'?'待填':'待填'+p.budget.find(b=>b.key===key).pct.toFixed(2)+'%'
  return `<figure class="pm-chart pm-${key}" data-pm-stage="${key}">
    <figcaption><h3>${name} · ${days}待填</h3><strong>${money(amount)}</strong><span>${share}</span><p>${note}</p></figcaption>
    <div class="pm-axis"><div class="pm-line"><span>${unit}待填</span>
      <output aria-live="polite">${detail(segments[initial])}</output></div>
      <div class="pm-bars" role="group" aria-label="${name}${unit}">
      ${segments.map((s,i)=>`<button type="button" data-pm-node="${i}" aria-pressed="${i===initial}"
          aria-label="${name}，${range(s)}待填${money(s.amount)}待填${money(s.avg)}">
          <span>${s.name}</span><b style="--pm-size:${s.avg/peak*100}%"><em>${money(s.avg)}</em></b>
        </button>`).join('')}
      </div>
      <p class="pm-task"><span>待填</span> <strong>${tasks[key][initial] || note}</strong></p>
    </div></figure>`
}

export function spend(p) {
  return `<div class="pm-page pm-spend" >
    ${head(p,'待填','待填',
      `待填${money(p.preAds+p.liveAds)}待填${money(p.pretest)}待填`,
      `<div class="pm-controls">${targetButtons(p)}${daysButtons(p)}</div>`)}
    ${Object.keys(stages).map(k=>chart(p,k)).join('')}</div>`
}

const segmentBar=items=>`<div class="pm-strip" aria-hidden="true">${items.map(r=>`<b style="width:${r.pct}%;${r.pct ? "" : "display:none"}">${r.pct}%</b>`).join('')}</div>`
function channelList(rows,actions) {
  return segmentBar(rows)+`<div class="pm-list">${rows.map((r,i)=>`<div><span>${r.name}${actions?.[i]?`<small>${actions[i]}</small>`:""}</span><span>${r.pct}%</span><b>${money(r.amount)}</b></div>`).join('')}</div>`
}
function donut(p,key) {
  const rows=p.platforms[key]
  return `<figure class="pm-ring"><figcaption>${stages[key][0]} · ${p.ads[key].days}待填<strong>${money(p.ads[key].amount)}</strong></figcaption>
    <div class="pm-wheel" aria-hidden="true">
      <svg viewBox="0 0 120 120" fill="none" stroke-width="22">
        <circle cx="60" cy="60" r="48" stroke="var(--pm-blue)" pathLength="100" stroke-dasharray="${rows[0].pct} 100" transform="rotate(${-90+rows[1].pct*1.8} 60 60)"/>
        <circle cx="60" cy="60" r="48" stroke="var(--pm-orange)" pathLength="100" stroke-dasharray="${rows[1].pct} 100" transform="rotate(${-90-rows[1].pct*1.8} 60 60)"/>
      </svg><b>${rows[0].pct}%</b><span>${rows[1].pct}%</span>
    </div><div class="pm-list">${rows.map(r=>`<div><span>${r.name}</span><span>${r.pct}%</span><b>${money(r.amount)}</b></div>`).join('')}</div></figure>`
}
export function allocation(p) { return patternInput("chapters/media.allocation", arguments[0]) }

const tiers=[
  ['待填','待填'],
  ['Advantage+','待填'],
  ['待填','待填'],
  ['待填','待填'],
  ['待填','待填'],
  ['待填','待填']
]
export function audiences(p) {
  return `<div class="pm-page pm-audiences">
    ${head(p,'待填','待填','待填')}
    <div class="pm-grid">${tiers.map(([name,text],i)=>`<div><span>0${i+1}</span><h3>${name}</h3><p>${text}</p></div>`).join('')}</div>
    <div class="pm-split"><h3>待填</h3><div class="pm-follow">
    <p><b>待填</b>待填${money(p.pretest)}待填</p>
    <p><b>待填</b>待填${p.leads.toLocaleString('en-US')}待填${p.depositors.toLocaleString('en-US')}待填</p>
    </div></div>
    <div class="pm-split"><h3>待填</h3><div class="pm-follow">
      <p><b>待填</b>待填</p>
      <p><b>待填</b>待填</p>
      <p><b>待填</b>待填</p>
    </div></div>
    <div class="pm-split"><h3>待填</h3>
    <div class="pm-follow"><p><b>待填</b>待填</p>
    <p><b>待填</b>待填</p></div></div></div>`
}

export function benchmark(p) {
  const {paid,cost,rows} = patternInput('chapters/media.benchmark',p)
  return `<div class="pm-page pm-benchmark">
    ${head(p,'待填','待填<span>待填</span><span>待填</span>','待填')}
    <div class="pm-split pm-metrics">
      <div><h3>待填</h3><strong class="pm-total">${cost}<small>待填</small></strong>
        <p>待填${money(p.preAds)}待填${p.depositors.toLocaleString('en-US')}待填</p></div>
      <div><h3>待填</h3><strong class="pm-total">${p.roas.toFixed(3)}×</strong>
        <p>待填${money(paid)}待填${money(p.liveAds)}。</p></div>
    </div>
    <table class="pm-table"><thead><tr>${['待填','待填','待填','待填'].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([label,base,warn,action])=>`<tr><th scope="row">${label}</th><td>${base}</td><td>${warn}</td><td>${action}</td></tr>`).join('')}</tbody></table>
    </div>`
}

export function mountMedia(root,plan,api) {
  const controller=new AbortController()
  let observer
  const dispose=()=>{
    controller.abort()
    observer?.disconnect()
  }
  const opts={signal:controller.signal}
  if(api?.signal?.aborted) dispose()
  else api?.signal?.addEventListener('abort',dispose,opts)
  for(const chart of root.querySelectorAll('[data-pm-stage]')){
    const items=plan.ads[chart.dataset.pmStage].segments
    const buttons=[...chart.querySelectorAll('[data-pm-node]')]
    const out=chart.querySelector('output')
    const task=chart.querySelector('.pm-task strong')
    const stage=chart.dataset.pmStage
    const pick=i=>{
      if(buttons[i].getAttribute('aria-pressed')==='true')return
      buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)))
      out.innerHTML=detail(items[i])
      if(task)task.textContent=tasks[stage][i] || stages[stage][2]
    }
    buttons.forEach((b,i)=>{

      b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))pick(i)},opts)
      b.addEventListener('click',()=>pick(i),opts)
    })
  }

  return {dispose,frame(){},resize(){}}
}
