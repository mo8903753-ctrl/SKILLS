import { money, num } from '../model/finance.js'
import { clamp, fade, lerp, on } from '../core/ui.js'

function distribution(plan) { return patternInput("cinema/weave.distribution", arguments[0]) }

function ticks(cap, n) {
  return Array.from({ length: n + 1 }, (_, i) =>
    `<span style="left:${100 * i / n}%">${cap * i / n}%</span>`).join('')
}

export function markup(plan, def) {
  const d = distribution(plan)
  return `<div class="wv-scene">
    <canvas class="wv-silk" aria-hidden="true"></canvas>
    <div class="wv-opening">
      <h2 class="wv-headline"><span>${d.days}</span><span>${d.lead}</span><strong>${d.size} ${d.unit}</strong></h2>
      <div class="wv-end">
        <div class="wv-title">${[...d.title].map(ch => `<span>${ch}</span>`).join('')}</div>
        <p>${d.legend}</p>
      </div>
      <button type="button" class="wv-skip">待填<span aria-hidden="true">↓</span></button>
      <span class="wv-tip">待填</span>
    </div>
    <div class="wv-details" inert aria-hidden="true">
      <div class="wv-heading">
        <div><p>${d.days}待填${d.size}待填</p>
          <h2>${d.conclusion} <strong>${d.combined}</strong></h2></div>
        <button type="button" class="wv-all" aria-pressed="true">待填</button>
      </div>
      <div class="wv-chart" role="group" aria-label="待填">
        <div class="wv-rail" aria-hidden="true">
          <div class="wv-scale wv-stack">${ticks(100, 4)}</div>
          <div class="wv-scale wv-compare">${ticks(d.axisMax, d.axisMax / 10)}</div>
          <div class="wv-guide"><span></span></div>
        </div>
        ${d.groups.map(g => `<button type="button" class="wv-row" aria-pressed="false">
          <span>${g.name}<small>${g.value}</small></span>
          <span><b>${g.share}</b><small>${g.qty}待填</small></span>
        </button>`).join('')}
      </div>
      <div class="wv-summary" aria-live="polite" aria-atomic="true">
        <div><span class="wv-name">${d.total.name}</span><strong class="wv-pct">${d.total.share}</strong></div>
        <div><span>待填</span><strong class="wv-qty">${d.total.qty}</strong></div>
        <div><span>待填</span><strong class="wv-value">${d.total.value}</strong></div>
        <p class="wv-note">${d.total.note}</p>
      </div>
    </div>
  </div>`
}

const TAU = Math.PI * 2
const steps = 64
const count = steps + 1
const leadIndex = 57

