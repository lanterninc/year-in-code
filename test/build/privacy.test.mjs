import test from 'node:test'
import assert from 'node:assert/strict'
import example from '../../skills/year-in-code/references/example-story.json' with { type: 'json' }
import { checkPrivacy } from '../../skills/year-in-code/scripts/lib/privacy.mjs'

test('flags a private pull request title used as a line', () => {
  const pr = { private: true, title: 'Fixed cart totals' }
  for (const pullRequests of [{ biggest: pr }, { onBusiestDay: [pr] }, { featureTitles: [pr] }]) {
    assert.deepEqual(checkPrivacy(example, { pullRequests }), [
      '5 busiestDay: "Fixed cart totals" contains private text "Fixed cart totals"',
    ])
  }
})

test('flags a private repo name inside a label, in any letter case', () => {
  const byRepo = [{ repo: 'org/TOOLs', private: true }]
  assert.deepEqual(checkPrivacy(example, { pullRequests: { byRepo } }), [
    '9 repos: "octo-tools" contains private text "TOOLs"',
  ])
})

test('ignores a private repo name shorter than 4 characters', () => {
  const byRepo = [{ repo: 'org/app', private: true }]
  assert.deepEqual(checkPrivacy(example, { pullRequests: { byRepo } }), [])
})

test("flags a teammate's first name or login, but not the viewer's", () => {
  const members = [
    { firstName: 'Mona', login: 'Mona', viewer: true },
    { firstName: 'Claude', login: 'octo-tools', viewer: false },
  ]
  const errors = checkPrivacy(example, { team: { members } })
  assert.equal(errors.length, 2)
  assert.match(errors[0], /8 agents.*"Claude"/)
  assert.match(errors[1], /9 repos.*"octo-tools"/)
})

test('passes the example story against stats with no private text in it', () => {
  const pullRequests = { biggest: { title: 'Fixed cart totals', private: false } }
  assert.deepEqual(checkPrivacy(example, { pullRequests, team: null }), [])
})
