export function render({ mode, value, baseline, commits, source }, ctx) {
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
