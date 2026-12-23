import test from 'node:test'
import assert from 'node:assert/strict'
import example from '../../skills/year-in-code/references/example-story.json' with { type: 'json' }
import { validateStory, onScreenText, LIMITS } from '../../skills/year-in-code/scripts/lib/story.mjs'

test('accepts the example story', () => {
  assert.deepEqual(validateStory(example), [])
})

test('rejects an unknown scene type, a missing field and a negative number', () => {
  const story = structuredClone(example)
  story.scenes[1].type = 'mystery'
  delete story.scenes[2].daysElapsed
  story.scenes[3].days = -1
  const problems = validateStory(story).join('\n')
  assert.match(problems, /2 mystery/)
  assert.match(problems, /3 calendar.*daysElapsed/)
  assert.match(problems, /4 streak.*days/)
})

test('rejects a story that still has needs', () => {
  for (const needs of [['headline'], []]) {
    const story = structuredClone(example)
    story.scenes[0].needs = needs
    assert.match(validateStory(story).join('\n'), /1 title.*needs/)
  }
})

test('rejects text over twice its limit and accepts text between one and two times', () => {
  const story = structuredClone(example)
  assert.equal(LIMITS.title.headline, 28)
  story.scenes[0].headline = 'x'.repeat(56)
  assert.deepEqual(validateStory(story), [])
  story.scenes[0].headline += 'x'
  assert.match(validateStory(story).join('\n'), /1 title.*headline/)
})

test('rejects a team scene with no you or two yous', () => {
  const story = structuredClone(example)
  const team = story.scenes.find(s => s.type === 'team')
  for (const n of [0, 2]) {
    team.members.forEach((m, i) => { m.you = i < n })
    assert.match(validateStory(story).join('\n'), /11 team.*you/)
  }
})

test('lists every on-screen string', () => {
  const lines = onScreenText(example)
  for (const [i, scene] of example.scenes.entries()) {
    const expected = [...(scene.lines ?? []), ...(scene.items ?? []).map(x => x.label),
      ...(scene.members ?? []).map(x => x.label), ...(scene.stats ?? []).map(x => x.label)]
    if (scene.type === 'percentile') expected.push(scene.source)
    for (const text of expected) {
      assert.ok(lines.some(line => line.scene === `${i + 1} ${scene.type}` && line.text === text), text)
    }
  }
  assert.ok(lines.some(line => line.text === 'Design by Lantern'))
  assert.ok(lines.some(line => line.text === '2,754'))
})

test('validates boundaries, nested entries, dates, ranges and missing images', () => {
  const story = structuredClone(example)
  story.scenes[0] = { type: 'stat', value: 23 }
  story.scenes[2].days[1] = ['2026-02-29', Infinity]
  story.scenes[5].peakHour = 24
  story.scenes[7].share = 1.1
  story.scenes[8].top[0].merged = 0.5
  story.scenes[9].items[0].image = '/missing/image.png'
  story.scenes.at(-1).stats.pop()
  story.scenes.push({ type: 'bars', title: 'Bars', items: [null, {}] })
  const errors = validateStory(story).join('\n')
  for (const pattern of [/1 stat.*title/, /1 stat.*value/, /3 calendar.*date/, /3 calendar.*integer/,
    /6 clock.*peakHour/, /8 agents.*share/, /9 repos.*merged/, /10 features.*image/,
    /13 share.*stats/, /14 bars.*share/, /14 bars.*items/]) assert.match(errors, pattern)
})
