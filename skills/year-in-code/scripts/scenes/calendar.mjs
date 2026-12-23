const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function render({ activeDays, daysElapsed, days }, { frame, mast, text, count, year }) {
  const counts = new Map(days)
  const max = Math.max(1, ...counts.values())
  const header = mast('Contribution calendar')
  const summary = `<div class="activity">
    ${count(activeDays, 'hero', 200)}
    <div>${text('active days', 'one', 67)}${text('out of ' + daysElapsed.toLocaleString('en-US'), 'mono dim one', 39)}</div>
  </div>`
  const halves = ['', '']
  const labels = ['', '']
  const ramp = ['', 'low', 'mid', 'high', 'gold']
  for (let i = 0; i < Math.min(daysElapsed, 366); i++) {
    const date = new Date(Date.UTC(year, 0, i + 1))
    if (date.getUTCFullYear() !== year) break
    const month = date.getUTCMonth()
    const half = month < 6 ? 0 : 1
    const weekday = date.getUTCDay()
    const row = Math.floor(((date - Date.UTC(year, half * 6, 1)) / 86400000 +
      new Date(Date.UTC(year, half * 6, 1)).getUTCDay()) / 7)
    if (date.getUTCDate() === 1) {
      labels[half] += `<div style="grid-row:${row + 1}">${text(months[month], 'mono dim', 34)}</div>`
    }
    const n = counts.get(date.toISOString().slice(0, 10)) ?? 0
    const shade = ramp[Math.ceil(4 * Math.sqrt(n / max))]
    halves[half] += `<i class="cell day ${shade}" style="grid-area:${row + 1}/${weekday + 1}"></i>`
  }
  return frame(`
    ${header}
    ${summary}
    <div class="halves">
      ${halves.map((cells, i) => `<div class="months">${labels[i]}</div><div class="days">${cells}</div>`).join('')}
    </div>`, `
    .activity { display: grid; grid-template-columns: 400px 1fr; align-items: center; gap: 24px }
    .activity .mono { margin-top: 12px }
    .halves { display: grid; grid-template-columns: 106px 1fr 106px 1fr; gap: 0 20px }
    .days, .months { display: grid; grid-auto-rows: 31px; gap: 5px; align-items: center }
    .days { grid-template-columns: repeat(7, 31px); justify-content: space-between }
    .months:nth-child(3) { padding-left: 18px }
    .day { width: 31px }`, `
    enter('.day', {opacity: .18, scale: .68}, {opacity: 1, scale: 1}, .02, .09, .88, 'power2.out');`)
}
