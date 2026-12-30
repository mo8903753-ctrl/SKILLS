import {data} from '../settings.js'
import { clamp, fade, lerp, on, targetButtons } from '../core/ui.js'
import { money, num } from '../model/finance.js'

const TAU = Math.PI * 2
const density = 180
const samples = 56
const ink = '#041331'
const dyes = ['#164eff', '#d3e6ff', '#ff8957', '#7b9bff', '#58dfc4', '#d3b0ff']

function distribution(plan) {
  const { chartSources:sources, days, orders, aov, normalOrders, secretOrders } = plan
  const names={},actions={}
  let count = 0
  const groups = sources.map((d, i) => {
    const start = count / orders
    count += d.orders
    return {
      number:d.orders, key:d.key, name:names[d.key] || d.name, color:dyes[i], start, end:count / orders,
      pct:num(d.orders * 100 / orders) + '%', qty:num(d.orders), value:money(d.amount),
      action:actions[d.key] || d.note
    }
  })
  return {
    groups, days:num(days), qty:num(orders), average:money(aov),
    basis:data.attribution
  }
}

export function markup(plan) {
  const d = distribution(plan)
  return `<div class="ksrc">
    <div class="ksrc-field">
      <div class="ksrc-stage">
        <canvas aria-hidden="true"></canvas>
        <div class="ksrc-total">
          <span>订单目标</span>
          <strong>${d.qty}</strong>
        </div>
        <div class="ksrc-labels" aria-hidden="true">
          ${d.groups.map(g => `<span class="ksrc-label" style="--ksrc-dye:${g.color}">${({'众筹平台流量':'平台流量','众筹期投放':'上线投放','预热 Lead 转化':'预热转化','众筹社区':'社群'})[g.name]||g.name}<b>${g.pct}</b></span>`).join('')}
        </div>
      </div>
    </div>
    <div class="ksrc-sheet">
      <div class="ksrc-head"><h2>订单来源</h2>${targetButtons(plan)}</div>
      <div class="ksrc-list" style="--count:${d.groups.length}" role="group" aria-label="按渠道查看执行安排">
        <div class="ksrc-cols"><span>订单来源</span><span>订单占比</span><span>订单数</span><span>预计金额</span></div>
        ${d.groups.map(g => `<button type="button" class="ksrc-row" aria-pressed="false" style="--ksrc-dye:${g.color}">
          <span>${g.name}</span><b>${g.pct}</b><span>${g.qty}</span><span>${g.value}</span>
        </button>`).join('')}
      </div>
      <div class="ksrc-foot"><span>平均客单价 <b>${d.average}</b></span>
        <button type="button" class="ksrc-all" aria-pressed="true">全部渠道</button>
      </div>
      <div class="ksrc-detail" aria-live="polite" aria-atomic="true">
        <p class="ksrc-note">${d.basis}</p>
        ${d.groups.map(g => `<p class="ksrc-note" aria-hidden="true"><b>${g.name}</b>　${g.action}</p>`).join('')}
      </div>
    </div>
  </div>`
}

