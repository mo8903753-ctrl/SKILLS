const clamp = n => Math.min(1, Math.max(0, n))
function smooth(n) {
  const t = clamp(n)
  return t*t*(3 - 2*t)
}
const noop = () => {}
const empty = {frame:noop, resize:noop, dispose:noop}
const all = (root, selector) => Array.from(root.querySelectorAll(selector))

function strips(nodes, put) {
  const shares = nodes.map(el => parseFloat(el.style.width) / 100)
  let left = 0
  shares.forEach((share, i) => {
    if (!(share > 0)) return
    const el = nodes[i]
    put(el, 'offset', (-100 * left / share).toFixed(4) + '%')
    put(el, 'stretch', (1 / share - 1).toFixed(5))
    put(el, 'level', (100 * ((i + .5) / nodes.length - .5)).toFixed(4) + '%')
    put(el, 'squash', (1 - 1 / nodes.length).toFixed(5))
    left += share
  })
}

function wave(value, i, count, horizontal) {
  const m = Math.abs(value)
  const points = [horizontal ? '0 0' : '0 100%']
  for (let k = 0; k <= 12; k++) {
    const u = k / 12, x = (i + u) / count
    const crest = Math.sin(Math.PI * (2.5 * x + 1.65 * value))
    const depth = m * (49 + 24 * crest + 14 * (value > 0 ? x : 1 - x))
    const edge = (100 * u).toFixed(2) + '%'
    points.push(horizontal ? (100 - depth).toFixed(2) + '% ' + edge : edge + ' ' + depth.toFixed(2) + '%')
  }
  points.push(horizontal ? '0 100%' : '100% 100%')
  return 'polygon(' + points.join(',') + ')'
}

function threads() {
  let paths = ''
  for (let k = -5; k <= 5; k++) {
    paths += `<path d="M0 40 C80 40 88 ${40 + 12*k} 164 ${40 + 6*k} S258 40 320 40"/>`
  }
  const svg = `<svg xmlns="LINK_SLOT" viewBox="0 0 320 80" preserveAspectRatio="none" fill="none" stroke="black" stroke-width="1.1">${paths}</svg>`
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
}

const score = {
  rewards({group, put, plan}) {
    group('.reward-top h2')
    group('.reward-slice>div')
    const rows = group('.reward-ledger tbody tr')
    plan.rewards.forEach(({pct}, i) => {
      if (rows[i]) put(rows[i], 'portion', pct + '%')
    })
    group('.reward-notes p:first-child')
  },
  expenses({group, find, put, plan}) {
    group('.bs-title h2')
    group('.bs-hbar')
    strips(find('.bs-hbar i'), put)
    const rows = group('.bs-ledger tbody tr')
    plan.budget.forEach(({amount}, i) => {
      if (!rows[i] || !(plan.marketing > 0)) return
      put(rows[i], 'portion', (100 * amount / plan.marketing).toFixed(4) + '%')
    })
  },
  deposit({group, find, add}) {

    const desk = find('.dp-stubs')[0]
    for (const paper of find('.dp-stubs .bs-paper')) {
      all(paper, '.bs-amount,dl>div,.bs-code').forEach((el, i) => add(el, (i-3)*.024, desk))
    }
    group('.dp-copy h2')
    group('.dp-dates>div')
    group('.lead-audit aside', .095)
  },
  spend({group, find, add}) {
    group('.pm-head h2')
    group('.pm-chart figcaption')
    for (const bars of find('.pm-bars')) {
      const fills = all(bars, 'button>b')
      const test = !!bars.closest('.pm-test')
      fills.forEach((el, i) => add(el, 0, bars, {i, count:fills.length, test}))
    }
    group('.pm-task')
  },
  allocation({group}) {
    group('.pm-head h2')
    group('.pm-split>div:first-child')
    group('.pm-strip b', .046)
    group('.pm-list>div')
    group('.pm-geo>div:not(:first-child)')
    group('.pm-wheel', .08)
  },
  audiences({group, put, find}) {
    group('.pm-head h2')
    const grid = find('.pm-grid')[0]
    if (grid) put(grid, 'threads', threads())
    group('.pm-grid>div', .055, 3)
    group('.pm-split>h3')
    group('.pm-follow p', .032, 3)
  },
  benchmark({group}) {
    group('.pm-head h2')
    group('.pm-metrics>div', .1)
    group('.pm-table tbody tr')
  },
  'matrix-table'({group, find, put, add, plan}) {
    group('.net-table h2')
    const rows = find('.kol-ledger tbody tr')
    for (const row of rows) {
      const cells = Array.from(row.children)
      if (Number(cells[0]?.textContent.replace(/[^0-9]/g, '')) === plan.target)
        put(row, 'paper', 'var(--ks-choice)')
      cells.slice(1).forEach((cell, i) => add(cell, (i - 2) * .05, row))
    }
    group('.kol-grid-notes p', .11)
  },
  creators({group}) {
    group('.network-title h2')

    group('.creator-media', .075, 3)
    group('.creator-name', .055, 3)
    group('.creator-meta', .04, 3)
  },
  brief({group}) {
    group('.agenda-heading h2')
    group('.agenda-list article')
  },
  decision({group}) {
    group('.last-view h2')
    group('.decision-ladder')
    group('.delta-plan h3')
    group('.delta-bill>div:first-child')
    group('.delta-tape')
    group('.delta-bill dl>div')
    group('.delta-plan h4')
  }
}

