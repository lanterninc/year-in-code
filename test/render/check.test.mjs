import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import example from '../../skills/year-in-code/references/example-story.json' with { type: 'json' }
import { emitProject } from '../../skills/year-in-code/scripts/lib/emit.mjs'
import { ANIMALS } from '../../skills/year-in-code/scripts/lib/animals.mjs'

async function check(t, story) {
  const cwd = await mkdtemp(join(tmpdir(), 'year-render-'))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  await emitProject(story, cwd)
  let output
  try {
    output = execFileSync('npx', ['--yes', 'hyperframes@0.10.66', 'check', '--json'],
      { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: 'pipe' })
  } catch (error) {
    if (!error.stdout?.trim().startsWith('{')) throw error
    output = error.stdout
    assert.fail(output)
  }
  const report = JSON.parse(output)
  for (const part of ['lint', 'runtime', 'layout']) {
    assert.equal(report[part].errorCount, 0, JSON.stringify(report[part].findings))
  }
  assert.equal(report.ok, true)
}

// The repository's npm test scans all of test/, including this directory.
if (process.env.npm_lifecycle_event !== 'test') {
  test('the example project passes hyperframes check', t => check(t, example))

  test('long text and big numbers still pass', async t => {
    const story = structuredClone(example)
    const get = type => story.scenes.find(s => s.type === type)
    get('title').headline = 'W'.repeat(56)
    get('total').value = 9876543
    get('total').label = 'W'.repeat(40)
    get('busiestDay').lines.fill('W'.repeat(88))
    get('clock').nickname = 'W'.repeat(40)
    get('pullRequests').biggest.description = 'W'.repeat(88)
    get('repos').top.forEach(item => { item.label = 'W'.repeat(56) })
    get('features').items.forEach(item => { item.label = 'W'.repeat(72) })
    get('team').metric = 'W'.repeat(56)
    get('team').members = Object.values(ANIMALS).flat().slice(0, 12).map(({ id }, i) => ({
      label: 'W'.repeat(28), animal: id, you: i === 3, value: 9876543 - i * 800000,
    }))
    const comparison = story.scenes.findIndex(scene => scene.type === 'percentile')
    story.scenes[comparison] = {
      type: 'percentile', mode: 'percentile', value: 2, commits: 900, baseline: 673, source: 'W'.repeat(120),
    }
    get('share').stats.forEach(stat => { stat.label = 'W'.repeat(36) })
    get('share').cta = 'W'.repeat(96)
    story.scenes.splice(-1, 0,
      { type: 'stat', value: '1234567', label: 'W'.repeat(64), note: 'W'.repeat(120) },
      { type: 'bars', title: 'W'.repeat(64), note: 'W'.repeat(120),
        items: get('team').members.map(({ value, you }) => ({ label: 'W'.repeat(36), highlight: you, value })) },
      { type: 'gallery', title: 'W'.repeat(64), items: [
        { label: 'W'.repeat(72), image: resolve('skills/year-in-code/assets/lantern-logo.svg') },
      ] })
    await check(t, story)
  })
}
