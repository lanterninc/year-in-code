export function summarizeCalendar(days) {
  let total = 0
  let activeDays = 0
  let streak = 0
  let longestStreak = null
  let busiestDay = null

  for (const [i, [date, count]] of days.entries()) {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new Error(`Invalid contribution count for ${date}`)
    }
    if (count === 0) {
      streak = 0
      continue
    }
    total += count
    activeDays++
    if (streak && Date.parse(date) - Date.parse(days[i - 1][0]) !== 86_400_000) streak = 0
    streak++
    if (streak > (longestStreak?.days ?? 0)) {
      longestStreak = { days: streak, start: days[i - streak + 1][0], end: date }
    }
    if (count > (busiestDay?.count ?? 0)) busiestDay = { date, count }
  }

  return { total, activeDays, daysElapsed: days.length, longestStreak, busiestDay }
}