function seeded() {
  let state = 317
  return () => ((state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296)
}

function threads(groups, random) {
  const list = []
  groups.forEach((group, row) => {
    for (let j = 0; j < group.pct; j++) {
      const phase = random() * TAU
      const f = 1.3 + random() * 1.7
      const g = 4 + random() * 3
      const twist = random() * TAU
      const curve = new Float32Array(count * 4)
      for (let k = 0; k <= steps; k++) {
        const u = (k / steps * 1.24 - .12) * TAU
        const a = f * u + phase, b = g * u + twist
        curve.set([
          .065 * Math.cos(a) + .046 * Math.cos(b) + .024 * Math.sin(b * 2.18 + phase),
          .216 * Math.sin(a * .71 + twist) + .118 * Math.sin(b * .84 + phase) + .055 * Math.cos(1.7 * b),
          .043 * Math.sin(b * 1.28 + twist) + .028 * Math.cos(a),
          .084 * Math.cos(a * 1.41) + .051 * Math.sin(1.6 * b + phase)
        ], k * 4)
      }
      const index = list.length
      list.push({
        row, index, phase, curve, tone: index % 3 ? .065 + random() * .055 : .35 + random() * .36,
        radius: index === leadIndex ? .32 : .37 + .47 * Math.sin(phase * 3) ** 4,
        speed: .43 + random() * .42, lane: (j + .5) / group.pct - .5,
        xy: new Float32Array(count * 2),

        motion: new Float32Array(count * 6)
      })
    }
  })
  return list
}

function pose(p) {
  return {
    comb: fade(.135, .305, p),
    braid: fade(.265, .39, p) * (1 - fade(.44, .555, p)),
    split: fade(.295, .46, p),
    bend: fade(.45, .53, p) * (1 - fade(.545, .615, p)),
    dock: fade(.385, .515, p),
    bars: fade(.55, .64, p),
    compare: fade(.69, .79, p),
    labels: fade(.43, .49, p),
    lowerEdge: lerp(.657, .75, fade(.359, .425, p))
  }
}

function show(el, opacity, y = 0, angle = 0) {
  const transform = y || angle ? `translateY(${y}%) rotate(${angle}deg)` : ''
  if (el.style.transform !== transform) el.style.transform = transform
  const value = String(opacity)
  if (el.style.opacity !== value) el.style.opacity = value
}

function reading(root, data, api) {
  const find = name => root.querySelector('.wv-' + name)
  const opening = find('opening'), details = find('details'), all = find('all')
  const first = [...find('headline').children], last = [...find('title').children]
  const rows = [...root.querySelectorAll('.wv-row')]
  const heading = find('heading'), summary = find('summary'), end = find('end')
  const skip = find('skip'), tip = find('tip'), guide = find('guide'), silk = find('silk')
  const stack = find('stack'), compare = find('compare')
  const fields = [find('name'), find('pct'), find('qty'), find('value'), find('note')]
  let pinned = -1, over = -1, focus = -1, current = -2, manual = false, inChart = false
  let lastPin = -1
  let at = -1, lastEntrance = -1, lastGap = 0

  function reset() {
    pinned = over = focus = -1
    manual = false
  }
  on(skip, 'click', () => api.go(.96), api.signal)
  on(all, 'click', () => { reset(); manual = true }, api.signal)
  rows.forEach((row, i) => {
    on(row, 'pointermove', e => {
      if (e.pointerType === 'mouse' && pinned < 0) over = i
    }, api.signal)
    on(row, 'pointerleave', () => { if (over === i) over = -1 }, api.signal)
    on(row, 'focus', () => { if (row.matches(':focus-visible')) focus = i }, api.signal)
    on(row, 'blur', () => { if (focus === i) focus = -1 }, api.signal)
    on(row, 'click', () => {
      pinned = pinned === i ? -1 : i
      manual = true
      over = focus = -1
    }, api.signal)
  })

  function select(i) {
    const d = data.groups[i] || data.total
    if (i !== current) {
      current = i
      const values = [d.name, d.share, d.qty, d.value, d.note]
      fields.forEach((el, j) => { el.textContent = values[j] })
      rows.forEach((row, j) => row.classList.toggle('wv-lit', i === j))
      all.setAttribute('aria-pressed', String(i < 0))
    }
    if (lastPin === pinned) return
    lastPin = pinned
    rows.forEach((row, j) => {
      const pressed = String(j === pinned)
      if (row.getAttribute('aria-pressed') !== pressed) row.setAttribute('aria-pressed', pressed)
    })
  }

  function update(p, entrance, a, reduced, gap) {
    if (inChart !== (p >= .508)) {
      inChart = !inChart
      silk.style.pointerEvents = inChart ? 'none' : ''
      opening.inert = inChart
      details.inert = !inChart
      opening.setAttribute('aria-hidden', String(inChart))
      details.setAttribute('aria-hidden', String(!inChart))
      if (!inChart) reset()
    }
    const moved = p !== at || entrance !== lastEntrance
    if (moved) {
      at = p
      lastEntrance = entrance
      const lift = fade(.29, .405, p)
      first.forEach((el, j) => {
        const f = fade(j * .12, .58 + j * .12, entrance)
        show(el, f * (1 - lift), (1 - f) * (j % 2 ? -27 : 39) - lift * 61, (1 - f) * (j % 2 ? 6 : -6))
      })
      last.forEach((el, j) => {
        const f = fade(.27 + j * .064, .67 + j * .064, entrance)
        show(el, f, (1 - f) * (j % 2 ? 42 : -29), (1 - f) * (j % 2 ? -7 : 6))
      })
      const leave = fade(.31, .394, p)
      show(end, 1 - leave, leave * 22)
      show(end.lastElementChild, fade(.7, 1, entrance))
      const hint = fade(.75, 1, entrance) * (1 - fade(.285, .345, p))
      skip.disabled = hint < .1
      show(tip, hint)
      show(skip, hint)
      show(heading, fade(.396, .46, p), 28 * (1 - a.labels))
      show(summary, fade(.415, .49, p), 26 * (1 - a.labels))
      show(stack, fade(.607, .64, p) * (1 - fade(.69, .725, p)))
      show(compare, fade(.76, .79, p))
      rows.forEach((row, j) => show(row, fade(.502 + j * .004, .532 + j * .004, p)))
    }
    const auto = manual || reduced ? -1 : p >= .795 && p < .86 ? 0 : p >= .86 && p < .93 ? 1 : -1
    const index = pinned >= 0 ? pinned : focus >= 0 ? focus : over >= 0 ? over : auto
    if (!moved && lastGap === gap && index === current && pinned === lastPin) return index
    lastGap = gap
    select(index)
    if (p < .55) { show(guide, 0); return index }
    const g = data.groups[index]
    const mark = g ? lerp(g.start + g.pct, g.pct / data.axisMax * 100, a.compare) : 100
    const sweep = fade(.55, .645, p)
    const x = mark * sweep
    const text = a.compare < .5
      ? (g ? '待填' + num(g.start + g.pct) : '100') + '%'
      : (g ? g.share : '')
    const scale = a.compare < .5 ? stack : compare
    const ticks = scale.children
    for (let i = 0; i < ticks.length; i++) {
      const distance = Math.abs(x / 100 - i / (ticks.length - 1))
      const visibility = (g || !a.compare) && distance < gap * (g && a.compare < .5 ? 1.4 : 1) ? 'hidden' : ''
      if (ticks[i].style.visibility !== visibility) ticks[i].style.visibility = visibility
    }
    if (guide.firstElementChild.textContent !== text) guide.firstElementChild.textContent = text
    show(guide.firstElementChild, fade(.619, .645, p))
    if (guide.style.left !== x + '%') guide.style.left = x + '%'
    show(guide, (1 - fade(.69, .715, p) + fade(.765, .79, p)) * fade(.558, .58, p) *
      (g ? 1 : 1 - a.compare))
    return index
  }
  return { update, reset }
}

function comb(canvas, lines, signal) {
  const hand = { x: 0, y: 0, dx: 0, dy: 0, inside: false, id: null, tail: 0, pulse: 0 }
  let box, originX, originY
  function locate(e) {
    hand.x = e.offsetX ?? (e.clientX - box.left)
    hand.y = e.offsetY ?? (e.clientY - box.top)
    hand.inside = true
    hand.tail = .98
  }
  function release(e) {
    if (e && hand.id !== e.pointerId) return
    const id = hand.id
    hand.id = null
    if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
    if (!e || e.pointerType !== 'mouse' || e.type !== 'pointerup') hand.inside = false
  }
  on(canvas, 'pointerdown', e => {
    if (hand.id !== null || !e.isPrimary || e.button !== 0) return
    box = canvas.getBoundingClientRect()
    locate(e)
    originX = hand.x
    originY = hand.y
    hand.id = e.pointerId
    hand.pulse = 1
    hand.dx = hand.dy = 0
    canvas.setPointerCapture(e.pointerId)
  }, signal)
  on(canvas, 'pointermove', e => {
    if (!e.isPrimary || (hand.id !== null && hand.id !== e.pointerId)) return
    if (hand.id === null && e.offsetX == null) box = canvas.getBoundingClientRect()
    locate(e)
    if (hand.id !== null) {
      hand.dx = clamp(hand.x - originX, -box.width * .26, box.width * .26)
      hand.dy = clamp(hand.y - originY, -box.height * .22, box.height * .22)
    }
  }, signal, { passive: true })
  on(canvas, 'pointerleave', () => { if (hand.id === null) hand.inside = false }, signal)
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) on(canvas, event, release, signal)

  function reset() {
    release()
    for (const line of lines) line.motion.fill(0)
    hand.tail = hand.pulse = 0
  }
  function step(dt, w, h, dock) {
    const drag = hand.id !== null
    const onSilk = hand.inside && dock < 1
    if (!onSilk && !hand.tail) return
    if (dock === 1 || (!onSilk && (hand.tail -= dt) <= 0)) return reset()
    const reach = Math.min(w * .31, Math.max(64, h * .21)) * (drag ? 1.24 : 1)
    const rx = 1 / (reach * 1.33), ry = 1 / reach
    const force = drag ? 245 : 132
    const dragX = drag ? hand.dx : 0, dragY = drag ? hand.dy : 0
    const damping = Math.exp(-(drag ? 18 : 11) * dt)
    for (const { motion: m, xy } of lines) {
      for (let k = 0; k < count; k++) {
        const i = 6 * k
        const dx = (xy[k * 2] - m[i] + dragX - hand.x) * rx
        const dy = (xy[k * 2 + 1] - m[i + 1] + dragY - hand.y) * ry
        const weight = onSilk ? Math.max(0, 1 - dx * dx - dy * dy) : 0
        const grip = weight * weight
        const tx = grip * (dragX + dx * reach * .09)
        const ty = grip * (dragY + dy * reach * .38 - hand.pulse * reach * .29)

        m[i + 2] = damping * m[i + 2] + dt * force * (tx - m[i])
        m[i + 3] = damping * m[i + 3] + dt * force * (ty - m[i + 1])
        m[i + 5] = damping * m[i + 5] + dt * force * (weight * (drag ? .9 : .54) - m[i + 4])
        m[i] += dt * m[i + 2]
        m[i + 1] += dt * m[i + 3]
        m[i + 4] += dt * m[i + 5]
      }
    }
    hand.pulse *= Math.exp(-dt * 9)
  }
  return { step, reset }
}

