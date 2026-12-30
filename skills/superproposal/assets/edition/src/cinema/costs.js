import {money, num} from '../model/finance.js'
import {clamp, known, source, targetButtons, on} from '../core/ui.js'

const pct = value => num(value)+'%'

function statement(plan) {
  const {marketing, target, pretest, budget, ads, alloc} = plan
  const uses=Object.fromEntries(budget.map(b=>[b.key,[b.note,b.detail]]))
  const items=budget.map(b=>({
    key:b.key, name:b.name, amount:b.amount, value:money(b.amount),
    share:pct(100*b.amount/marketing), rate:pct(b.pct), uses:uses[b.key]??[b.note,'']
  })).sort((a,b)=>b.amount-a.amount)
  return {
    items, target:money(target), value:money(marketing), rate:pct(100*marketing/target),
    test:money(plan.adTotal), gross:money(marketing-plan.adTotal)
  }
}

function detail(item) {
  return `<div class="cost-focus"><b>${item.name}</b><strong>${item.value}</strong></div>
    <div class="cost-purpose"><p>${item.uses[0]}</p><p>${item.uses[1]}</p></div>`
}

export function markup(plan) {
  const d=statement(plan)
  const peak=d.items[0].amount
  return `<div class="cost-stage">
    <div class="cost-hero">
      <div class="cost-title"><h2>营销预算</h2><strong>${d.value}</strong></div>
      <div class="cost-basis">按渠道反推 · 占目标<b>${d.rate}</b></div>
      ${targetButtons(plan)}
    </div>
    <div class="cost-list" style="--lines:${d.items.length}" role="group" aria-label="推广预算按金额从高到低排列，选择查看用途">
      <div class="cost-line cost-label"><span>支出项目</span><span>按金额降序排列 ↓</span><span>金额（美元）</span><span>占营销预算</span><span>占销售目标</span></div>
      ${d.items.map((item,i)=>`<button type="button" class="cost-line cost-entry" data-cost-row="${i}" aria-pressed="${i===0}"
          aria-label="${item.name}，${item.value}，占营销预算 ${item.share}，占销售目标 ${item.rate}，查看用途">
        <span class="cost-name"><small>${String(i+1).padStart(2,'0')}</small>${item.name}</span>
        <span class="cost-plot" aria-hidden="true"><span class="cost-bar" style="width:${item.amount/peak*100}%"></span></span>
        <b>${item.value}</b><span>${item.share}</span><span>${item.rate}</span>
      </button>`).join('')}
    </div>
    <div class="cost-foot">
      <div class="cost-detail" aria-live="polite" aria-atomic="true">${detail(d.items[0])}</div>
      <div class="cost-extra"><span>媒体投放 <b>${d.test}</b></span><span>其他支出 <b>${d.gross}</b></span></div>
    </div>
    <div class="cost-fees">${source('research/economics.html?goal='+plan.target+'&trial='+plan.days+'#acquisition','渠道测算依据')}<span>投放假设待实测 · 商务费用另议</span>
      <a class="source-link" href="#platform">海外营销实绩 ↗</a></div>
  </div>`
}

// Keep the chosen expense across plan changes, even if its rank changes.
const chosen=new WeakMap()
export function mount(root,plan,api) {
  const {items}=statement(plan)
  const rows=[...root.querySelectorAll('[data-cost-row]')]
  const bars=rows.map(row=>row.querySelector('.cost-bar'))
  const info=root.querySelector('.cost-detail')
  const stage=root.querySelector('.cost-stage')
  const owner=root.closest('main')||root
  const {signal}=api
  let selected=0
  function select(i){
    if(selected===i)return
    rows[selected].setAttribute('aria-pressed','false')
    rows[i].setAttribute('aria-pressed','true')
    selected=i
    chosen.set(owner,items[i].key)
    info.innerHTML=detail(items[i])
  }
  select(Math.max(0,items.findIndex(item=>item.key===chosen.get(owner))))
  rows.forEach((row,i)=>{
    on(row,'click',()=>select(i),signal)
    on(row,'focus',()=>select(i),signal)
    on(row,'pointermove',e=>{
      if(e.pointerType==='mouse'&&(e.movementX||e.movementY))select(i)
    },signal)
  })

  // The common baseline and final widths are fixed in the markup. Only the
  // prisms unfold. A paused scroll still completes the reveal in half a second.
  let elapsed=0,light=null
  function frame({view,reduced,dt=.016,x=0,p=0,mobile}){
    if(!view){elapsed=0;return}
    stage.classList.toggle('cost-quiet',reduced)
    if(elapsed<.52){
      elapsed=reduced ? .52 : Math.min(.52,elapsed+dt)
      bars.forEach((bar,i)=>{
        const t=clamp((elapsed-i*.021)/.38)
        bar.style.transform=t===1?'none':`scaleX(${1-.93*(1-t)**3})`
      })
    }
    const next=reduced?50:Math.round(22+56*p+(mobile?0:12*x))
    if(light!==next){
      light=next
      stage.style.setProperty('--co-light',next+'%')
    }
  }
  return {frame}
}
