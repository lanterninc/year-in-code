import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeCalendar } from '../../skills/year-in-code/scripts/lib/calendar.mjs'

test('counts a streak across a month boundary', () => {
  const result = summarizeCalendar([
    ['2026-01-30', 2], ['2026-01-31', 1], ['2026-02-01', 3], ['2026-02-02', 1], ['2026-02-03', 0],
  ])
  assert.deepEqual(result.longestStreak, { days: 4, start: '2026-01-30', end: '2026-02-02' })
  assert.equal(result.activeDays, 4)
  assert.equal(result.total, 7)
})

test('keeps the earliest of two equal streaks and two equal busiest days', () => {
  const result = summarizeCalendar([
    ['2026-01-01', 1], ['2026-01-02', 5], ['2026-01-03', 0], ['2026-01-04', 5], ['2026-01-05', 1],
  ])
  assert.deepEqual(result.longestStreak, { days: 2, start: '2026-01-01', end: '2026-01-02' })
  assert.deepEqual(result.busiestDay, { date: '2026-01-02', count: 5 })
})

test('returns nulls for an empty year', () => {
  const result = summarizeCalendar([['2026-01-01', 0], ['2026-01-02', 0]])
  assert.equal(result.longestStreak, null)
  assert.equal(result.busiestDay, null)
  assert.equal(result.total, 0)
  assert.equal(result.activeDays, 0)
})

test('counts days elapsed', () => {
  const days = Array.from({ length: 357 }, (_, i) => [
    new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10), 0,
  ])
  assert.equal(summarizeCalendar(days).daysElapsed, 357)
})

test('does not count a gap as consecutive days', () => {
  const { longestStreak } = summarizeCalendar([['2026-01-02', 3], ['2026-01-04', 2], ['2026-01-05', 2]])
  assert.deepEqual(longestStreak, { days: 2, start: '2026-01-04', end: '2026-01-05' })
})
