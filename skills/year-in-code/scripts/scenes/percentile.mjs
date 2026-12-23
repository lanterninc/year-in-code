import { DAY_ANCHORS, DAY_CURVE } from '../lib/benchmark.mjs'

export function render(scene, ctx) {
  if (scene.mode === 'curve') return dayCurve(scene, ctx)
  const { mode, value, baseline, commits, source } = scene
  const { frame, count, mast, text, matrix } = ctx
  const multiple = mode === 'multiple'
  const header = mast('Commit comparison')
  const headline = multiple
    ? count(value, 'hero', 224) + text("times the median developer's commits", 'rise', 74)
    : text('about the top', 'rise', 74) + count(value + '%', 'hero', 224)
  function strip(label, n, color) {
    const length = Math.max(1, Math.round(24 * n / Math.max(commits, baseline, 1)))
    return `<div class="strip">
      <div class="comparison">${text(label, 'mono one', 38)}${count(n, 'right', 44)}</div>
      ${matrix(24, length, () => color)}
    </div>`
  }
  function curve() {
    const marker = Math.round(30 * (1 - Math.min(value, 100) / 100))
    return matrix(31, 31 * 11, i => {
      const x = i % 31
      const y = 10 - Math.floor(i / 31)
      if (x === marker) return 'gold'
      return y < 10 * Math.exp(-(((x - 15) / 7) ** 2)) ? 'lilac' : 'space'
    }, 'curve')
  }
  const chart = multiple
    ? strip('Median developer', baseline, 'lilac') + strip('You', commits, 'gold')
    : curve()
  return frame(`
    ${header}
    <div class="stack">
      <div>${headline}</div>
      <div class="comparison-chart">${chart}</div>
      <div class="estimate">
        ${text(`Estimate. Median of ${baseline.toLocaleString('en-US')} commits a year:`, 'one', 36)}
        <div class="source">${text(source, '', 36, 'source')}</div>
        ${text('Measured before most people coded with agents.', '', 36)}
      </div>
    </div>`, `
    .comparison-chart { margin: 22px 0 }
    .comparison { display: grid; grid-template-columns: 1fr 38%; align-items: baseline; margin-bottom: 18px }
    .strip + .strip { margin-top: 44px }
    .curve { gap: 5px }
    .curve .space { background: transparent }
    .estimate { font-weight: 400; color: var(--dim); display: grid; gap: 8px }
    .source .copy::after { content: "." }`)
}

// 37 stacks of 20px cells with 5px gutters span the 920px safe width.
const width = 920
const pitch = 25
const firstRow = 380
const rowHeight = 106
const column = days => Math.floor(days / 10)
const center = index => 10 + pitch * index
const median = DAY_ANCHORS.find(([percentile]) => percentile === 50)[1]
const heights = Array.from({ length: column(DAY_CURVE.max) + 1 }, (_, i) => {
  const z = (i * 10 - DAY_CURVE.mean) / DAY_CURVE.sd
  return Math.max(1, Math.round(14 * Math.exp(-.5 * z * z)))
})

function placeMarkers(markers) {
  const blocks = markers.map(({ value, label, animal }) => {
    const x = center(column(value))
    const size = Math.min(320, Math.max(176, [...label].length * 23)) + (animal ? 88 : 0)
    return { x, size, left: Math.max(0, Math.min(width - size, x - size / 2)) }
  })
  // Alternate in spatial order, but keep the story order for text and motion.
  const sorted = blocks.toSorted((a, b) => a.x - b.x)
  const gap = 16
  let rows = 1
  while (rows < 3 && sorted.some((a, i) => i + rows < sorted.length &&
      a.left + a.size + gap > sorted[i + rows].left)) rows++
  sorted.forEach((block, i) => {
    block.row = i % rows
    const next = sorted[i + rows]
    if (!next || block.left + block.size + gap <= next.left) return
    // Even six markers in one bin fit as three pairs. Split the space between
    // each pair, leaving both stems on their original columns.
    const split = Math.max(block.size, Math.min(width - next.size - gap, (block.x + next.x - gap) / 2))
    block.left = split - block.size
    next.left = split + gap
  })
  return { blocks, rows }
}

