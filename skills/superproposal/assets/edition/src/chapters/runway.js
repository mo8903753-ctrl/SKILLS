import {hero,spread,source,known,targetButtons,daysButtons,collapsible} from '../core/ui.js'
import {gantt,weekly} from './gantt.js'
function ganttHeading(p){
 return `<div class="gantt-label"><div><h2><span>05 /</span> 执行排期</h2><p>${p.period}</p>
   <div class="credit">${p.market}</div>
  </div><div class="gantt-pick">${targetButtons(p)}${daysButtons(p)}</div></div>${gantt(p)}`
}
export function runway(p){
 return [

  hero('weeks',5,'周级时间线','clock',618,{mobile:636,tone:'#e5e7e9',parts:[['launch','正式上线',p.launchWeek/(p.weeks.length-1)],['shipment','执行复盘',1]]}),
  spread('gantt',5,'全案周计划',ganttHeading(p),'gantt-spread',{art:'gantt',tone:'#edf3fa'}),
  spread('weekly',5,'每周执行清单',`<div class="weekly-box">${collapsible('每周执行清单　/　'+p.weeks.length+' 个执行周',weekly(p))}</div>`,'weekly-spread',{tone:'#edf3fa'})
 ]
}
