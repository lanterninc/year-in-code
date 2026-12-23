import test from 'node:test'
import assert from 'node:assert/strict'
import example from '../../skills/year-in-code/references/example-story.json' with { type: 'json' }
import { planScenes } from '../../skills/year-in-code/scripts/lib/plan.mjs'

test('gives each scene its seconds from the table', () => {
  const seconds = {
    title: 3, total: 4, calendar: 5, streak: 3.5, busiestDay: 4.5, clock: 5,
    pullRequests: 4.5, agents: 4.5, repos: 4.5, features: 7.3, team: 5.5,
    percentile: 4.5, share: 5.5, stat: 3.5, bars: 5, gallery: 6.3,
  }
  for (const [type, duration] of Object.entries(seconds)) {
    const entry = { type, items: [{}, {}] }
    assert.deepEqual(planScenes({ scenes: [entry] }), [{ id: `s01-${type}`, type, start: 0, duration, entry }])
  }
  assert.equal(planScenes({ scenes: [{ type: 'features', items: [] }] })[0].duration, 3.5)
})

test('features and gallery give each card 2.4 seconds', () => {
  const [features] = planScenes({ scenes: [{ type: 'features', items: [{}, {}, {}] }] })
  const [gallery] = planScenes({ scenes: [{ type: 'gallery', items: [{}, {}] }] })
  assert.equal(features.duration, 9.7)
  assert.equal(gallery.duration, 6.3)
})

test('fits the example into 60 seconds', () => {
  let time = 0
  for (const scene of planScenes(example)) {
    assert.ok(scene.duration >= 2.5)
    assert.equal(scene.start, time)
    time += scene.duration
  }
  assert.ok(time <= 60)
})

test('leaves title and share at full length when shrinking', () => {
  const story = structuredClone(example)
  story.scenes.splice(1, 0, ...Array(6).fill({ type: 'total' }))
  const plan = planScenes(story)
  assert.equal(plan[0].duration, 3)
  assert.equal(plan.at(-1).duration, 5.5)
  assert.equal(plan.at(-1).start, 54.5)
  assert.ok(plan.every(s => s.duration >= 2.5))
})

test('fails when even 2.5 seconds each will not fit', () => {
  assert.throws(() => planScenes({ scenes: Array(25).fill({ type: 'total' }) }), /the story is too long/)
})
