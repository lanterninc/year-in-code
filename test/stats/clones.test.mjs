import assert from 'node:assert/strict'
import test from 'node:test'
import { readClones } from '../../skills/year-in-code/scripts/lib/clones.mjs'

function commit(hash, { email = 'ME@example.org', date = '2026-03-23T21:15:00-07:00', trailers = [] } = {}) {
  return [hash, email, date, trailers.join('\n'), ''].join('\0')
}

function read(logs, fallback = false) {
  return readClones({
    clones: Object.keys(logs), emails: ['me@example.org'], year: 2026,
    async git(cwd, args) {
      switch (args[0]) {
        case 'config':
          assert.equal(args.at(-1), 'user.email')
          return 'local@example.org\n'
        case 'symbolic-ref':
          assert.deepEqual(args.slice(1), ['--short', 'refs/remotes/origin/HEAD'])
          if (fallback) throw new Error('no origin')
          return 'origin/main\n'
        case 'rev-parse':
          assert.ok(fallback)
          assert.deepEqual(args.slice(1), ['--abbrev-ref', 'HEAD'])
          return 'work\n'
        case 'log':
          assert.ok(args.includes(fallback ? 'work' : 'origin/main'))
          assert.ok(args.includes('-z'))
          assert.ok(args.includes('--format=%H%x00%ae%x00%aI%x00%(trailers:key=Co-authored-by,valueonly,unfold,separator=%x0a)'))
          return logs[cwd]
        default:
          assert.fail(args.join(' '))
      }
    },
  })
}

test('counts a commit shared by two clones once', async () => {
  const shared = commit('abc', { trailers: ['Cursor'] })
  const result = await read({ a: shared, b: shared + commit('def', { email: 'local@example.org' }) })
  assert.equal(result.commits, 2)
  assert.equal(result.byHour[21], 2)
  assert.equal(result.withAgent, 1)
  assert.deepEqual(result.top, [{ name: 'Cursor', count: 1 }])
})

test("reads the hour from the author's own offset", async () => {
  const result = await read({ a: commit('abc') }, true)
  assert.equal(result.byHour.length, 24)
  assert.equal(result.byHour[21], 1)
  assert.equal(result.byHour[4], 0)
})

test("counts distinct commit days by the author's local date", async () => {
  // All three are January 2 in UTC.
  const result = await read({
    a: commit('a', { date: '2026-01-01T23:30:00-08:00' }),
    b: commit('b', { date: '2026-01-01T23:45:00-08:00' }) +
       commit('c', { date: '2026-01-02T00:15:00-08:00' }),
  })
  assert.equal(result.commits, 3)
  assert.equal(result.activeDays, 2)
})

test('counts agent co-authors once per commit and names each agent', async () => {
  const result = await read({ a: commit('a', { trailers: ['Claude', 'Codex', 'Jane', 'Claude'] }) })
  assert.equal(result.withAgent, 1)
  assert.deepEqual(result.top, [{ name: 'Claude', count: 1 }, { name: 'Codex', count: 1 }])
})

test('ignores other authors and other years', async () => {
  const result = await read({ a:
    commit('a', { email: 'other@example.org' }) +
    commit('b', { date: '2025-12-31T23:00:00-08:00', trailers: ['Claude'] }) +
    commit('c', { date: '2027-01-01T02:00:00+05:00' }) +
    commit('d', { date: '2026-12-31T23:30:00-08:00' }),
  })
  assert.equal(result.commits, 1)
  assert.equal(result.activeDays, 1)
  assert.equal(result.byHour[23], 1)
  assert.equal(result.withAgent, 0)
  assert.deepEqual(result.top, [])
})
