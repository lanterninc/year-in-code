import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { runInNewContext } from 'node:vm'
import example from '../../skills/year-in-code/references/example-story.json' with { type: 'json' }
import { emitProject } from '../../skills/year-in-code/scripts/lib/emit.mjs'
import { planScenes } from '../../skills/year-in-code/scripts/lib/plan.mjs'

const scenes = planScenes(example)
let dir, index, result
const read = name => readFile(join(dir, name), 'utf8')
const composition = ({ id }) => read(`compositions/${id}.html`)

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'year-emit-'))
  result = await emitProject(example, dir)
  index = await read('index.html')
})
after(async () => { if (dir) await rm(dir, { recursive: true, force: true }) })

test('writes index.html, one composition per scene, hyperframes.json, meta.json and package.json', async () => {
  assert.equal(result.scenes, 13)
  assert.equal(result.seconds, 60)
  assert.match(index, /data-composition-id="main"/)
  assert.deepEqual((await readdir(join(dir, 'compositions'))).sort(), scenes.map(s => s.id + '.html'))
  for (const file of ['hyperframes.json', 'meta.json', 'package.json']) JSON.parse(await read(file))
  const { scripts } = JSON.parse(await read('package.json'))
  for (const key of ['dev', 'check', 'render', 'share']) assert.match(scripts[key], /hyperframes@0\.10\.66 /)
})

test('uses one id for host, scene root and timeline key', async () => {
  for (const scene of scenes) {
    const { id } = scene
    const host = index.match(new RegExp(`<[^>]+data-composition-src="compositions/${id}\\.html"[^>]*>`))?.[0]
    const file = await composition(scene)
    for (const tag of [host, file.match(new RegExp(`<[^>]+data-composition-id="${id}"[^>]*>`))?.[0]]) {
      assert.ok(tag?.includes(` id="${id}"`) && tag.includes(`data-composition-id="${id}"`), id)
    }
    assert.ok(file.includes(`window.__timelines["${id}"]`))
    assert.equal(file.match(/gsap\.timeline\(/g)?.length, 1)
    for (const [, name] of file.matchAll(/\sid="([^"]+)"/g)) assert.ok(name.startsWith(id))
  }
})

test('puts everything in each scene file inside one template element', async () => {
  for (const scene of scenes) {
    const file = await composition(scene)
    assert.match(file, /^\s*<template>[\s\S]*<\/template>\s*$/)
    assert.equal(file.match(/<\/?template>/g).length, 2)
  }
})

test("the card deck never renders an earlier card's start state at time zero", async () => {
  const html = await composition(scenes.find(scene => scene.type === 'features'))
  const cards = Array.from(html.matchAll(/class="card"/g), (_, i) => i)
  assert.equal(cards.length, 3)
  // The emitted loop registers one fade-out per hand-over.
  const fades = []
  const timeline = {
    fromTo(target, from, to) {
      if (cards.includes(target) && from.autoAlpha === 1 && to.autoAlpha === 0) {
        fades.push([target, to.immediateRender])
      }
    },
  }
  const select = selector => selector === '.card' ? cards : []
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], {
    window: {},
    document: { getElementById: () => ({ querySelectorAll: select }) },
    gsap: { utils: { selector: () => select }, timeline: () => timeline },
  })
  assert.deepEqual(fades, [[0, false], [1, false]])
})

