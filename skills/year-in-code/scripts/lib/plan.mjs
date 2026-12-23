export const CARD_SECONDS = 2.4

const lengths = {
  title: 3, total: 4, calendar: 5, streak: 3.5, busiestDay: 4.5, clock: 5,
  pullRequests: 4.5, agents: 4.5, repos: 4.5, team: 5.5, percentile: 4.5,
  share: 5.5, stat: 3.5, bars: 5,
}

function seconds({ type, items, mode }) {
  if (type === 'percentile' && mode === 'curve') return 5.5
  if (type === 'features') return items.length ? 2.5 + CARD_SECONDS * items.length : 3.5
  if (type === 'gallery') return 1.5 + CARD_SECONDS * items.length
  return lengths[type]
}

export function planScenes({ scenes }) {
  const durations = scenes.map(seconds)
  const sum = () => durations.reduce((a, b) => a + b, 0)
  if (sum() > 60) {
    // Pin scenes that hit the floor, then rescale the remaining flexible time.
    let budget = 60
    let flexible = []
    scenes.forEach(({ type }, i) => {
      if (type === 'title' || type === 'share') budget -= durations[i]
      else flexible.push(i)
    })
    if (budget < flexible.length * 2.5) throw new Error('the story is too long')
    while (flexible.length) {
      const factor = budget / flexible.reduce((n, i) => n + durations[i], 0)
      const free = flexible.filter(i => durations[i] * factor >= 2.5)
      if (free.length === flexible.length) {
        for (const i of free) durations[i] *= factor
        // Absorb floating point drift before the fixed closing card.
        durations[free.at(-1)] += 60 - sum()
        break
      }
      for (const i of flexible) {
        if (free.includes(i)) continue
        durations[i] = 2.5
        budget -= 2.5
      }
      flexible = free
    }
  }
  let time = 0
  return scenes.map((entry, i) => {
    const id = 's' + String(i + 1).padStart(2, '0') + '-' + entry.type
    const start = time
    time += durations[i]
    return { id, type: entry.type, start, duration: durations[i], entry }
  })
}
