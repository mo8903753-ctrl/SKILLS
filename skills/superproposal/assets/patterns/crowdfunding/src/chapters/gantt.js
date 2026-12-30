import {fade,lerp} from '../core/ui.js'
import {makePlan, money, num} from '../model/finance.js'

const launch='DATE_SLOT', shipment='DATE_SLOT'
const md=d=>d.slice(5).replace('-','.')
const delta=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
const plus=(d,n)=>new Date(Date.parse(d)+86400000*n).toJSON().slice(0,10)
const range=(a,b)=>md(a)+'–'+md(b)

function schedule(p){ return patternInput("chapters/gantt.schedule", arguments[0]) }

function columns(p,s){
  const list=p.gantt(launch)
  while(list.at(-1).to<shipment){
    const from=plus(list.at(-1).to,1)
    list.push({from,to:plus(from,6),label:Number(from.slice(5,7))+'待填'+Math.ceil(+from.slice(-2)/7)+'待填'})
  }
  const daily=[...p.ads.test.daily,...p.ads.pre.daily,...p.ads.live.daily]
  return list.map(({from,to,label})=>{
    const middle=plus(from,3)
    const phase=middle<s.pre.from?'待填':middle<launch?'待填':middle<s.orders.from?'待填':'待填'
    const [month,week]=label.split('待填')
    const offset=delta(from,s.test.from)
    const spend=daily.slice(Math.max(0,offset),Math.max(0,offset+7)).reduce((a,b)=>a+b,0)
    const milestone=s.highlights.find(m=>from<=m.date&&m.date<=to)
    return {from,to,phase,milestone,month:month+'待填',week:week.replaceAll(' ',''),spend}
  })
}

function groups(cols,key){
  let html=''
  for(let i=0,j;i<cols.length;i=j){
    j=i+1
    while(j<cols.length && cols[j][key]===cols[i][key]) j++
    html+='<th scope="colgroup" colspan="'+(j-i)+'"><span>'+cols[i][key]+'</span></th>'
  }
  return html
}

function tasks(p,s){
  const {start,shoot,build,test,pre,second,third,last,short,long,orders,production,count}=s
  const span=(name,a,b,extension=false)=>({name,a,b,extension})
  const mark=(name,a)=>({name,a,b:a,point:true})
  const live=name=>span(name,launch,plus(long,-1),true)
  return [
    ['待填',
      span('待填',start.from,start.to),
      span('待填',shoot.from,shoot.to),
      span('待填'+count+'待填',start.from,start.to)],
    ['待填',
      span('待填',start.from,shoot.to),
      span('待填',shoot.from,build.to),
      span('待填',shoot.from,build.to),
      span('待填',build.from,test.to),
      span('待填',build.from,build.to),
      span('待填',build.from,build.to),
      mark('待填',test.from),
      span('待填',test.from,test.to),
      span('待填',test.from,test.to),
      span('待填'+count+'待填','DATE_SLOT','DATE_SLOT')],
    ['待填',
      mark('待填',pre.from),
      span('待填',pre.from,last.to),
      span('待填',pre.from,last.to),
      span('待填',pre.from,last.to),
      span('待填',pre.from,last.to),
      span('待填',pre.from,last.to),
      span('待填',test.from,third.to),
      span('待填',second.from,last.to),
      span('待填',plus(launch,-7),last.to),
      span('待填',last.from,last.to)],
    ['待填',
      mark('待填',launch),
      span('待填',launch,plus(launch,2)),
      span('待填',launch,plus(launch,2)),
      span('待填','DATE_SLOT',plus(long,-1)),
      live('待填'),
      live('待填'),
      live('待填'),
      live('待填'),
      span('待填',plus(short,-4),plus(short,-1)),
      mark('待填',short),
      span('待填',plus(long,-4),plus(long,-1),true),
      mark('待填',long)],
    ['待填'+p.days+'待填',
      span('待填',orders.from,orders.to),
      span('待填',production.from,production.to),
      span('待填',plus(production.to,1),plus(shipment,-1)),
      mark('待填',shipment)]
  ]
}

