import test from 'node:test'
import assert from 'node:assert/strict'
import { percentileForDays } from '../../skills/year-in-code/scripts/lib/benchmark.mjs'

test('interpolates commit days between chart points, rounds down and caps at 99', () => {
  for (const [days, percentile] of [
    [0, 0], [40, 5], [75, 10], [96, 20], [116, 30], [136, 40], [155, 49], [156, 50],
    [175, 60], [196, 70], [217, 80], [245, 90], [306, 96], [331, 99], [366, 99],
  ]) {
    assert.equal(percentileForDays(days), percentile, `${days} days`)
  }
})

test('the percentile never decreases from 0 to 366 days', () => {
  let previous = 0
  for (let days = 0; days <= 366; days++) {
    const percentile = percentileForDays(days)
    assert.ok(Number.isInteger(percentile) && percentile >= previous && percentile <= 99, `${days} days`)
    previous = percentile
  }
})
