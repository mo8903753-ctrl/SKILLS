import {sequence,cueAt} from './meeting.js'
const $ = id => document.getElementById(id)
const protocol = 'superproposal.speaker.v1'
const opaque = window.origin === 'null' || location.protocol === 'file:'
const parentWindow = window.opener
const [binding,transport] = location.hash.slice(1).split('/')
let session = binding
let channel
if (!opaque && transport !== 'direct' && (session || !parentWindow)) {
  try { channel = new BroadcastChannel(protocol) } catch {}
}
function send(type, data = {}) {
  const msg = {protocol,session,type,...data}
  if (channel) channel.postMessage(msg)
  else if (parentWindow && !parentWindow.closed) parentWindow.postMessage(msg,opaque ? '*' : window.origin)
}

const pad = n => String(n).padStart(2,'0')
const duration = seconds => pad(Math.floor(seconds/60))+':'+pad(seconds%60)
let notes = [], index = 0, remote = 0, revision = -1, follow = true, hold = 0
let seen = -Infinity, online = false, plan = '', total = 0
let route=[],brief=false
let size = innerWidth < 600 ? 24 : 32
let base = 0, started = null

function timer() {
  const seconds = Math.floor((base + (started === null ? 0 : performance.now()-started))/1000)
  $('elapsed').textContent = duration(seconds)
  $('action').textContent = started === null ? (base ? '继续' : '开始') : '暂停'
  const over = total > 0 && seconds > total
  $('toggle').classList.toggle('over',over)
  $('budget').textContent = over ? '超时 '+duration(seconds-total) : '预计 '+duration(total)
}
$('toggle').onclick = () => {
  if (started === null) started = performance.now()
  else { base += performance.now()-started; started = null }
  timer()
}
$('toggle').ondblclick = $('reset').onclick = () => { base = 0; started = null; timer() }

function render(i,refresh = false) {
  if (!refresh && index === i) return
  const same = index === i
  index = i
  const nextID=cueAt(route,i,1),prevID=cueAt(route,i,-1),number=route.indexOf(i)
  const n = notes[i], next = notes[nextID]
  $('counter').textContent = (number<0?'补充':pad(number+1))+' / '+pad(route.length)
  $('jump').value = String(i)
  $('jump').disabled = !notes.length
  $('prev').disabled = prevID<0
  $('next').disabled = !next
  $('chapter').textContent = n?.ch || ''
  $('pace').textContent = n ? '建议 '+duration(n.sec) : ''
  $('title').textContent = n?.title || '等待讲稿'
  $('speech').textContent = n?.text || ''
  $('cues').replaceChildren(...(n?.cues || []).map(cue => {
    const item = document.createElement('li')
    item.textContent = cue
    return item
  }))
  $('upcoming').textContent = next ? '下一屏 · '+pad(route.indexOf(nextID)+1) : n ? '最后一屏' : ''
  $('nextTime').textContent = next ? duration(next.sec) : ''
  $('nextTitle').textContent = next?.title || ''
  $('nextText').textContent = next?.text || ''
  if (!same) $('reading').scrollTop = $('preview').scrollTop = 0
}

function connection(value) {
  if (online === value) return
  online = value
  $('status').textContent = online ? '已连接' : '连接中断'
  $('status').classList.toggle('live',online)
  for (const id of ['target','days','apply','short']) $(id).disabled = !online
}
function receive(msg) {
  if (msg?.protocol !== protocol || msg.type !== 'state' || (session && session !== msg.session)) return
  if (msg.revision < revision) return
  session = msg.session
  seen = performance.now()
  connection(true)
  const refresh = msg.revision !== revision
  if (refresh) {
    if (!msg.notes) { send('hello'); return }
    revision = msg.revision
    notes = msg.notes
    brief=!!msg.brief
    route=sequence(notes,brief)
    $('short').setAttribute('aria-pressed',String(brief))
    $('short').textContent=brief?'切回全案':'重点讲解'
    total = route.reduce((a,i) => a+Number(notes[i].sec),0)
    timer()
    $('jump').replaceChildren(...route.map((pos,n) => new Option(pad(n+1)+'  '+notes[pos].title,pos)))
    if(brief){
       const group=document.createElement('optgroup');group.label='补充资料'
       notes.forEach((note,i)=>{if(!route.includes(i))group.append(new Option(note.title,i))})
       $('jump').append(group)
    }
    const key = msg.target+'/'+msg.days
    if (key !== plan || msg.planResult) {
      plan = key
      $('target').value = msg.target
      $('days').value = msg.days
    }
  }
  remote = msg.index
  if (msg.landed) hold=0
  const active = follow && performance.now() >= hold
  render(active || !notes[index] ? remote : index,refresh)
}
if (channel) channel.onmessage = e => receive(e.data)
else window.addEventListener('message',e => {
  if (parentWindow && e.source === parentWindow && e.origin === window.origin) receive(e.data)
})
$('model').onsubmit = e => {
  e.preventDefault()
  if (online) send('plan',{target:Number($('target').value),days:Number($('days').value)})
}
function move(i) {
  if (!notes[i] || i === index) return
  render(i)
  if (follow && online) {
    hold = performance.now()+2600
    send('goto',{index:i})
  }
}
$('jump').onchange = e => { move(Number(e.target.value)); e.target.blur() }
$('short').onclick=()=>send('mode',{brief:!brief})
$('prev').onclick = () => move(cueAt(route,index,-1))
$('next').onclick = () => move(cueAt(route,index,1))
$('follow').onclick = () => {
  follow = !follow
  $('follow').setAttribute('aria-pressed',String(follow))
  $('follow').textContent = follow ? '跟随主屏' : '独立阅读'
  if (follow && online) { hold = 0; render(remote); send('hello') }
}
function scale(delta) {
  size = Math.max(18,Math.min(64,size+delta))
  $('speech').style.fontSize = size+'px'
  $('smaller').disabled = size === 18
  $('larger').disabled = size === 64
}
$('smaller').onclick = () => scale(-2)
$('larger').onclick = () => scale(2)
scale(0)
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input,select,textarea,[contenteditable]')) return
  if (e.key === ' ' && e.target.closest('button') && e.target.matches(':focus-visible')) return
  if (['ArrowRight','PageDown',' '].includes(e.key)) move(cueAt(route,index,1))
  else if (['ArrowLeft','PageUp'].includes(e.key)) move(cueAt(route,index,-1))
  else if (e.key.toLowerCase() === 'b' && !e.repeat) $('short').click()
  else if (e.key.toLowerCase() === 'f' && !e.repeat) $('follow').click()
  else return
  e.preventDefault()
})
function tick() {
  const now = new Date()
  $('clock').textContent = [now.getHours(),now.getMinutes(),now.getSeconds()].map(pad).join(':')
  timer()
  if (performance.now()-seen > 4500) {
    connection(false)
    if (!binding && channel) { session = ''; revision = -1 }
    send('hello')
  }
}
tick()
setInterval(tick,1000)
window.addEventListener('pageshow',() => send('hello'))