function cell(row,c,i,short){
  const attr='data-ksg-col="'+i+'"'
  const rule=c.milestone?'--ksg-day:'+(delta(c.milestone.date,c.from)+.5)*100/7+'%;':''
  if(row.a>c.to || row.b<c.from) return rule?`<td ${attr} style="${rule}"></td>`:`<td ${attr}></td>`
  const x=Math.max(0,delta(row.a,c.from)), y=Math.min(7,delta(row.b,c.from)+1)
  const label=row.name+' · '+(row.point?md(row.a):range(plus(c.from,x),plus(c.from,y-1)))
  if(row.point) return `<td ${attr} class="ksg-point" aria-label="${label}" style="${rule}--ksg-x:${(x+.5)*100/7}%">◆</td>`
  const cut=row.extension?Math.max(x,Math.min(y,delta(short,c.from))):y
  const paint=[]
  for(const [a,b,fill] of [[x,cut,'solid'],[cut,y,'stripe']]){
    if(b>a) paint.push(`var(--ksg-${fill}) ${a===0?0:a*100/(7-b+a)}% center / ${(b-a)*100/7}% 12px no-repeat`)
  }
  return `<td ${attr} aria-label="${label}" style="${rule}background:${paint.join(',')}"></td>`
}

export function gantt(plan){
  const s=schedule(plan), cols=columns(plan,s)
  const body=tasks(plan,s).map(([group,...rows])=>`
    <tbody><tr class="ksg-group"><th colspan="${cols.length+1}" scope="rowgroup"><span>${group}</span></th></tr>
    ${rows.map(row=>`<tr${row.point&&s.highlights.some(m=>m.date===row.a)?' class="ksg-milestone"':''}><th scope="row">${row.name}<small>${row.point?md(row.a):range(row.a,row.b)}</small></th>
    ${cols.map((c,i)=>cell(row,c,i,s.short)).join('')}</tr>`).join('')}</tbody>`).join('')
  return `<div class="ksg-chart">
    <div class="ksg-lead">
      ${s.highlights.map((m,i)=>`<button type="button" data-ribbon="${i}待填${m.name}待填"><time datetime="${m.date}">${md(m.date)}</time><span>${m.name}</span><i>↘</i></button>`).join('')}
    </div>
    <div class="ksg-brief">
      <p>待填${s.count}待填${s.samples}。</p>
      <p>待填${md(s.orders.from)}待填${md(shipment)}待填</p>
    </div>
    <div class="ksg-tools"><div role="status" aria-atomic="true"></div>
      <div><button type="button" aria-label="待填">←</button><button type="button" aria-label="待填">→</button></div>
    </div>
    <div class="ksg-scroll" data-lenis-prevent-horizontal tabindex="0" role="region" aria-label="待填">
    <table aria-label="YEAR_SLOT 待填" style="--ksg-width:${cols.length*49}px">
      <colgroup><col class="ksg-first"><col span="${cols.length}"></colgroup>
      <thead><tr><th rowspan="3" scope="col">待填<small>YEAR_SLOT · PT</small></th>${groups(cols,'phase')}</tr>
      <tr>${groups(cols,'month')}</tr><tr>${cols.map((c,i)=>`<th scope="col" data-ksg-col="${i}" ${c.milestone?'class="ksg-flag"':''} data-spend="${money(c.spend)}" data-range="${range(c.from,c.to)}">${c.week}<small>${md(c.from)}</small></th>`).join('')}</tr></thead>
      ${body}
    </table></div>
    <div class="ksg-key"><span><i></i>待填</span><span><i></i>待填</span><span>待填</span></div>
    <p class="ksg-note">待填${plan.days}待填</p>
  </div>`
}

