import test from 'node:test'
import assert from 'node:assert/strict'
import example from '../../skills/year-in-code/references/example-story.json' with { type: 'json' }
import { DAY_SOURCE } from '../../skills/year-in-code/scripts/lib/benchmark.mjs'
import { planScenes } from '../../skills/year-in-code/scripts/lib/plan.mjs'
import { onScreenText, renderScene, validateStory } from '../../skills/year-in-code/scripts/lib/story.mjs'

const curve = {
  type: 'percentile', mode: 'curve', headline: 'Top 4%', label: 'of developers by days with a commit',
  markers: [{ label: 'Mona', value: 306, you: true }, { label: 'Seal', animal: 'seal', value: 300, you: false }],
  note: '8,967 commits, 13 times the median of 673', source: DAY_SOURCE,
}

function story(entry) {
  return { ...example, scenes: [example.scenes[0], entry, example.scenes.at(-1)] }
}

function plot(markers) {
  const input = story({ ...curve, markers })
  return renderScene(planScenes(input)[1], input, ({ body }) => body)
}

function columns(markers) {
  return [...plot(markers).matchAll(/<div class="day-column( filled)?">(.+?)<\/div>/g)].map(([, filled, cells]) => ({
    filled: !!filled, colors: [...cells.matchAll(/class="cell (\w+)"/g)].map(match => match[1]),
  }))
}

test('a curve scene validates and its text is listed', () => {
  const input = story(curve)
  assert.deepEqual(validateStory(input), [])
  assert.equal(planScenes(input)[1].duration, 5.5)
  assert.deepEqual(onScreenText(input).filter(line => line.scene === '2 percentile').map(line => line.text), [
    'How you compare', 'Top 4%', 'of developers by days with a commit', 'Mona', '306 days', 'Seal', '300 days',
    '0', '100', '200', '300', 'median 156', curve.note, 'Estimate.', DAY_SOURCE,
  ])
})

test('a curve scene rejects a value over 366, a seventh marker and two you markers', () => {
  const [me, other] = curve.markers
  for (const [markers, pattern] of [
    [[{ ...me, value: 367 }], /markers\[0\]\.value/],
    [Array(7).fill(other), /markers.*1 to 6/],
    [[me, { ...other, you: true }], /one marker.*you/],
  ]) {
    assert.match(validateStory(story({ ...curve, markers })).join('\n'), pattern)
  }
})

test('curve fields and marker fields have separate limits and reject extra keys', () => {
  const marker = curve.markers[0]
  const full = {
    ...curve, label: 'L'.repeat(88), headline: 'H'.repeat(20), source: 'S'.repeat(120), note: 'N'.repeat(120),
    markers: [{ ...marker, label: 'M'.repeat(28) }],
  }
  assert.deepEqual(validateStory(story(full)), [])
  for (const field of ['label', 'headline', 'note', 'source']) {
    const invalid = { ...full, [field]: full[field] + 'x' }
    assert.match(validateStory(story(invalid)).join('\n'), new RegExp(field))
  }
  for (const change of [
    { value: -1 }, { value: 1.5 }, { label: 'M'.repeat(29) }, { you: 1 }, { animal: 'missing' }, { extra: 0 },
  ]) {
    const markers = [{ ...marker, ...change }]
    assert.match(validateStory(story({ ...curve, markers })).join('\n'), /markers\[0\]/)
  }
  assert.match(validateStory(story({ ...curve, markers: [] })).join('\n'), /markers/)
  assert.match(validateStory(story({ ...curve, baseline: 673 })).join('\n'), /baseline/)
})

test('a curve scene with no you marker validates', () => {
  const markers = [0, 366].map(value => ({ value, label: 'Seal', you: false }))
  assert.deepEqual(validateStory(story({ ...curve, markers })), [])
  for (const [i, { filled, colors }] of columns(markers).entries()) {
    const marked = i === 0 || i === 36
    assert.equal(filled, marked)
    assert.deepEqual([...new Set(colors)], [marked ? 'gold' : 'lilac'])
  }
})

test('the curve draws 37 columns and the tallest has 14 cells', () => {
  const heights = columns(curve.markers).map(c => c.colors.length)
  assert.equal(heights.length, 37)
  assert.equal(Math.max(...heights), 14)
  assert.equal(Math.min(...heights), 1)
  for (const [i, height] of heights.entries()) {
    const z = (i * 10 - 158) / 66
    assert.equal(height, Math.max(1, Math.round(14 * Math.exp(-.5 * z * z))))
  }
})

test('the you column and the ones left of it are filled', () => {
  const markers = [curve.markers[0], { ...curve.markers[1], value: 331 }]
  const stacks = columns(markers)
  assert.equal(stacks.length, 37)
  for (const [i, { filled, colors }] of stacks.entries()) {
    assert.equal(filled, i <= 30)
    assert.deepEqual([...new Set(colors)], [i === 30 ? 'gold' : 'lilac'])
  }
})

test('close markers land on different rows', () => {
  const html = plot(curve.markers)
  const bottoms = [...html.matchAll(/class="day-block" style="[^"]*bottom:(\d+)px/g)].map(match => Number(match[1]))
  assert.equal(bottoms.length, 2)
  assert.ok(Math.abs(bottoms[0] - bottoms[1]) >= 86)
})

test('six markers can share a column at either edge without overlapping or leaving the safe width', () => {
  for (const value of [0, 366]) {
    const markers = Array(6).fill({ label: 'W'.repeat(14), value, animal: 'seal', you: false })
    const html = plot(markers)
    const rows = new Map()
    const blocks = [...html.matchAll(/class="day-block" style="left:(\d+)px;bottom:(\d+)px;width:(\d+)px/g)]
    assert.equal(blocks.length, 6)
    for (const [, left, bottom, width] of blocks) {
      const right = Number(left) + Number(width)
      assert.ok(Number(left) >= (rows.get(bottom) ?? 0) && right <= 920)
      rows.set(bottom, right)
    }
    assert.equal(rows.size, 3)
    const stems = [...html.matchAll(/class="day-stem" style="left:(\d+)px/g)]
    assert.equal(stems.length, 6)
    for (const [, x] of stems) assert.equal(Number(x), value === 0 ? 10 : 910)
  }
})

test('the example story still validates', () => {
  assert.deepEqual(validateStory(example), [])
  assert.deepEqual(example.scenes.find(scene => scene.type === 'percentile'), {
    type: 'percentile', mode: 'curve', headline: 'Top 20%', label: 'of developers by days with a commit',
    markers: [{ label: 'Mona', value: 217, you: true }], source: DAY_SOURCE,
  })
})

test('the two commit comparison modes keep their fields, text and duration', () => {
  for (const mode of ['multiple', 'percentile']) {
    const entry = { type: 'percentile', mode, value: 2, commits: 1346, baseline: 673, source: 'GitClear' }
    const input = story(entry)
    assert.deepEqual(validateStory(input), [])
    assert.equal(planScenes(input)[1].duration, 4.5)
    const lines = onScreenText(input).map(line => line.text)
    assert.ok(lines.includes(mode === 'multiple' ? "times the median developer's commits" : 'about the top'))
    assert.match(validateStory(story({ ...entry, baseline: null })).join('\n'), /baseline/)
  }
})