function dayCurve({ headline, label, markers, note, source }, { frame, mast, text, picture }) {
  const { blocks, rows } = placeMarkers(markers)
  const viewer = markers.find(marker => marker.you)
  const cutoff = viewer ? column(viewer.value) : -1
  const marked = new Set(markers.map(marker => column(marker.value)))
  const columns = heights.map((height, i) => {
    const gold = viewer ? i === cutoff : marked.has(i)
    const cell = `<i class="cell ${gold ? 'gold' : 'lilac'}"></i>`
    return `<div class="day-column${gold || i < cutoff ? ' filled' : ''}">${cell.repeat(height)}</div>`
  })
  function marker({ value, label, animal, you }, i) {
    const { x, size, left, row } = blocks[i]
    const bottom = firstRow + row * rowHeight
    const start = heights[column(value)] * pitch
    const end = Math.max(left + 20, Math.min(left + size - 20, x))
    const chip = animal ? `<div class="day-chip">${picture('assets/animals/' + animal + '.svg', 'avatar-' + i, i + 1)}</div>` : ''
    return `<div class="day-marker${you || !viewer ? ' hot' : ''}" data-row="${row}">
      <div class="day-stem" style="left:${x}px;bottom:${start}px;height:${bottom - start - 5}px">
        <i style="left:${Math.min(0, end - x)}px;width:${Math.abs(end - x)}px"></i>
      </div>
      <div class="day-block" style="left:${left}px;bottom:${bottom}px;width:${size}px">
        ${chip}
        <div class="day-name${animal ? '' : ' center'}">
          ${text(label, 'one', 40, 'markers.label')}
          ${text(value + ' days', 'mono dim one', 34)}
        </div>
      </div>
    </div>`
  }
  function tick(days) {
    const x = days === 0 ? 0 : center(days / 10)
    return `<div class="day-tick" style="left:${x}px">${text(days, 'mono dim one', 34)}</div>`
  }
  return frame(`
    <div class="day-comparison">
      ${mast('How you compare')}
      <div class="day-heading">
        ${text(headline, 'hero one', rows === 3 ? 210 : 230, 'headline')}
        ${text(label, '', rows === 3 ? 46 : 54, 'label')}
      </div>
      <div>
        <div class="day-plot" style="height:${firstRow + (rows - 1) * rowHeight + 90}px">
          ${columns.join('')}
          ${markers.map(marker).join('')}
        </div>
        <div class="day-axis">
          ${[0, 100, 200, 300].map(tick).join('')}
          <div class="day-median" style="left:${center(median / 10)}px">
            ${text('median ' + median, 'mono one', 34)}
          </div>
        </div>
      </div>
      <div class="day-details">
        ${note ? text(note, '', 38, 'note') : ''}
        <div class="day-source dim">
          ${text('Estimate.', 'one', 34)}
          ${text(source, source.length <= 60 ? 'one' : '', 34, 'source')}
        </div>
      </div>
    </div>`, `
    .day-comparison { margin: 0 8px; flex: 1; display: flex; flex-direction: column; justify-content: space-between }
    .day-heading, .day-details { display: grid; gap: 10px }
    .day-plot { position: relative; display: flex; align-items: flex-end; gap: 5px }
    .day-column { display: grid; gap: 5px; transform-origin: center bottom; opacity: .22 }
    .day-column .cell { width: 20px }
    .day-column.filled { opacity: 1 }
    .day-marker { display: contents }
    .day-stem { position: absolute; width: 2px; margin-left: -1px; background: currentColor; transform-origin: bottom }
    .day-stem i { position: absolute; height: 2px; background: currentColor }
    .day-block { position: absolute; z-index: 1; display: flex; gap: 12px; align-items: center; background: var(--ground) }
    .day-chip { flex: none; width: 76px; aspect-ratio: 1; position: relative; background: var(--empty); border-radius: 50% }
    .day-chip img { position: absolute; inset: 13%; width: 74%; height: 74%; object-fit: contain }
    .day-name { flex: 1 }
    .day-axis { position: relative; margin-top: 12px; height: 100px; border-top: 2px solid var(--dim) }
    .day-tick, .day-median { position: absolute; top: 10px; transform: translateX(-50%) }
    .day-tick:first-child { transform: none }
    .day-median { top: 56px }
    .day-median::before { content: ""; position: absolute; left: 50%; bottom: 100%; height: 56px; width: 2px; background: currentColor }
    .day-source { display: grid; grid-template-columns: max-content 1fr; gap: 8px; font-weight: 400 }`, `
    enter('.day-column', {scaleY: 0, opacity: .22}, {scaleY: 1, opacity: .22}, 0, .13, .16, 'power2.out');
    enter('.day-column.filled', {opacity: .22}, {opacity: 1, immediateRender: false}, .30, .09, .12);
    enter('.day-axis, .day-details', {opacity: 0}, {opacity: 1}, .08, .14, .16);
    enter('.day-stem', {scaleY: 0}, {scaleY: 1}, .52, .11, .17);
    enter('.day-block', {y: -14, opacity: 0}, {y: 0, opacity: 1}, .55, .10, .17);
    enter('.day-heading', {y: 12, opacity: 0}, {y: 0, opacity: 1}, .82, .17);`)
}