// Read each order once. A deterministic grid per channel is unfolded
// along the same projected curves that become the six rim segments.
function bankCenter(j,c){
 const pos=[[-.45,-.755],[.47,-.704],[.861,.13],[.41,.77],[-.44,.73],[-.87,-.08]][j]
 return [pos[0]+c.x*.021,pos[1]+c.y*.025]
}
// Cache the three lit faces in one small sprite for every channel.
// Each order keeps its group and strand when the stacks disperse.
const sprites=new Map()
function cube(color){
 if(sprites.has(color))return sprites.get(color)
 const canvas=document.createElement('canvas')
 canvas.width=48;canvas.height=53
 const g=canvas.getContext('2d')
 const face=(points,tint)=>{
   g.beginPath()
   for(const [x,y]of points)g.lineTo(x,y)
   g.closePath();g.fillStyle=color;g.fill()
   g.fillStyle=tint;g.fill()
   g.strokeStyle='#00143944';g.lineWidth=.8;g.stroke()
 }
 face([[1,13],[24,25],[24,52],[1,40]],'#0214423d')
 face([[47,13],[24,25],[24,52],[47,40]],'#02144275')
 face([[1,13],[24,1],[47,13],[24,25]],'#ffffff45')
 sprites.set(color,canvas)
 return canvas
}
function blocks(ctx,groups,c,time){
 const n=groups.reduce((sum,g)=>sum+g.number,0)
 const cell=.050*Math.sqrt(3000/n)
 ctx.save()
 for(let j=0;j<groups.length;j++){
   const g=groups[j],cols=Math.ceil(Math.sqrt(g.number/3)),rows=Math.ceil(g.number/cols/3)
   const k=fade(.09+j*.012,.45+j*.012,c.p)
   if(k>=1)continue
   const [centerX,centerY]=bankCenter(j,c),tile=cube(g.color)
   const d=cell*.905,depth=1-fade(.15,.65,k)
   ctx.globalAlpha=1-fade(.63,1,k)
   ctx.fillStyle=g.color
   // Back to front along the two horizontal axes, then up through the layers.
   for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
     const pile=row*cols+col
     const count=Math.floor((pile+1)*g.number/(rows*cols))-Math.floor(pile*g.number/(rows*cols))
     const a=col-(cols-1)*.5,b=row-(rows-1)*.5
     const y0=centerY+cell*(a+b)*.238+.015-cell*(.4+.4*Math.cos(.43*a+.22*b+time))*.8
     const x=centerX+cell*(a-b)*.447
     for(let z=0;z<count;z++){
       const i=Math.floor(pile*g.number/(rows*cols))+z
       const path=g.lines[i%g.lines.length].points,tick=2*((i*17+row)%samples)
       const u=fade(0,.84+.12*(2-z)/2,k)
       const f=lerp(x,path[tick],u),l=lerp(y0-(z-1)*cell*.56,path[tick+1],u)
       const size=d*(.27+depth*.73)
       if(depth>.04)ctx.drawImage(tile,f-size*.5,l-size*.52,size,size*1.1)
       else ctx.fillRect(f-size*.45,l-size*.4,size*.9,size*.8)
     }
   }
   if(c.p<.21){
     const font=clamp(c.radius*.063,10,26)
     ctx.save()
     ctx.translate(centerX,centerY)
     ctx.transform(1/c.radius,-c.skew/(c.radius*c.tilt),0,1/(c.radius*c.tilt),0,0)
     ctx.globalAlpha=1-fade(.09,.21,c.p)
     const title=g.name
     ctx.font='550 '+font+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
     const width=ctx.measureText(title).width+font
     ctx.fillStyle='#041331e8';ctx.fillRect(-width/2,-.82*font,width,1.64*font)
     ctx.fillStyle='#fff';ctx.fillText(title,0,0)
     ctx.restore()
   }
 }
 ctx.restore()
}

// Split at the source boundary nearest the midpoint. The two banks of
// threads travel clockwise on opposite sides of the stationary total.
function strands(groups) {
  const seam = groups.reduce((a, g) => Math.abs(g.end - .5) < Math.abs(a - .5) ? g.end : a, 0)
  const lines = []
  groups.forEach((g, row) => {
    // Sampling density only affects the texture. Each bank spans its exact order share.
    const n = Math.max(1, Math.round((g.end - g.start) * density))
    const span = (g.end - g.start) / n
    const back = g.start >= seam
    g.lines = []
    for (let j = 0; j < n; j++) {
      const center = g.start + span * (j + .5)
      const lane = back ? (center - seam) / (1 - seam) : center / seam
      const line = {
        row, lane, span, center, offset: back ? 0 : -Math.PI,
        phase: lane * 4.7 + (back ? 2.3 : 0), points: new Float32Array(2 * (samples + 1))
      }
      lines.push(line)
      g.lines.push(line)
    }
  })
  return lines
}

// The camera and drawing paths share the same coordinates for hit testing.
// Two small sectors on either side of twelve o'clock. Reserve three
// distinct label rows on each side before allocating the ring diameter.
function layout(w, h, groups) {
  const turn = -Math.PI / 2 + TAU * (1 - groups[2].end)
  const font = clamp(Math.min(w / 34, h / 16), Math.min(12, w / 23), 32)
  const gutter = Math.max(5.2 * font, w * .16)
  const r = Math.min((w / 2 - gutter) / 1.16, h * .355)
  const cy = h / 2 + .105 * r
  const dx = Math.min(w / 2 - gutter, 1.22 * r)
  const marks = groups.map(g => {
    const angle = turn + Math.PI * (g.start + g.end)
    return { angle, side:Math.sign(Math.cos(angle)) }
  })
  for (const sign of [-1, 1]) {
    const bank = marks.filter(m => m.side === sign).sort((a,b) => Math.sin(a.angle) - Math.sin(b.angle))
    bank.forEach((mark,i) => {
      mark.x = sign * dx
      mark.y = bank.length<=3 ? [-Math.max(1.19 * r, 3.6 * font), -.49 * r, .45 * r][i] : (i/(bank.length-1)-.52)*r*2.35
      mark.row = i
    })
  }
  return {turn, font, r, cy, marks}
}

