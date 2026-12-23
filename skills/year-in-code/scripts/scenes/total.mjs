export function render({ value, label }, { frame, mast, count, text, matrix, year }) {
  const weave = matrix(17, 17 * 8, i => {
    const x = i % 17
    const y = Math.floor(i / 17)
    const ridge = Math.round(3 + 2.6 * Math.cos(x * .53))
    return ['gold', 'high', 'mid', 'low'][y - ridge] ?? (y === ridge - 2 ? 'lilac' : '')
  }, 'wave')
  return frame(`
    ${mast('GitHub activity · ' + year)}
    <div class="stack">
      ${weave}
      <div class="sum">
        ${count(value, 'hero', 308)}
        ${text(label, 'rise', 94, 'label')}
      </div>
    </div>`, `
    .sum { padding: 52px 0 64px }
    .sum .hero { margin-bottom: 26px }`)
}