function shape(line, a, box, t, entrance, wind, path) {
  const { w, h, left, span, y0, rowHeight, scale } = box
  const { curve, index, lane, row, phase, speed, xy, motion: m } = line
  const { dock, comb, split, braid, bend, bars } = a
  const sway = Math.sin(t * speed + phase)
  const drift = Math.cos(t * speed * .79 + phase)
  const rank = (index + .5) / 100
  const center = y0 + (row + .5) * rowHeight
  const ribbon = center + lane * rowHeight * (.04 + path.weight * .59)
  const stepAt = .27 + row * .078
  const swing = .10 * (1 - dock) * braid
  const finish = clamp(entrance * 1.24 - .24 * (.5 + .5 * sway))
  const end = lerp(-.08, 1.12, finish)
  const early = lerp(-.12, 0, dock)
  const width = lerp(end + .12, 1, dock)
  const offset = (rank - .5) * .395
  const barY = center + lane * Math.min(10 * scale, rowHeight * .12)
  const upper = h * .19
  const lower = h * a.lowerEdge
  const spring = 1 - dock
  for (let k = 0; k <= steps; k++) {
    const u = k / steps
    const r = 4 * k, q = 6 * k
    const x = early + width * u
    const knot = (1 - comb) * (1 - fade(.103 - .53 * comb, .575 - .5 * comb, x + .036 * drift))
    const loose = knot * (1 - clamp(m[q + 4], -.18, 1))
    const bendX = loose * (curve[r] + sway * curve[r + 2]) * fade(-.12, .012, x)
    const noise = curve[r + 1] + drift * curve[r + 3] + .036 * sway
    const y = .425 + offset + loose * (noise * line.radius - offset * .76)

    const dy = y - .425
    const soft = Math.abs(dy) - .19
    const safe = soft > 0 ? Math.sign(dy) * (.19 + .055 * soft / (.055 + soft)) : dy
    let px = lerp(w * (x + bendX), left + span * u, dock)
    let py = h * (.425 + safe)
    if (split > 0) {
      const wave = swing ? Math.sin(u * TAU * 1.2 + row * 1.32 + t * .29 + lane * .38) : 0
      const gate = fade(.12, .84, u)
      const fan = ribbon + h * swing * wave * (1 - .8 * gate)
      const route = fade(.102, .155, u) * (1 - fade(stepAt - .022, stepAt + .022, u))
      const stepY = lerp(ribbon, y0 + rank * rowHeight * 6, route)
      py = lerp(py, lerp(fan, stepY, bend), split)
    }
    px += m[q] * spring
    py += (m[q + 1] + wind * (1 - u) * u * 4 * Math.sin(phase + u * 6)) * spring
    if (bars) {
      px = lerp(px, path.x + path.length * u, bars)
      py = lerp(py, barY, bars)
    }
    xy[2 * k] = px
    xy[2 * k + 1] = clamp(py, upper, lower)
  }
}

