import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, writeFile, copyFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { main } from '../../skills/year-in-code/scripts/build.mjs'
import { onScreenText } from '../../skills/year-in-code/scripts/lib/story.mjs'
import example from '../../skills/year-in-code/references/example-story.json' with { type: 'json' }

async function run(t, args, story = example, stats = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'year-cli-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const project = join(dir, 'project')
  const input = join(dir, 'story.json')
  const data = join(dir, 'stats.json')
  await writeFile(input, JSON.stringify(story))
  await writeFile(data, JSON.stringify(stats))
  await copyFile(resolve('skills/year-in-code/assets/lantern-logo.svg'), join(dir, 'picture.svg'))
  let out = '', err = ''
  const code = await main([input, project, '--stats', data, ...args], {
    stdout: { write(s) { out += s } }, stderr: { write(s) { err += s } },
  })
  return { out, err, code, project }
}

test('--list prints every on-screen line and writes nothing', async t => {
  const { out, err, code, project } = await run(t, ['--list'])
  assert.equal(code, 0, err)
  assert.equal(out, onScreenText(example).map(({ scene, text }) => `${scene}: ${text}\n`).join(''))
  await assert.rejects(readdir(project), { code: 'ENOENT' })
})

test('stops on private text and writes nothing', async t => {
  const stats = { pullRequests: { biggest: { private: true, title: 'Fixed cart totals' } } }
  const { out, err, code, project } = await run(t, [], example, stats)
  assert.equal(code, 1)
  assert.equal(out, '')
  assert.match(err, /contains private text "Fixed cart totals"/)
  await assert.rejects(readdir(project), { code: 'ENOENT' })
})

test('prints the summary line on success', async t => {
  const { out, err, code } = await run(t, [])
  assert.equal(code, 0, err)
  assert.equal(out, 'year-in-code 0.1.0 · 13 scenes · 60 seconds\n')
})

test('validates before --list and prints one problem per line', async t => {
  const story = structuredClone(example)
  story.scenes[1].value = -1
  story.scenes[3].days = '1'
  const { out, err, code, project } = await run(t, ['--list'], story)
  assert.equal(code, 1)
  assert.equal(out, '')
  assert.match(err, /^2 total.*\n4 streak.*\n$/)
  await assert.rejects(readdir(project), { code: 'ENOENT' })
})

test('screenshots are anchored to the top', async t => {
  const story = structuredClone(example)
  for (const item of story.scenes[9].items) item.image = 'picture.svg'
  const { err, code, project } = await run(t, [], story)
  assert.equal(code, 0, err)
  const html = await readFile(join(project, 'compositions/s10-features.html'), 'utf8')
  assert.match(html, /\.phone\s+img\s*\{[^}]*object-position:\s*top\b/)
})

test('resolves image paths beside the story and escapes data in the template', async t => {
  const story = structuredClone(example)
  story.scenes[9].items = [{ label: 'A </script> & </template>', image: 'picture.svg' }]
  const { err, code, project } = await run(t, [], story)
  assert.equal(code, 0, err)
  const html = await readFile(join(project, 'compositions/s10-features.html'), 'utf8')
  assert.equal(html.match(/<\/template>/g).length, 1)
  assert.equal(html.match(/<\/script>/g).length, 1)
  assert.doesNotMatch(html, /year-cli-/)
  const src = html.match(/src="(assets\/[^"]+\.svg)"/)[1]
  assert.match(await readFile(join(project, src), 'utf8'), /<svg/)
})