export function mountSheets(rec, plan) {
  const root = rec.el, signal = rec.localCtrl?.signal
  const id = rec.def.id
  if (!Object.hasOwn(score, id) || signal?.aborted || root.classList.contains('ks-sheet')) return empty
  const layers = [], anchors = new Map(), props = []
  const find = selector => all(root, selector)
  function put(el, name, value) {
    const key = '--ks-' + name
    el.style.setProperty(key, value)
    props.push([el, key])
  }
  function add(el, delay = 0, anchor = el, plot = null) {
    if (!anchor) return
    if (!anchors.has(anchor)) anchors.set(anchor, {y:0, height:0})
    layers.push({el, delay, box:anchors.get(anchor), plot, last:0})
  }
  function group(selector, interval = 0, columns = 1) {
    const nodes = find(selector)
    const n = columns === 1 ? nodes.length : columns
    nodes.forEach((el, i) => add(el, ((i % n) - (n-1)/2) * interval))
    return nodes
  }
  score[id]({add, group, put, plan, find})
  root.classList.add('ks-sheet')

  let dirty = true, dead = false, painted = false, paused = false
  let previous = null, width = 0, height = 0, extent = 0
  let strength = 0, idle = 0, timer = 0, deadline = 0

  function measure() {
    for (const [anchor, box] of anchors) {
      let el = anchor, y = 0
      while (el && el !== root) {
        y += el.offsetTop
        el = el.offsetParent
      }
      box.y = y
      box.height = anchor.offsetHeight
    }
    dirty = false
  }
  function apply(layer, value) {
    const {el, plot} = layer
    const key = Math.round(value * 512)
    if (layer.last === key) return
    const prop = plot ? '--ks-wave' : '--ks-turn'
    if (!key) {
      el.style.removeProperty(prop)
      el.classList.remove('ks-fold')
    } else {
      if (!layer.last) el.classList.add('ks-fold')
      el.style.setProperty(prop, plot
        ? wave(key/512, plot.i, plot.count, plot.test && width <= 600)
        : String(key/512))
    }
    layer.last = key
  }
  function clear() {
    if (painted) for (const layer of layers) apply(layer, 0)
    painted = false
    strength = idle = 0
    if (timer) clearTimeout(timer)
    timer = 0
  }

  function settle() {
    timer = 0
    const left = deadline - performance.now()
    if (left > 1 && !dead) timer = setTimeout(settle, left)
    else clear()
  }
  function resize() {
    clear()
    previous = null
    dirty = true
  }
  function frame(s) {
    if (dead) return
    const {top, bottom, w, h, view, reduced} = s
    const size = bottom - top
    if (width !== w || height !== h || Math.abs(extent - size) > 1) {
      width = w
      height = h
      extent = size
      resize()
    }
    const dy = previous === null ? 0 : Math.abs(previous - top)
    previous = top

    if (reduced || paused || !view || !(h > 0) || !Number.isFinite(size) ||
        Math.abs(top) <= 1 || dy > h * .32) {
      clear()
      return
    }
    if (dy < .01 && !painted) return
    const dt = Math.min(.08, Math.max(.001, s.dt || 1/60))
    if (dy < .01) {
      idle += dt
      if (idle >= .245) return clear()
    } else {
      strength *= 1 - smooth((idle - .025) / .22)
      idle = 0
      const speed = clamp(dy / (dt * 115))
      strength += (speed - strength) * Math.min(1, 11*dt + dy / 75)
      deadline = performance.now() + 285
      if (!timer) timer = setTimeout(settle, 285)
    }
    if (dirty) measure()
    const gain = strength * (1 - smooth((idle - .025) / .22))
    painted = false
    for (const layer of layers) {
      const {box, delay} = layer
      const y = (top + box.y) / h
      const reach = box.height / h
      if (y > 1.06 || y + reach < -.06) {
        if (layer.last) apply(layer, 0)
        continue
      }
      const edge = Math.min(.125, reach * .32)
      const lag = delay * (s.mobile ? .45 : 1)
      const enter = smooth((y + edge - .49 + lag) / .57)
      const leave = smooth((.38 - (y + reach - edge) - lag) / .45)
      apply(layer, (enter - leave) * gain)
      if (layer.last) painted = true
    }
  }
  function focus(e) {
    paused = e.target !== root
    clear()
  }
  function blur() { paused = false }
  function press(e) {
    if (e.target.closest?.('a,button,.table-wrap')) clear()
  }
  function dispose() {
    if (dead) return
    dead = true
    clear()
    root.removeEventListener('focusin', focus)
    root.removeEventListener('focusout', blur)
    root.removeEventListener('pointerdown', press)
    signal?.removeEventListener('abort', dispose)
    root.classList.remove('ks-sheet')
    for (const [el, key] of props) el.style.removeProperty(key)
    props.length = layers.length = 0
    anchors.clear()
  }
  root.addEventListener('focusin', focus)
  root.addEventListener('focusout', blur)
  root.addEventListener('pointerdown', press, {passive:true})
  signal?.addEventListener('abort', dispose, {once:true})
  return {frame, resize, dispose}
}
