export function render({ date, count: total, lines }, { frame, mast, count, text }) {
  const day = new Date(date).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  })
  return frame(`
    ${mast('Busiest day')}
    <div class="stack">
      ${text(day, 'heavy rise', 98)}
      <div class="date-block">
        ${count(total, 'hero', 264)}
        ${text(total === 1 ? 'contribution' : 'contributions', 'one', 73)}
      </div>
      <div class="merges">
        ${lines.map(line => `<div class="merge">
          <i class="cell gold light"></i>${text(line, 'rise', 55, 'lines')}
        </div>`).join('')}
      </div>
    </div>`, `
    .date-block { padding: 16px 0 38px }
    .merges { display: grid; gap: 26px }
    .merge { display: grid; grid-template-columns: 36px 1fr; gap: 26px; align-items: center }
    .merge:nth-child(even) .cell { background: var(--purple) }`)
}