function leaders(ctx, c, marks, levels) {
  const opacity = fade(.85, .99, c.p)
  if (!opacity) return
  ctx.save()
  ctx.translate(c.cx, c.cy)
  marks.forEach(({angle, x, y, row, side},i) => {
    const u = Math.cos(angle), v = Math.sin(angle) * c.tilt
    const r = c.radius
    const start = (.91 + levels[i] * .05) * r
    ctx.beginPath()
    ctx.moveTo(u * start, v * start)
    ctx.lineTo(u * 1.08 * r, v * 1.08 * r)
    if (row === 0) ctx.lineTo(side * .62 * r, y)
    if (row === 1) ctx.lineTo(side * 1.05 * r, Math.min(-.75 * r, v * 1.08 * r))
    ctx.lineTo(x, y)
    ctx.lineWidth = Math.max(1, r * .006)
    ctx.globalAlpha = opacity * (.75 + .25 * levels[i])
    ctx.strokeStyle = '#d4e6ff'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(u * start, v * start, Math.max(2.4, .017 * r), 0, TAU)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.strokeStyle = ink
    ctx.stroke()
  })
  ctx.restore()
}

function camera(w, h, p, x, y, geometry) {
  const fold = fade(.035, .55, p)
  const lift = fade(.16, .43, p) - fade(.43, .84, p)
  const face = fade(.55, .722, p)
  const join = fade(.722, .851, p)
  const size = Math.min(w, h)
  const compact = 1 - fade(249, 442, size)
  const radius = lerp(size * .44, geometry.r, fold) * (1 + .04 * lift)
  const bore = .61 + .117 * compact - .112 * (1 - fade(175, 232, size))
  const tilt = .978 - .081 * (1 - join) - .152 * lift * (1 - .52 * compact) + .024 * y
  const skew = -.13 * (1 - fold) + .115 * lift + x * .043
  const depth = (.108 + .045 * (1 - join) - y * .025) * fade(.64, .793, p)
  const turn = lerp(-Math.PI, geometry.turn + .39, fade(.08, .69, p)) - .39 * fade(.66, .85, p)
  return { w, h, p, x, y, fold, lift, face, join, radius, bore, compact, tilt, skew, depth, turn,
    cx: w / 2, cy: lerp(h / 2, geometry.cy, fold) }
}

function unproject(c, x, y) {
  const u = (x - c.cx) / c.radius
  return [u, ((y - c.cy) / c.radius - c.skew * u) / c.tilt]
}

// Both edges of each filament run from the outside to the inside. Its
// centre angle is retained as the filament widens into its final sector.
function trace(ctx, line, c, clock, hand, power) {
  const { fold, radius, x, y, turn, w, p } = c
  const { lane, offset, center, phase, points } = line
  const loose = 1 - fold
  const drift = clock * .38 + phase
  const bank = lerp(offset, turn + TAU * center, fold)
  const spread = loose * Math.PI
  const reach = Math.max(.15, w / (2 * radius) - .5) * (1 - fade(.11, .36, p))
  const twist = .94 * (fade(.05, .33, p) - fade(.33, .55, p))
  const base = .727 + .36 * lane + power * .042 + c.compact * .085 * (1 - lane)
  for (let k = 0; k <= samples; k++) {
    const u = k / samples
    const wave = Math.sin(6.8 * u + drift + x * .42)
    const angle = bank + spread * u + twist * (u - .5)
    const looseRadius = base + .073 * wave + .033 * Math.cos(10 * u - phase - clock * .29)
    const segmentRadius = 1 - (1 - c.bore) * u + power * (.057 - .075 * u)
    const r = lerp(looseRadius, segmentRadius, fold)
    const edge = (2 * u - 1) ** 3
    let px = Math.cos(angle) * r + (offset ? 1 : -1) * reach * edge * loose
    let py = Math.sin(angle) * r + loose * (.052 * wave + .12 * edge + .048 * y)
    if (hand) {
      const dx = px - hand[0], dy = py - hand[1]
      const weight = Math.max(0, 1 - (dx * dx + dy * dy) * 6)
      px += dx * weight * weight * .52 * loose
      py += dy * weight * weight * .82 * loose
    }
    points[2 * k] = px
    points[2 * k + 1] = py
  }
  ctx.beginPath()
  ctx.moveTo(points[0], points[1])
  for (let k = 2; k < points.length - 2; k += 2) {
    ctx.quadraticCurveTo(points[k], points[k + 1], (points[k] + points[k + 2]) / 2,
      (points[k + 1] + points[k + 3]) / 2)
  }
  ctx.lineTo(points[samples * 2], points[samples * 2 + 1])
  ctx.stroke()
}

