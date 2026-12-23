export function render({ days, start, end }, { frame, mast, count, text, matrix }) {
  const columns = Math.max(7, Math.ceil(Math.sqrt(days * 1.9)))
  const slots = Math.max(columns, Math.ceil(days / columns) * columns)
  const chain = matrix(columns, slots, i => i >= days ? '' : i === days - 1 ? 'lilac' : 'gold', 'chain')
  const date = s => new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return frame(`
    ${mast('Longest streak')}
    <div class="stack">
      ${count(days, 'hero', 272)}
      ${text(days === 1 ? 'day in a row' : 'days in a row', 'rise heavy', 104)}
      ${chain}
      ${text(date(start) + ' to ' + date(end), 'mono rise one', 46)}
    </div>`, `
    .chain { gap: ${columns > 16 ? 4 : 12}px; margin: 20px 0 }`)
}