function stroke(ctx, xy, straight) {
  ctx.beginPath()
  ctx.moveTo(xy[0], xy[1])
  if (!straight) {
    for (let k = 2; k < xy.length - 2; k += 2) {
      ctx.quadraticCurveTo(xy[k], xy[k + 1], (xy[k] + xy[k + 2]) * .5, (xy[k + 1] + xy[k + 3]) * .5)
    }
  }
  ctx.lineTo(xy[steps * 2], xy[steps * 2 + 1])
  ctx.stroke()
}

function spark(ctx, x, y, size, angle, light) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 3.9)
  halo.addColorStop(0, 'rgba(255,209,78,.65)')
  halo.addColorStop(1, 'rgba(255,185,30,0)')
  ctx.fillStyle = halo
  ctx.fillRect(-4 * size, -4 * size, size * 8, size * 8)
  ctx.fillStyle = light ? '#fff0ac' : '#ffbf36'
  ctx.beginPath()
  ctx.moveTo(0, -1.35 * size)
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(.14 * size, -.14 * size, 1.35 * size, 0)
    ctx.rotate(Math.PI / 2)
  }
  ctx.fill()
  ctx.restore()
}

function lightString(ctx, xy, t, scale, a, w) {
  const gap = w < 600 ? 6 : 3
  const size = Math.max(.8, scale)
  ctx.lineWidth = size
  ctx.strokeStyle = '#ffcb52'
  ctx.fillStyle = '#ffda71'
  for (let k = 2; k < steps - 1; k += gap) {

    const i = k * 2
    const x = (xy[i - 2] + 6 * xy[i] + xy[i + 2]) / 8
    const y = (xy[i - 1] + 6 * xy[i + 1] + xy[i + 3]) / 8
    const fall = (k % 4 === 0 ? 11 : 6) * size
    const angle = Math.sin(t * 1.7 + k) * .16 + clamp((xy[i - 1] - xy[i + 3]) * .02, -.65, .65)
    const endX = x + Math.sin(angle) * fall
    const endY = y + Math.cos(angle) * fall
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(endX, endY)
    ctx.stroke()
    if (k % 4 === 0 || k === 35 || k === 38) {
      spark(ctx, endX, endY, size * (k === 35 || k === 38 ? 10 : 6.6), angle, k !== 35 && k !== 38)
    } else {
      ctx.beginPath()
      ctx.arc(endX, endY, size * 2.75, 0, TAU)
      if (x < w * (.41 - .4 * a.comb)) ctx.stroke()
      else ctx.fill()
    }
  }
}

