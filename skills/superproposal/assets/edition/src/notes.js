import {chapters} from './core/ui.js'
import {data,optionName} from './settings.js'
import {money,num} from './model/finance.js'
export function notesFor(items,p){
 const values={project:data.product,market:data.market,target:money(p.target),orders:num(p.orders),aov:money(p.aov),marketing:money(p.marketing),ads:money(p.adTotal),rate:num(p.rate*100)+'%',period:p.period,variant:optionName(p.days),weeks:p.weeks.length}
 const defaultNotes={
  cover:'我们建议在 {market} 推出 {project}。本次{period}目标为 {target}。',
  overview:'按 {aov} 的加权客单价，目标对应 {orders} 笔订单。{variant}',
  operations:'从用户第一次接触产品到最终购买，依次看各渠道的任务。点一下看近景，再点一次看具体执行。',
  budget:'营销预算 {marketing}，占目标的 {rate}，广告投放 {ads}。',
  orders:p.sources.map(v=>v.name+' '+num(v.orders)+' 单').join('，')+'。',
  expenses:p.budget.map(v=>v.name+' '+money(v.amount)).join('，')+'。',
  gantt:'计划覆盖 {weeks} 个执行周。按表内节点检查交付和责任分工。',
  wall:'按主题筛选素材，点开大图可以查看创意依据。',
  end:'建议双方先确认首发组合、启动时间和素材交付安排。'
 }
 return items.map(({id,name,ch})=>{
   const raw=data.notes[id]||defaultNotes[id]||p.blocks[id]?.rows.map(r=>r[1]).join(' ')||(data.demo?'内部校准 · '+name:'')
   if(!raw)throw Error('缺少讲稿 '+id)
   const text=raw.replace(/\{(\w+)\}/g,(_,k)=>{if(!(k in values))throw Error('未知讲稿变量 '+k);return values[k]})
   return {id,ch:chapters[ch],title:name,text,cues:[name],sec:Math.max(8,Math.ceil(text.length/5))}
 })
}