test('emits nothing non-deterministic', async () => {
  for (const file of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (file.isFile()) assert.doesNotMatch(await readFile(join(file.parentPath, file.name), 'utf8'),
      /Date\.now|Math\.random|fetch\s*\(|setTimeout|setInterval|\.from\s*\(/, file.name)
  }
})

test('copies only the pictures the story uses', async () => {
  const assets = (await readdir(join(dir, 'assets'), { recursive: true })).filter(f => f.includes('.'))
  assert.deepEqual(assets.map(f => f.split('/').at(-1)).sort(), ['koala.svg', 'lantern-logo.svg', 'seal.svg', 'tiger.svg'])
})

test('marker animals are copied into the project', async t => {
  const project = await mkdtemp(join(tmpdir(), 'year-markers-'))
  t.after(() => rm(project, { recursive: true, force: true }))
  const entry = structuredClone(example.scenes.find(scene => scene.type === 'percentile'))
  entry.markers[0].animal = 'elephant'
  entry.markers.push(
    { label: 'Seal', animal: 'seal', value: 306, you: false },
    { label: 'Median', value: 156, you: false },
  )
  const story = { ...example, scenes: [example.scenes[0], entry, example.scenes.at(-1)] }
  await emitProject(story, project)
  assert.deepEqual((await readdir(join(project, 'assets/animals'))).sort(), ['elephant.svg', 'seal.svg'])
  const html = await readFile(join(project, 'compositions/s02-percentile.html'), 'utf8')
  for (const animal of ['elephant', 'seal']) {
    assert.ok(html.includes(`src="assets/animals/${animal}.svg"`))
    assert.match(await readFile(join(project, 'assets/animals', animal + '.svg'), 'utf8'), /<svg/)
  }
  assert.equal(html.match(/<img id="s02-percentile-avatar-/g).length, 2)
})

test('the curve grows, fills, drops its markers and holds the headline for the last 1.25 seconds', async () => {
  const scene = scenes.find(scene => scene.type === 'percentile')
  const html = await composition(scene)
  const effects = new Map()
  const select = selector => selector.startsWith('.day-') ? [selector] : []
  const timeline = {
    fromTo([selector], from, to, start) {
      effects.set(selector, { start, end: start + to.duration + to.stagger.amount, from, to })
    },
  }
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], {
    window: {},
    document: { getElementById: () => ({ querySelectorAll: select }) },
    gsap: { utils: { selector: () => select }, timeline: () => timeline },
  })
  const growth = effects.get('.day-column')
  const fill = effects.get('.day-column.filled')
  const markers = effects.get('.day-block')
  const headline = effects.get('.day-heading')
  assert.equal(growth.from.scaleY, 0)
  assert.ok(growth.end <= fill.start)
  assert.equal(fill.to.immediateRender, false)
  assert.equal(fill.to.opacity, 1)
  assert.ok(fill.end <= markers.start)
  assert.ok(markers.end <= headline.start + 1e-9)
  assert.ok(headline.end <= scene.duration - 1.25)
})

const team = scenes.find(scene => scene.type === 'team')

async function teamWithAnimal(t, animal) {
  const story = structuredClone(example)
  story.scenes.find(scene => scene.type === 'team').members.find(member => member.you).animal = animal
  const project = await mkdtemp(join(tmpdir(), 'year-team-'))
  t.after(() => rm(project, { recursive: true, force: true }))
  await emitProject(story, project)
  const html = await readFile(join(project, 'compositions', team.id + '.html'), 'utf8')
  return { project, html }
}

function highlightedRow(html) {
  return html.split('class="chart-row ').find(row => row.startsWith('selected"'))
}

test('a highlighted member with an animal gets its picture', async t => {
  const { project, html } = await teamWithAnimal(t, 'elephant')
  assert.match(highlightedRow(html), /src="assets\/animals\/elephant\.svg"/)
  assert.match(await readFile(join(project, 'assets/animals/elephant.svg'), 'utf8'), /<svg/)
})

test('a highlighted member without an animal has no picture', async t => {
  const row = highlightedRow(await composition(team))
  assert.doesNotMatch(row, /<img\b|dodo\.svg/)
  const { html } = await teamWithAnimal(t, 'dodo')
  assert.match(highlightedRow(html), /src="assets\/animals\/dodo\.svg"/)
})

test('never copies the story or stats into the project', async () => {
  assert.deepEqual((await readdir(dir)).sort(),
    ['assets', 'compositions', 'hyperframes.json', 'index.html', 'meta.json', 'package.json'])
  const files = await readdir(dir, { recursive: true })
  assert.ok(files.every(f => !/(story|stats)\.json/.test(f)))
})

test('refuses a non-empty directory without --force', async () => {
  await assert.rejects(emitProject(example, dir), /not empty|non-empty/)
  const forced = join(dir, 'compositions')
  const other = await mkdtemp(join(tmpdir(), 'year-force-'))
  try {
    await writeFile(join(other, 'index.html'), 'old')
    await emitProject(example, other, { force: true })
    assert.equal(await readFile(join(other, 'index.html'), 'utf8'), index)
    assert.deepEqual(await readdir(join(other, 'compositions')), await readdir(forced))
  } finally {
    await rm(other, { recursive: true, force: true })
  }
})

test('declares 1080 by 1920 on the root and every scene', async () => {
  for (const html of [index, ...await Promise.all(scenes.map(composition))]) {
    for (const [tag] of html.matchAll(/<[^>]+data-composition-id="[^"]+"[^>]*>/g)) {
      assert.match(tag, /data-width="1080"/)
      assert.match(tag, /data-height="1920"/)
    }
  }
})
