import {money} from '../model/finance.js'
import {fade,on} from '../core/ui.js'
export function markup(plan){
  const stages=[['pre',plan.earlyLabel],['live',plan.lateLabel]]
  const tips=[['测试不同场景和卖点。','承接品牌与品类查询。'],['按受众复核转化。','根据真实成交调整关键词。']]
  return `<div class="chx"><div class="chx-bills">
   <header><b>04 / 传播与获客</b><h2>广告平台分配</h2></header>
   ${stages.map(([key,label],k)=>`<section class="chx-bill">
      <h3>${label}<strong>${money(k?plan.liveAds:plan.preAds)}</strong></h3>
      ${plan.platforms[key].map((r,i)=>`<div class="chx-line"><b>${r.name}</b><span>${tips[k][i]}</span><strong>${money(r.amount)}</strong></div>`).join('')}
   </section>`).join('')}
   </div><section class="chx-chart">
    <h3>两阶段广告合计 <strong>${money(plan.preAds+plan.liveAds)}</strong></h3>
    <div class="chx-split">${plan.platforms.pre.map((v,i)=>{
      const total=v.amount+plan.platforms.live[i].amount
      return `<div class="chx-metric"><span>${v.name}</span><strong>${Math.round(total*100/(plan.preAds+plan.liveAds))}%</strong><p>${money(total)}</p></div>`
    }).join('')}</div>
    <div class="chx-bank" aria-hidden="true">${Array.from({length:10},(_,i)=>`<i class="${i>=Math.round((plan.platforms.pre[0].amount+plan.platforms.live[0].amount)*10/(plan.preAds+plan.liveAds))?'search':'social'}"></i>`).join('')}</div>
    <div class="chx-legend"><b>社交广告 · 约数</b><b>Google　搜索获客</b></div>
   </section></div>`
}
export function mount(root,plan,api){
 const bars=[...root.querySelectorAll('.chx-bank i')],stage=root.querySelector('.chx-bank')
 return {frame(s){
  if(!s.view)return
  const k=s.reduced?1:fade(-.23,.58,s.p-s.top/s.h*.25)
  stage.style.transform='perspective(1400px) rotateX('+(s.reduced?0:9+s.y*6)+'deg) rotateY('+(s.reduced?0:s.x*8-8*(1-k))+'deg)'
  bars.forEach((bar,i)=>{const rise=s.reduced?1:fade(-.12+i*.046,.48+i*.046,k)
    bar.style.transform='translate3d(0,'+(1-rise)*112+'%,'+((1-rise)*-64)+'px) rotateX('+((1-rise)*78)+'deg)'})
 }}
}
