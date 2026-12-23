export function render({ title, items, note }, ctx) {
  return barChart(ctx.mast('Breakdown'), ctx.text(title, 'heavy', 84, 'title'), items, note, ctx)
}

export function barChart(header, title, rows, note, ctx) {
  const { frame, text, count, picture } = ctx
  const max = Math.max(1, ...rows.map(row => row.value))
  const dense = rows.length > 7
  const size = dense ? 40 : 55
  const list = rows.map(({ label, value, highlight, animal }, i) => {
    const chip = animal ? `<div class="chip">${picture('assets/animals/' + animal + '.svg', 'avatar-' + i, i + 1)}</div>` : ''
    return `<div class="chart-row ${highlight ? 'selected' : ''}">
      ${chip}
      <div class="bar-data">
        <div class="bar-label">
          ${text(label, 'one', size, 'label')}
          ${count(value, 'right', size)}
        </div>
        <div class="track"><div class="bar grow" style="width:${100 * value / max}%"></div></div>
      </div>
    </div>`
  })
  return frame(`
    ${header}
    ${title}
    <div class="ranking">${list.join('')}</div>
    ${note ? text(note, 'mono dim', 37, 'note') : ''}`, `
    .ranking { display: flex; flex-direction: column; justify-content: space-evenly; flex: 1; gap: 10px }
    .chart-row { display: flex; align-items: center; gap: 25px }
    .chip { width: ${dense ? 65 : 100}px; aspect-ratio: 1; position: relative; background: var(--empty); border-radius: 50% }
    .chip img { position: absolute; inset: 13%; width: 74%; height: 74%; object-fit: contain }
    .bar-data { flex: 1 }
    .bar-label { display: grid; grid-template-columns: 1fr 30%; gap: 18px; align-items: center }
    .track { margin-top: ${dense ? 7 : 16}px }
    .bar { min-width: ${dense ? 16 : 36}px; height: ${dense ? 16 : 36}px; border-radius: ${dense ? 5 : 10}px; background: var(--dim) }
    .selected { color: var(--amber) }
    .selected .bar { background: var(--amber) }`, `
    enter('.chip', {scale: .35, opacity: 0}, {scale: 1, opacity: 1}, .01, .28, .36, 'back.out(1.25)');`)
}