function paint(ctx, lines, paths, dust, box, a, t, entrance, wind, selected, s) {
  const { w, h, scale, rowHeight, y0 } = box
  ctx.clearRect(0, 0, w, h)
  if (a.dock < 1) {
    ctx.fillStyle = '#e2efff'
    for (const speck of dust) {
      ctx.globalAlpha = (1 - a.dock) * speck.alpha * (.76 + .24 * Math.sin(speck.x * 36 + t))
      ctx.beginPath()
      ctx.arc(speck.x * w + (s.x || 0) * 5 * speck.r,
        ((speck.y + t * .005 * speck.r) % 1) * h + (s.y || 0) * 4 * speck.r, speck.r * scale, 0, TAU)
      ctx.fill()
    }
  }
  const gold = '#ffc238', pearl = '#f2f7ff'
  const light = lerp(w < 600 ? .4 : .68, 1, a.comb)

  for (let j = 0; j < lines.length; j++) {
    const line = lines[j === lines.length - 1 ? leadIndex : j < leadIndex ? j : j + 1]
    const { row, index, xy, tone } = line
    const lead = index === leadIndex
    const lit = row === selected
    const path = paths[row]
    if (a.bars === 1) {
      const y = y0 + (row + .5) * rowHeight + line.lane * Math.min(10 * scale, rowHeight * .12)
      xy[0] = path.x
      xy[1] = xy[steps * 2 + 1] = y
      xy[steps * 2] = path.x + path.length
    } else {
      shape(line, a, box, t, entrance, wind, path)
    }
    const accent = lead && selected < 0
    ctx.strokeStyle = lit || accent ? gold : pearl
    const emphasis = selected < 0 || lit ? 1 : .45
    ctx.globalAlpha = lerp(lead ? 1 - .55 * a.dock : tone * light, .24, a.bars) * emphasis
    ctx.lineWidth = Math.max(.62, scale * (accent ? 1.9 : .78))
    stroke(ctx, xy, a.bars === 1)
    if (lead && a.split < 1) {
      ctx.globalAlpha = 1 - a.split
      lightString(ctx, xy, t, scale, a, w)
    }
  }
  if (a.bars) {
    const depth = Math.min(11 * scale, rowHeight * .137)
    for (const [row, path] of paths.entries()) {
      const y = y0 + (row + .5) * rowHeight
      const lit = row === selected
      ctx.globalAlpha = a.bars * (selected < 0 || lit ? 1 : .62)
      const grad = ctx.createLinearGradient(path.x, y, path.x + path.length, y)
      grad.addColorStop(0, lit ? '#ef9e19' : '#87afff')
      grad.addColorStop(.18, lit ? gold : pearl)
      grad.addColorStop(1, lit ? '#ffdf78' : pearl)
      ctx.fillStyle = grad
      ctx.fillRect(path.x, y - depth / 2, path.length, depth)
      if (lit) spark(ctx, path.x + path.length, y, Math.max(4, depth * .92), 0, true)
    }
  }
  ctx.globalAlpha = 1
}

