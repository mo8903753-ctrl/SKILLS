import assert from 'node:assert/strict'
import fs from 'node:fs'
import {goals,options,data} from '../src/settings.js'
import {getReport,markupFor} from '../src/report.js'
import {makePlan} from '../src/model/finance.js'
import {notesFor} from '../src/notes.js'
import {pagesIndex} from '../src/core/ui.js'
const bad=/NaN|undefined|Infinity|产品成本|利润|毛利|盈亏|保本|物料成本|成本估算|单套贡献|\bBOM\b|预热邮箱数/
const refs=new Set()
for(const goal of goals)for(const v of options){
 const p=makePlan(goal,v),q=getReport(p),items=pagesIndex(q),notes=notesFor(items,p),html=markupFor(q,p)
 const sum=(rows,k,t)=>assert(Math.abs(t-rows.reduce((a,b)=>a+b[k],0))<.011,k+': '+t)
 sum(p.sources,'orders',p.orders);sum(p.chartSources,'orders',p.orders);sum(p.chartSources,'amount',goal)
 sum(p.budget,'amount',p.marketing);sum(p.stages,'amount',p.adTotal);sum(p.weeks,'spend',p.adTotal);sum(p.rewards,'qty',p.orders)
 assert.equal(items.length,notes.length)
 assert(Math.abs(p.paidSales/(p.crowd?p.liveAds:p.adTotal)-p.roas)<.0051)
 assert(!('internal' in p))
 assert(!html.includes('%%'))
 const ids=new Set(items.map(x=>x.id));assert.equal(ids.size,items.length)
 assert.doesNotMatch(html+notes.map(x=>x.text).join(' '),bad)
 if(p.isJP)assert.doesNotMatch(html+notes.map(x=>x.text).join(' '),/前测|订金|众筹社群|抽奖奖品|Secret Reward|Late Pledge|Launch Special|Early Bird|日元|¥/)
 const room=markupFor(q.filter(d=>d.id==='operations'),p)
 assert.doesNotMatch(room,/[$¥€£]|美元|营销预算|账单|费用|单价|ROAS|CPA/i)
 assert.equal((html.match(/data-wall-item="/g)||[]).length,48)
 for(const m of html.matchAll(/href="#([^"]+)"/g))assert(ids.has(m[1]),'broken route '+m[1])
 for(const m of html.matchAll(/(?:src|data-film|data-asset|data-poster)="(assets\/[^"?]+)"/g)){
   refs.add(m[1]);assert(fs.existsSync(m[1]),'missing '+m[1])
 }
 console.log(data.mode,goal,v,q.length,items.length,'OK')
}
for(const f of ['index.html','演讲稿.md','presenter.html','research/economics.html','research/market.html'])assert.doesNotMatch(fs.readFileSync(f,'utf8'),bad)
console.log(refs.size,'references')