export function mountGantt(root,plan,api){
  const box=root.querySelector('.ksg-chart')
  if(!box) return
  const viewport=box.querySelector('.ksg-scroll'), status=box.querySelector('[role=status]')
  const [prev,next]=box.querySelectorAll('.ksg-tools button')
  const headers=[...box.querySelectorAll('[data-range]')]
  const options={signal:api.signal}
  const corner=box.querySelector('[rowspan]')
  let index=-1
  function select(n,reveal=false){
    if(!Number.isFinite(n)) return
    n=Math.min(headers.length-1,Math.max(0,Math.trunc(n)))
    const h=headers[n]
    if(n!==index){
      box.querySelectorAll('.ksg-active').forEach(el=>el.classList.remove('ksg-active'))
      box.querySelectorAll('[data-ksg-col="'+n+'"]').forEach(el=>el.classList.add('ksg-active'))
      index=n

      prev.setAttribute('aria-disabled',String(n===0))
      next.setAttribute('aria-disabled',String(n===headers.length-1))
      status.innerHTML=`<b>${h.dataset.range}</b> <span>${plan.days}待填<strong>${h.dataset.spend}</strong></span>`
    }
    if(reveal){

      const rect=h.getBoundingClientRect()
      const left=corner.getBoundingClientRect().right
      const right=viewport.getBoundingClientRect().left+viewport.clientLeft+viewport.clientWidth
      if(rect.left<left) viewport.scrollLeft-=Math.ceil(left-rect.left)
      else if(rect.right>right) viewport.scrollLeft+=Math.ceil(rect.right-right)
    }
  }

  viewport.addEventListener('click',e=>{
    const col=e.target.closest('[data-ksg-col]')
    if(col) select(+col.dataset.ksgCol)
  },options)
  box.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||
      !['ArrowLeft','ArrowRight'].includes(e.key)) return

    const control=e.target
    if(control!==viewport && control!==prev && control!==next) return
    const r=control.getBoundingClientRect()
    const x=r.left+r.width/2, y=r.top+r.height/2
    if(!r.width || !r.height || x<0 || x>=window.innerWidth || y<0 || y>=window.innerHeight ||
      !control.contains(document.elementFromPoint(x,y))) return
    e.preventDefault()
    e.stopPropagation()
    select(index+(e.key==='ArrowRight'?1:-1),true)
  },options)
  prev.addEventListener('click',()=>index>0 && select(index-1,true),options)
  next.addEventListener('click',()=>index<headers.length-1 && select(index+1,true),options)
  select(0)
  const bars=[...box.querySelectorAll('[data-ribbon]')]
  const flagged=headers.filter(el=>el.classList.contains('ksg-flag'))
  bars.forEach((bar,i)=>bar.addEventListener('click',()=>{
    select(headers.indexOf(flagged[i]),true)
    bars.forEach(b=>b.setAttribute('aria-pressed',String(b===bar)))
    flagged[i]?.animate?.([{boxShadow:'inset 0 0 0 50px #ff8249'},{boxShadow:'inset 0 -4px #ff804e'}],{duration:720})
  },options))

  let deck=null,cached=null,seeds=[]
  const clock=()=>Array.from(document.querySelectorAll('#weeks .kc-tabs button'))
  const clear=()=>{
    deck?.remove();deck=null;cached=null
    for(const pin of seeds)pin.style.visibility=''
    seeds=[]
    for(const bar of bars)bar.style.removeProperty('visibility')
  }
  api.signal.addEventListener('abort',clear,{once:true})
  function sync(s){
    if(!s.view||s.reduced||s.top<=0||s.top>=s.h){if(deck)clear();return}
    const {w,h}=s
    const k=1-s.top/h
    if(!deck){
      deck=document.createElement('div')
      deck.className='date-transfer';deck.setAttribute('aria-hidden','true')
      deck.innerHTML=bars.map(b=>'<div>'+b.innerHTML+'</div>').join('')
      document.body.append(deck)
      seeds=clock()
      for(const pin of seeds)pin.style.visibility='hidden'
      for(const bar of bars)bar.style.visibility='hidden'
    }
    if(!cached||w!==cached.w||h!==cached.h){
      cached={w,h,goals:bars.map((bar,i)=>{
        const r=bar.getBoundingClientRect(),time=bar.querySelector('time')
        const f=parseFloat(getComputedStyle(time).fontSize)
        const before=seeds[i]?.getBoundingClientRect()
        const seed=before?.width?{x:before.x,y:before.y+h-s.top,w:before.width,h:before.height,font:parseFloat(getComputedStyle(seeds[i].firstElementChild).fontSize)}:
          {x:w*(.1+.3*i),y:h*.19,w:w*.23,h:h*.05,font:h*.024}
        return {seed,x:r.left,y:r.top-s.top,width:r.width,height:r.height,font:f,color:getComputedStyle(bar).backgroundColor,ink:getComputedStyle(bar).color}
      })}
    }
    const band=Math.min(h*.244,w*.34)
    deck.style.opacity='1'
    deck.style.setProperty('--veil',String(fade(.055,.40,k)*(1-fade(.65,.94,k))))
    cached.goals.forEach((goal,i)=>{
      const row=deck.children[i],x=i-1,{seed}=goal
      const rise=fade(.01,.325,k),spread=fade(.225+i*.016,.44+i*.016,k)
      const shrink=fade(.56,.765,k),fold=fade(.59,.964,k)
      const width=lerp(lerp(seed.w,w,spread),goal.width,shrink)
      const height=lerp(lerp(seed.h,band,rise),goal.height,fold)
      const cx=lerp(seed.x+seed.w/2,w/2,spread)
      const cy=lerp(seed.y+seed.h/2-k*h*(1-rise),h*.53+x*band,rise)

      const left=lerp(cx-lerp(seed.w,w,spread)/2,goal.x,shrink)
      const top=lerp(cy-height/2,goal.y+s.top,fade(.753,.984,k))
      const openingSize=Math.min(width*.27,lerp(seed.font,band*.67,fade(.02,.46,k)))
      const size=lerp(openingSize,goal.font,fade(.51,.73,k))
      row.classList.toggle('date-docked',w<=h&&k>.724)
      row.style.cssText='width:'+width+'px;height:'+height+'px;background:'+goal.color+';color:'+goal.ink+
       ';transform:translate3d('+left+'px,'+top+'px,0);--spread:'+spread+
       ';--n:'+size+'px;--clip:'+fold+
       ';--label:'+(1-fade(.0,.11,k)+fade(.36,.455,k)-(w<=h?fade(.59,.7,k)-fade(.735,.85,k):0))+';--unfold:'+fade(.22,.48,k)
    })
  }
  return {readWeek:()=>index,goWeek:n=>select(n,true),frame:sync,resize(){cached=null},dispose:clear}

}

