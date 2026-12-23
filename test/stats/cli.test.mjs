import assert from 'node:assert/strict'
import test from 'node:test'
import { main } from '../../skills/year-in-code/scripts/stats.mjs'

const args = ['--out', 'private.json', '--zone', 'UTC']

function github(days = [{ date: '2026-01-01', contributionCount: 0 }]) {
  return async args => {
    assert.deepEqual(args.slice(0, 2), ['api', 'graphql'])
    if (args.some(arg => arg.includes('contributionsCollection'))) {
      const viewer = {
        login: 'octo', name: null, databaseId: 42,
        contributionsCollection: {
          totalCommitContributions: 0,
          contributionCalendar: { totalContributions: 0, weeks: [{ contributionDays: days }] },
        },
      }
      return JSON.stringify({ data: { viewer } })
    }
    return JSON.stringify({ data: { search: { issueCount: 0 } } })
  }
}

async function run(gh, argv = args, overrides = {}) {
  const writes = []
  const waits = []
  let stderr = ''
  const code = await main(argv, {
    gh, git: assert.fail, now: () => new Date('2026-01-01T12:00:00Z'),
    sleep: async ms => waits.push(ms),
    stdout() {},
    stderr: message => { stderr += message },
    writeFile: async (...args) => writes.push(args),
    ...overrides,
  })
  return { code, writes, waits, stderr }
}

test('tells a signed-out person what to run and writes nothing', async () => {
  const { code, stderr, writes } = await run(async () => {
    throw new Error('To get started with GitHub CLI, please run: gh auth login')
  })
  assert.equal(code, 1)
  assert.equal(stderr, 'You are not signed in to GitHub. Run: gh auth login\n')
  assert.deepEqual(writes, [])
})

test('tells a person without gh how to get it and writes nothing', async () => {
  const { code, stderr, writes } = await run(async () => {
    throw Object.assign(new Error('spawn gh ENOENT'), { code: 'ENOENT' })
  })
  assert.equal(code, 1)
  assert.equal(stderr, 'The GitHub CLI (gh) is not installed. Install it from https://cli.github.com and run: gh auth login\n')
  assert.deepEqual(writes, [])
})

test('writes nothing when a rate limit never clears', async () => {
  const { code, stderr, writes, waits } = await run(async () => { throw new Error('abuse detection\ntry later') })
  assert.equal(code, 1)
  assert.deepEqual(writes, [])
  assert.deepEqual(waits, [30000, 60000, 120000])
  assert.match(stderr, /^abuse detection try later\n$/)
})

test('tells the person to try again when GitHub keeps failing and writes nothing', async () => {
  const { code, stderr, writes, waits } = await run(async () => { throw new Error('gh: HTTP 502') })
  assert.equal(code, 1)
  assert.deepEqual(writes, [])
  assert.equal(stderr, 'GitHub is not answering right now (gh: HTTP 502). Wait a few minutes and run this again.\n')
  assert.deepEqual(waits, [5000, 15000, 45000])
})

test('requires --out', async () => {
  const { code, stderr, writes } = await run(assert.fail, [])
  assert.equal(code, 1)
  assert.match(stderr, /usage: .*--out/i)
  assert.deepEqual(writes, [])
})

test('writes the file once on success', async () => {
  const { code, stderr, writes } = await run(github())
  assert.equal(code, 0)
  assert.equal(stderr, '')
  assert.equal(writes.length, 1)
  assert.equal(writes[0][0], 'private.json')
  const stats = JSON.parse(writes[0][1])
  assert.equal(stats.schema, 1)
  assert.equal(stats.year, 2026)
  assert.equal(stats.asOf, '2026-01-01')
  assert.equal(stats.viewer.firstName, 'octo')
  assert.equal(stats.calendar.busiestDay, null)
  assert.equal(stats.pullRequests.merged, 0)
})

test('passes clone paths, repeatable emails and an explicit cutoff to the counter', async () => {
  const paths = []
  const { code, writes } = await run(github(), [
    ...args, '--year', '2026', '--as-of', '2026-01-01', '--clones', 'repo1,repo2',
    '--email', 'a@work.org', '--email', 'b@work.org',
  ], {
    now: () => new Date('2027-04-01T12:00:00Z'),
    async git(path, args) {
      if (args[0] === 'config') return 'default@work.org'
      if (args[0] === 'symbolic-ref') return 'origin/main'
      assert.equal(args[0], 'log')
      paths.push(path)
      const email = path === 'repo1' ? 'a@work.org' : 'b@work.org'
      return [path, email, '2026-01-01T15:04:05+01:00', '', path + 'b', email, '2026-01-02T02:04:05Z', '', ''].join('\0')
    },
  })
  assert.equal(code, 0)
  assert.deepEqual(paths, ['repo1', 'repo2'])
  assert.deepEqual(JSON.parse(writes[0][1]).commits, { count: 2, source: 'clones', activeDays: 1 })
})

test('caps a past leap year at December 31', async () => {
  const days = Array.from({ length: 366 }, (_, i) => ({
    date: new Date(Date.UTC(2024, 0, i + 1)).toISOString().slice(0, 10), contributionCount: 0,
  }))
  const { code, writes } = await run(github(days), [...args, '--year', '2024'])
  assert.equal(code, 0)
  const stats = JSON.parse(writes[0][1])
  assert.equal(stats.asOf, '2024-12-31')
  assert.equal(stats.calendar.daysElapsed, 366)
})

test('fails without writing if a calendar day is missing', async () => {
  const { code, stderr, writes } = await run(github([]))
  assert.equal(code, 1)
  assert.match(stderr, /calendar/i)
  assert.deepEqual(writes, [])
})

test('names the missing contribution calendar and writes nothing', async () => {
  const gh = async () => JSON.stringify({ data: { viewer: {
    login: 'octo', contributionsCollection: { contributionCalendar: null, totalCommitContributions: 0 },
  } } })
  const { code, stderr, writes } = await run(gh)
  assert.equal(code, 1)
  assert.match(stderr, /GitHub.*contribution calendar/i)
  assert.deepEqual(writes, [])
})
