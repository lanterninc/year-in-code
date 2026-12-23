// Percentile and days with a commit, read from GitClear's Annual Days Active chart.
export const DAY_ANCHORS = [
  [10, 75], [20, 96], [30, 116], [40, 136], [50, 156],
  [60, 175], [70, 196], [80, 217], [90, 245], [99, 331],
]
export const DAY_CURVE = { mean: 158, sd: 66, max: 366 }
export const DAY_SOURCE = 'GitClear, 578,917 developer-years of 241 to 10k commits'

export function percentileForDays(days) {
  if (days <= 0) return 0
  let lower = 0
  let start = 0
  for (const [upper, end] of DAY_ANCHORS) {
    if (days <= end) return lower + Math.floor((days - start) * (upper - lower) / (end - start))
    lower = upper
    start = end
  }
  return 99
}
