import {hero,spread,source,known,targetButtons,daysButtons,collapsible} from '../core/ui.js'
import {gantt,weekly} from './gantt.js'
function ganttHeading(p){
 return `<div class="gantt-label"><div><h2><span>05 /</span>待填</h2><p>待填${p.days}待填</p>
   <div class="credit">${source(known.press,'待填')}待填</div>
  </div><div class="gantt-pick">${targetButtons(p)}${daysButtons(p)}</div></div>${gantt(p)}`
}
export function runway(p){
 return [

  hero('weeks',5,'待填','clock',618,{mobile:636,tone:'#e5e7e9',parts:[['launch','待填',8/(p.weeks.length-1)],['shipment','待填',1]]}),
  spread('gantt',5,'待填',ganttHeading(p),'gantt-spread',{art:'gantt',tone:'#edf3fa'}),
  spread('weekly',5,'待填',`<div class="weekly-box">${collapsible('待填'+p.weeks.length+'待填',weekly(p))}</div>`,'weekly-spread',{tone:'#edf3fa'})
 ]
}
