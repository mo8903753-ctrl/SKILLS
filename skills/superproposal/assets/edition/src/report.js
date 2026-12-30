import {data} from './settings.js'
import {hero,spread,pagesIndex,mediaPath,duringMarkup} from './core/ui.js'
import {updateLinks} from './core/routes.js'
import {coverArt,openingArt,logicArt,chapter,portico,opening} from './chapters/cover.js'
import {lastPage} from './chapters/closing.js'
import {comparison} from './chapters/bench.js'
import {market,voucher} from './chapters/market.js'
import {runway} from './chapters/runway.js'
import {mountGantt} from './chapters/gantt.js'
import * as clock from './art/clock.js'
import * as showroom from './art/showroom.js'
import * as receipts from './art/receipts.js'
import {outreach,folio,exhibit,optical} from './chapters/outreach.js'
import * as fieldwork from './cinema/fieldwork.js'
import * as productFocus from './cinema/product-focus.js'
import * as ledger from './cinema/ledger.js'
import * as costs from './cinema/costs.js'
import * as sources from './cinema/sources.js'
import * as calendarSpend from './cinema/calendar-spend.js'
import * as markets from './cinema/markets.js'
import * as channels from './cinema/channels.js'
import * as people from './cinema/people.js'
import * as handoff from './cinema/handoff.js'
import * as talent from './cinema/talent.js'
import * as broadcast from './cinema/broadcast.js'
import * as proof from './cinema/proof.js'
import * as platformBook from './cinema/platform-book.js'
import * as forecast from './cinema/forecast.js'
import * as funding from './cinema/funding.js'
export const components={coverArt,openingArt,logicArt,chapter,lastPage,comparison,voucher,clock,showroom,receipts,folio,exhibit,optical,fieldwork,productFocus,ledger,costs,sources,calendarSpend,markets,channels,people,handoff,talent,broadcast,proof,platformBook,forecast,funding,gantt:{mount:mountGantt}}
export function getReport(p){
 const block=(id,ch=4)=>hero(id,ch,p.blocks[id].title,'logicArt',68,{spot:.915,mobile:61})
 const groups=[
  opening(p),
  [hero('product',1,'产品概览','fieldwork',226,{mobile:253,spot:.041,tone:'#faf9f4',parts:[['product-stage','场景对照',.487]]}),hero('fitting',1,'核心卖点','productFocus',416,{mobile:426,spot:.206,tone:'#f3f2ee'}),block('audience',1)],
  market(p),
  [hero('operations',3,'运营全景','showroom',252,{mobile:343,spot:.025,tone:'#e9e8e3'}),
  hero('budget',3,'营销预算','receipts',38,{mobile:36,spot:.1,line:.5,tone:'#0d3acd'}),
  hero('expenses',3,'营销分配','costs',68,{spot:.52,mobile:91,tone:'#f4f4f1'}),
  hero('orders',3,'订单来源','sources',190,{spot:.917,mobile:193,tone:'#f6f6f3'}),
  hero('milestones',3,p.crowd?'首发进度':'阶段销售',p.crowd?'funding':'forecast',173,{mobile:208,spot:.14,tone:'#f7f7f4',parts:[['rhythm',p.crowd?'筹款节奏':'销售节奏',.72]]}),
  hero('funnel',3,'转化漏斗','ledger',205,{mobile:219,spot:.045,tone:'#030917',parts:[['conversion','转化目标',.423],['deposit',p.deposits?'订金转化':'阶段转化',.891]]})],
  [...outreach(p),
  hero('spend',4,'逐日广告预算','calendarSpend',98,{mobile:105,spot:.58,tone:'#f7f8f4'}),
  hero('allocation',4,'广告平台分配','channels',74,{mobile:72,spot:.78,tone:'#f8f8f5'}),
  hero('markets',4,'地区预算','markets',238,{mobile:235,spot:.09,tone:'#f0f2f5'}),
  hero('audiences',4,'六组受众','people',140,{mobile:140,spot:.035,tone:'#faf9f5',parts:[['remarketing','后续触达',.82]]}),block('benchmark')],
  [...runway(p),hero('network',5,'达人合作','talent',170,{mobile:170,spot:.06,tone:'#f7f7f4',parts:[['matrix','合作矩阵',.82]]}),hero('creators',5,'评测人选与作品','broadcast',190,{mobile:207,spot:.076,tone:'#edf0f0'}),
  block('company',5),hero('case-list',5,'迈思案例','proof',150,{mobile:158,spot:.21,tone:'#f6f6f3'}),
  hero('platform',5,'迈思营销实录','platformBook',374,{mobile:392,spot:.11,tone:'#061025',parts:[['relations','场景演示',.27],['press','媒体报道',.43],['creator-proof','频道实录',.59],['field','线下体验',.75],['pepcom','媒体活动',.91]]}),
  hero('brief',5,'品牌方配合','handoff',340,{mobile:340,spot:.06,tone:'#f7f8f4',parts:[['legacy','项目资产',.76]]}),block('decision',5),hero('end',5,'结语','lastPage',0,{tone:'#000'})]
 ]
 const names=Object.fromEntries(pagesIndex(groups.flat()).map(v=>[v.id,v.name]))
 return groups.flatMap((g,i)=>i>2?[portico(i,names,p),...g]:g)
}
export function childMarkup(def,p){
 return mediaMarkup(duringMarkup(()=>def.markup??def.html??components[def.art].markup(p,def)))
}
export function markupFor(list,p,skeleton=false){
 let contents=duringMarkup(()=>list.map(def=>{
  const pin=def.length!=null
  const data=`id="${def.id}" data-topic="${def.name}" data-nav="${def.name}" data-chapter="${def.ch}" class="${pin?'track':'spread'} ${def.cls||''}" tabindex="-1"`
  const style=`style="--paper:${def.tone||'#fff'};${pin?'--run:'+def.length+'svh;--mrun:'+(def.mobile??def.length)+'svh;':''}"`
  const delayed=skeleton&&pin&&def.id!=='cover'&&def.id!=='overview'
  const children=delayed?'':def.markup??def.html??components[def.art].markup(p,def)
  return `<section ${data} ${style}${delayed?' data-deferred':''} aria-label="${def.name}">${pin?`<div class="screen">${children}</div>`:children}</section>`
 }).join(''))
 return mediaMarkup(contents)
}
function mediaMarkup(contents){
 return updateLinks(contents).replace(/<img\b[^>]*?\ssrc="(assets\/[^"]+)"[^>]*>/gi,(item,source)=>{
   if(item.includes('flight-poster'))return item.replace(source,mediaPath(source))
   return item.replace(' src="',' data-asset="')
 })
}
