import {data,optionName} from '../src/settings.js'
const pad = n => String(n).padStart(2,'0')
const time = n => pad(Math.floor(n/60))+':'+pad(n%60)
const escape = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;')
  .replace(/([\\*`_\[\]~|])/g,'\\$1').replace(/^(\s*)([#>+-]|\d+[.)])(?=\s)/gm,
    (_,indent,mark) => indent+mark.slice(0,-1)+'\\'+mark.slice(-1))
const line = s => escape(s).replace(/[\r\n]+/g,' ').trim()

export function transcript(notes,target,days) {
  const total = notes.reduce((sum,n) => sum+Number(n.sec),0)
  const amount = Number(target).toLocaleString('en-US')
  const out = ['# '+line(data.product)+' '+line(data.heading)+'讲稿','',
    '销售目标 '+amount+' 美元 · '+line(optionName(days))+' · 共 '+notes.length+' 屏 · 预计 '+time(total),'']
  let start = 0
  notes.forEach((n,i) => {
    out.push('## '+pad(i+1)+'　'+[n.ch,n.title].filter(Boolean).map(line).join(' · '),'',
      time(start)+' 起 · 建议 '+time(n.sec),'',
      escape(n.text).trim().replace(/\r\n?/g,'\n').replace(/([^\n])\n(?=[^\n])/g,'$1  \n'),'')
    if (n.cues?.length) out.push('**提词**','',...n.cues.map(c => '- '+line(c)),'')
    start += Number(n.sec)
  })
  return out.join('\n')
}
