import {data} from '../settings.js'
import {money} from '../model/finance.js'
export const channelRule='预算按项目分组展示，合并项可查看分项金额。'
const playbook=[
 [/前测/, '用同一受众测试不同卖点，筛选值得扩大的方向。','有效留资广告费、问卷反馈。'],
 [/预热/, '用主卖点引导订阅，按意向安排上线提醒。','有效订阅、单条留资广告费。'],
 [/上线/, '按订单转化表现调整素材与受众，跟踪首发转化。','有效订单、新增用户与广告回报。'],
 [/Google/, '按搜索意图拆分关键词，广告直达对应产品页。','实际搜索词、订单与每单广告费。'],
 [/Meta/, '对照场景与细节素材，按有效成交调整投放。','落地页访问、购买率与每单广告费。'],
 [/TikTok/, '以使用动作开场，比较不同短视频的引流质量。','有效观看、进站访问与成交。'],
 [/KOL|媒体|通稿|PR/, '向相关创作者和媒体提供试用素材与追踪链接。','发布记录、引荐访问与归因订单。'],
 [/联盟/, '为合作伙伴分配追踪链接，按有效成交结算。','去重订单、取消退款与佣金。'],
 [/SEO|GEO/, '围绕选购问题制作可检索的产品说明和对照内容。','收录、自然访问与有效引荐。'],
 [/社群|社媒|EDM/, '按用户意向发布使用演示与购买提醒。','链接点击、回访与归因订单。'],
 [/工具/, '按使用周期核对订阅工具与数据服务。','使用记录与服务凭据。'],
 [/抽奖/, '明确参与规则和获奖条件，记录奖品发放。','有效参与和发放凭据。'],
 [/线下/, '用现场试用和专属入口识别到场访客。','参与人数、扫码访问与后续成交。']
]
const shortName=name=>({'媒体与KOL合作':'媒体合作','媒体与 KOL 合作':'媒体合作','PR TIMES 通稿':'通稿','其他营销工具':'营销工具','KOL与媒体':'媒体合作','KOL与PR':'媒体合作','EDM与社媒社区':'用户运营'})[name]||name
export function actionPlan(p){
 const entries=p.budget.map(r=>({name:r.name,amount:Number(r.amount),detail:data.uses?.[r.name]}))
 const total=entries.reduce((t,r)=>t+r.amount,0)
 const groups=entries.map(row=>[row])
 for(const [left,right] of [['KOL','PR'],['KOL','媒体'],['EDM','社媒社区']]){
   if(groups.length<=7)break
   const a=groups.findIndex(g=>g[0].name===left),b=groups.findIndex(g=>g[0].name===right)
   if(a<0||b<0)continue
   groups[a].push(...groups[b]);groups.splice(b,1)
 }
 while(groups.length>7){
   // Join adjacent smaller lines to retain the allocation order.
   const cost=g=>g.reduce((t,r)=>t+r.amount,0)
   const sums=groups.slice(1).map((g,i)=>cost(g)+cost(groups[i]))
   const pos=sums.indexOf(Math.min(...sums))
   groups.splice(pos,2,groups[pos].concat(groups[pos+1]))
 }
 const steps=groups.map((group,i)=>{
   const budget=group.reduce((t,r)=>t+r.amount,0)
   const fact=group.map(r=>r.name+' '+money(r.amount)).join(' · ')
   const name=group.length===1?group[0].name:group.map(r=>r.name.split(' ')[0]).join('与')
   const share=total?(budget*100/total).toFixed(1)+'%':'—'
   const [,how,measure]=playbook.find(([re])=>re.test(name))||[null,'按渠道核对实际支出与预算差额。','付款记录、渠道报表与订单归因。']
   return {name:shortName(name),budget,share,period:data.market,budgetLabel:'分项预算',result:share,fact,how:group.map(r=>r.detail).filter(Boolean).join(" ")||how,measure}
 })
 if(steps.length<7)steps.unshift({name:'预算总览',budget:total,period:data.market,budgetLabel:'营销预算合计',result:'100%',share:'100%',
  fact:'共 '+groups.length+' 项，以下分项计入本合计。',how:'按投放阶段检查支出和进度。',measure:'核对预算合计与分项金额。'})
 const bars=steps.filter(r=>r.name!=='预算总览').map(r=>r.budget)
 const peak=Math.max(...bars,1)
 return steps.map(r=>({...r,numbers:bars.map(x=>x/peak)}))
}
