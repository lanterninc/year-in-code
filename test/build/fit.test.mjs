import test from 'node:test'
import assert from 'node:assert/strict'
import { fitSize } from '../../skills/year-in-code/scripts/lib/fit.mjs'

test('keeps the base size at or under the limit, shrinks above it, and never goes below the minimum', () => {
  const fit = n => fitSize('x'.repeat(n), 20, 100, 34)
  assert.equal(fit(3), 100)
  assert.equal(fit(20), 100)
  assert.equal(fit(25), 80)
  assert.equal(fit(200), 34)
})