// A single fill per channel lets the gaps close without seams or a crossfade.
function panel(ctx, s, lines, c) {
  ctx.beginPath()
  if (c.join === 1) {
    ctx.arc(0, 0, s.outer, s.a, s.b)
    ctx.arc(0, 0, s.inner, s.b, s.a, true)
    ctx.closePath()
    return
  }
  const halfStroke = Math.max(.41 / c.radius, .0022)
  for (const line of lines) {
    const mid = c.turn + TAU * line.center
    const half = Math.PI * line.span
    const width = half * (.77 + .23 * c.join)
    const a = lerp(halfStroke / s.outer, width, c.face)
    const b = lerp(halfStroke / s.inner, width, c.face)
    ctx.moveTo(s.outer * Math.cos(mid - a), s.outer * Math.sin(mid - a))
    ctx.arc(0, 0, s.outer, mid - a, mid + a)
    ctx.arc(0, 0, s.inner, mid + b, mid - b, true)
    ctx.closePath()
  }
}

// Only the near outer wall and the far inner wall are visible.
function wall(ctx, a, b, r, depth, near) {
  const h = near ? 0 : -Math.PI
  for (let i = Math.floor((a - h) / TAU); i <= Math.floor((b - h) / TAU); i++) {
    const horizon = h + i * TAU
    const start = Math.max(a, horizon), end = Math.min(b, horizon + Math.PI)
    if (start >= end) continue
    ctx.beginPath()
    ctx.arc(0, 0, r, start, end)
    ctx.arc(0, depth, r, end, start, true)
    ctx.closePath()
    ctx.fill()
  }
}

function gradient(ctx, x, y, stops) {
  const g = ctx.createLinearGradient(-x, -y, x, y)
  for (const [at, color] of stops) g.addColorStop(at, color)
  return g
}