export function weekly(plan){
  const s=schedule(plan)
  const short=plan.days===30
  const details=[
    '待填'+s.samples+'。',
    '待填',
    '待填',
    '待填'+s.count+'待填',
    '待填'+money(plan.preAds)+'待填'+money(plan.cpl)+'待填',
    '待填',
    '待填',
    '待填'+num(plan.leads)+'待填'+plan.prePct+'待填'+num(plan.normalOrders)+'待填'+num(plan.depositors)+'待填'+plan.deposits[0].buyPct+'待填'+num(plan.secretOrders)+'待填'+num(plan.preOrders)+'待填',
    '待填'+money(plan.funding[0].amount)+'待填'+money(plan.first48)+'待填'+money(plan.first72)+'待填',
    '待填',
    ...short?[]:[
      '待填',
      '待填'
    ],
    '待填',
    '待填'+md(plus(s.orders.from,-4))+'待填'+md(plus(s.orders.from,-1))+'待填'+money(plan.ads.live.segments.at(-1).avg)+'待填'+money(plan.last72)+'待填'+md(s.orders.from)+'待填',
    '待填',
    '待填'
  ]
  const actions=[
    '待填',
    '待填',
    '待填',
    '',
    '待填',
    '待填',
    '待填',
    '待填'
  ]
  let n=0
  const phases=[...new Set(s.weeks.map(w=>w.phase))]
  return `<div class="ksg-timeline"><p class="ksg-note">待填</p>
  <div class="ksg-axis">${phases.map((phase,k)=>`
    <div class="ksg-phase ksg-phase${k}"><b>${phase}</b></div>
    ${s.weeks.filter(w=>w.phase===phase).map(w=>{
      const i=n++
      return `<div class="ksg-week ${i%2?'ksg-right':'ksg-left'}">
        <i aria-hidden="true"></i><div>
          <div class="ksg-date">${range(w.from,w.to)} <span>待填${w.week}待填${w.end-w.start+1}待填</span></div>
          <p>${actions[i]??w.action}${details[i]}</p>
          ${w.spend?`<div class="ksg-values"><span>${w.phase==='待填'?'待填':'待填'} ${money(w.spend)}</span>${w.amount?'<span>待填'+money(w.amount)+'</span>':''}</div>`:''}
        </div></div>`
    }).join('')}`).join('')}
    <div class="ksg-phase ksg-phase3"><b>待填</b></div>
  </div></div>`
}