export function mount(root, plan, api, def) {
  const scene = root.querySelector('.wv-scene')
  const silk = scene.querySelector('.wv-silk')
  const chart = scene.querySelector('.wv-chart')
  const rail = scene.querySelector('.wv-rail')
  const ctx = silk.getContext('2d')
  const data = distribution(plan)
  const random = seeded()
  const lines = threads(data.groups, random)
  const paths = data.groups.map(g => ({ x: 0, length: 0, weight: g.pct / data.axisMax }))
  const dust = Array.from({ length: 76 }, () => ({
    x: random(), y: random(), r: .55 + random() ** 3 * 1.95, alpha: .16 + .57 * random()
  }))
  const brush = comb(silk, lines, api.signal)
  const copy = reading(scene, data, api)
  let box, prev = '', wind = 0, visible = false, disposed = false, reducedMode = false
  function resize() {
    if (disposed) return
    const w = scene.clientWidth, h = scene.clientHeight
    if (!w || !h) { box = null; return }
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(4600000 / (w * h))))
    const width = Math.round(w * ratio), height = Math.round(h * ratio)
    if (silk.width !== width || silk.height !== height) {
      silk.width = width
      silk.height = height
    }
    ctx?.setTransform(width / w, 0, 0, height / h, 0, 0)
    box = {
      w, h, scale: Math.max(.77, Math.min(w / 1440, h / 820)),
      left: chart.offsetLeft + rail.offsetLeft, span: rail.offsetWidth,
      gap: Math.max(48, w * .04) / rail.offsetWidth,
      y0: chart.offsetTop, rowHeight: chart.offsetHeight / paths.length
    }
    brush.reset()
    prev = ''
  }

  function frame(s) {
    if (disposed) return
    if (!s.view) {
      if (visible) {
        brush.reset()
        copy.reset()
        visible = false
        prev = ''
      }
      return
    }
    if (!box) resize()
    if (!box) return
    visible = true
    const reduced = !!s.reduced
    if (reduced !== reducedMode) {
      brush.reset()
      prev = ''
      reducedMode = reduced
    }
    const p = reduced ? (s.p < .36 ? .11 : s.p < .56 ? .52 : s.p < .71 ? .66 : .96) : s.p
    const a = pose(p)
    const entrance = reduced || p > 0 ? 1 : fade(.08, .97, s.view)
    const selected = copy.update(p, entrance, a, reduced, box.gap)
    if (!ctx) return
    const still = reduced || a.bars === 1
    if (still) {
      const stamp = p + '/' + selected
      if (prev === stamp) return
      prev = stamp
    } else prev = ''
    const dt = clamp(s.dt || 1 / 60, .001, .042)
    const v = clamp(s.vel ?? s.v ?? 0, -6, 6)
    wind = lerp(wind, v * 2.7 * box.scale, 1 - Math.exp(-dt * 7))
    if (!reduced) brush.step(dt, box.w, box.h, a.dock)
    const { left, span } = box
    paths.forEach((path, i) => {
      const g = data.groups[i]
      path.x = left + span * g.start / 100 * (1 - a.compare)
      path.length = span * lerp(g.pct / 100, path.weight, a.compare)
    })
    paint(ctx, lines, paths, dust, box, a, reduced ? 0 : s.t, entrance,
      reduced ? 0 : wind, selected, reduced ? {} : s)
  }

  function dispose() {
    if (disposed) return
    disposed = true
    brush.reset()
    silk.width = silk.height = 0
    box = null
  }
  return { frame, resize, dispose }
}