function draw(ctx, c, groups, lines, levels, clock, hand) {
  const { radius, tilt, skew, cx, cy, turn, face, join, depth, x, y } = c
  const pixel = 1 / radius
  ctx.clearRect(0, 0, c.w, c.h)
  ctx.save()
  ctx.transform(radius, radius * skew, 0, radius * tilt, cx, cy)
  const focus = Math.max(...levels)
  const light = clamp(.4 + x * .14 - y * .08 + .13 * c.lift, .2, .75)
  const sheen = face > 0 && gradient(ctx, .78, -.76, [
    [0, '#04133166'], [light - .16, '#ffffff00'], [light, '#ffffff49'],
    [light + .14, '#ffffff00'], [1, '#04133144']
  ])
  const surfaces = groups.map((g, i) => {
    const q = levels[i]
    return {
      a: turn + TAU * g.start, b: turn + TAU * g.end,
      outer: 1 + q * .057, inner: c.bore - q * .018,
      alpha: 1 - (focus - q) * .51, color: g.color
    }
  })
  if (depth > 0) {
    const side = gradient(ctx, 1.08, .04, [
      [0, '#04133122'], [.22, '#041331b0'], [.53, '#04133156'], [.85, '#041331ac'], [1, '#04133120']
    ])
    for (const s of surfaces) {
      ctx.globalAlpha = s.alpha * face
      for (const color of [s.color, side]) {
        ctx.fillStyle = color
        wall(ctx, s.a, s.b, s.outer, depth / tilt, true)
        wall(ctx, s.a, s.b, s.inner, depth / tilt, false)
      }
    }
  }
  if (c.fold < 1) {
    ctx.lineCap = 'round'
    const loose = 1 - fade(.28, .55, c.p)
    const highlight = .5 + .14 * x + .105 * Math.sin(clock * .53)
    const threadLight = `rgb(${lerp(13, 116, loose)},${lerp(58, 154, loose)},${lerp(205, 250, loose)})`
    const silk = loose && gradient(ctx, 1.12, .16, [
      [0, dyes[0]], [highlight - .23, dyes[0]], [highlight, threadLight],
      [highlight + .23, dyes[0]], [1, dyes[0]]
    ])
    for (const line of lines) {
      const s = surfaces[line.row]
      const glint = .5 + .5 * Math.cos(line.phase * 2.6 - clock * .65)
      ctx.globalAlpha = fade(.09,.43,c.p) * s.alpha * lerp(.49 + .48 * glint, 1, c.fold)
      ctx.lineWidth = Math.max(.82 * pixel, lerp(.003 + .0021 * glint + .003 * levels[line.row], .0044, c.fold))
      ctx.strokeStyle = silk && line.row === 0 ? silk : s.color
      trace(ctx, line, c, clock, hand, levels[line.row])
    }
    blocks(ctx,groups,c,clock)
  } else {
    surfaces.forEach((s, i) => {
      panel(ctx, s, groups[i].lines, c)
      ctx.fillStyle = s.color
      ctx.globalAlpha = s.alpha
      ctx.fill()
      ctx.fillStyle = sheen
      ctx.globalAlpha = s.alpha * face
      ctx.fill()
    })
    if (join > 0) {
      for (const s of surfaces) {
        ctx.globalAlpha = s.alpha * .63 * join
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = Math.max(pixel, .003)
        ctx.beginPath()
        ctx.arc(0, 0, s.outer - ctx.lineWidth / 2, s.a, s.b)
        ctx.stroke()
        ctx.strokeStyle = ink
        ctx.lineWidth = Math.max(1.1 * pixel, .006)
        ctx.globalAlpha = .92 * join
        ctx.beginPath()
        ctx.moveTo(s.inner * Math.cos(s.a), s.inner * Math.sin(s.a))
        ctx.lineTo(s.outer * Math.cos(s.a), s.outer * Math.sin(s.a))
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

function pick(c, groups, lines, x, y) {
  const [u, v] = unproject(c, x, y)
  if(c.p<.21){
    return groups.findIndex((g,i)=>{
      const [x,y]=bankCenter(i,c)
      const span=Math.sqrt(g.end-g.start)
      return Math.abs(u-x)<Math.max(.22,span*.86)&&Math.abs(v-y)<Math.max(.13,span*.55)
    })
  }
  if (c.fold === 1) {
    const r = Math.hypot(u, v)
    if (r < c.bore - .06 || r > 1.12) return -1
    const part = ((Math.atan2(v, u) - c.turn) / TAU + 2) % 1
    return groups.findIndex(g => part >= g.start && part < g.end)
  }
  let best = (Math.max(9 / c.radius, .03)) ** 2, row = -1
  for (const line of lines) {
    const a = line.points
    for (let k = 2; k < a.length; k += 2) {
      const dx = a[k] - a[k - 2], dy = a[k + 1] - a[k - 1]
      const rx = u - a[k - 2], ry = v - a[k - 1]
      const f = clamp((rx * dx + ry * dy) / (dx * dx + dy * dy || 1))
      const d = (rx - dx * f) ** 2 + (ry - dy * f) ** 2
      if (d < best) { best = d; row = line.row }
    }
  }
  return row
}

// Replacing the plan remounts the screen. Keep only its explicit channel choice.
const choices = new WeakMap()

export function mount(root, plan, api, def) {
  const { groups } = distribution(plan)
  const lines = strands(groups)
  const canvas = root.querySelector('.ksrc-stage canvas')
  const stage = canvas.parentElement
  const labels = root.querySelector('.ksrc-labels')
  const captions = [...labels.children]
  const ctx = canvas.getContext('2d')
  const buttons = [...root.querySelectorAll('.ksrc-row')]
  const notes = [...root.querySelectorAll('.ksrc-note')]
  const all = root.querySelector('.ksrc-all')
  const owner = root.closest('main') || root
  const levels = groups.map(() => 0)
  const { signal } = api
  let selected = -1, disposed = false, pointer = null, down = null
  let w = 0, h = 0, last = null, dirty = true, geometry, progress = 0
  function select(i) {
    if (disposed || i === selected) return
    if (i < 0) choices.delete(owner)
    else choices.set(owner, groups[i].key)
    notes[selected + 1].setAttribute('aria-hidden', 'true')
    notes[i + 1].setAttribute('aria-hidden', 'false')
    buttons.forEach((button, j) => button.setAttribute('aria-pressed', String(i === j)))
    captions.forEach((el,j) => el.classList.toggle('is-active', i === j))
    all.setAttribute('aria-pressed', String(i < 0))
    selected = i
    dirty = true
  }
  select(groups.findIndex(g => g.key === choices.get(owner)))
  const toggle = i => select(i === selected ? -1 : i)
  buttons.forEach((button, i) => on(button, 'click', () => toggle(i), signal))
  captions.forEach((el, i) => on(el, 'click', () => toggle(i), signal))
  on(all, 'click', () => select(-1), signal)
  on(canvas, 'pointermove', e => {
    if (e.isPrimary && e.pointerType !== 'touch') pointer = [e.offsetX, e.offsetY]
  }, signal, {passive: true})
  on(canvas, 'pointerdown', e => {
    if (e.button === 0 && e.isPrimary && last) down = [e.pointerId, e.clientX, e.clientY]
  }, signal, {passive: true})
  on(canvas, 'pointerup', e => {
    if (down && last && e.pointerId === down[0] && Math.hypot(e.clientX - down[1], e.clientY - down[2]) < 8) {
      const index = pick(last, groups, lines, e.offsetX, e.offsetY)
      if (index >= 0) toggle(index)
      else if (Math.hypot(...unproject(last, e.offsetX, e.offsetY)) < .5) select(-1)
    }
    down = null
  }, signal, {passive: true})
  function cancel() { pointer = down = null }
  on(canvas, 'pointercancel', cancel, signal)
  on(canvas, 'pointerleave', cancel, signal)

  function resize() {
    if (disposed || !ctx) return
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return
    geometry = layout(w, h, groups)
    const {font, r, cy, marks} = geometry
    stage.style.setProperty('--ksrc-font', font + 'px')
    stage.style.setProperty('--ksrc-radius', r + 'px')
    stage.style.setProperty('--ksrc-cy', cy + 'px')
    captions.forEach((el, i) => {
      const {x, y, side} = marks[i]
      el.style.top = cy + y + 'px'
      el.style[side > 0 ? 'left' : 'right'] = w / 2 + Math.abs(x) + 'px'
      el.style.textAlign = side > 0 ? 'left' : 'right'
    })
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2.5, Math.sqrt(4600000 / (w * h)))
    const width = Math.round(w * ratio), height = Math.round(h * ratio)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0)
    cancel()
    dirty = true
  }
  function frame(s) {
    if (disposed || !ctx) return
    if (!s.view) { cancel(); progress = 0; return }
    if (!w || !h) resize()
    if (!w || !h) return
    // A selection locks the channel immediately but docks the field smoothly.
    const goal=selected>=0?1:0
    progress=s.reduced||Math.abs(goal-progress)<.003?goal:lerp(progress,goal,1-Math.exp(-10*s.dt))
    const p=s.reduced?1:lerp(fade(.015,.87,s.p),1,progress)
    const motion = 1 - fade(.48, .85, p)
    const x = motion * (s.x || 0), y = motion * (s.y || 0)
    if (!dirty && last && last.fold === 1 && last.p === p &&
        Math.abs(last.x - x) + Math.abs(last.y - y) < .0003) return
    const step = s.reduced || !last ? 1 : 1 - Math.exp(-17 * (s.dt || 1 / 60))
    dirty = false
    levels.forEach((value, i) => {
      const goal = Number(i === selected)
      levels[i] = Math.abs(value - goal) < .001 ? goal : lerp(value, goal, step)
      if (levels[i] !== goal) dirty = true
    })
    last = camera(w, h, p, x, y, geometry)
    const hand = pointer && last.fold < 1 ? unproject(last, ...pointer) : null
    draw(ctx, last, groups, lines, levels, s.t || 0, hand)
    leaders(ctx, last, geometry.marks, levels)
    labels.style.opacity = fade(.85, .99, p)
    labels.style.visibility = p < .85 ? 'hidden' : 'visible'
  }
  function dispose() {
    disposed = true
    cancel()
    last = null
    canvas.width = canvas.height = 0
  }
  return { frame, resize, dispose }
}
