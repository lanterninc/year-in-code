import assert from 'node:assert/strict'
import test from 'node:test'
import { collectStats } from '../../skills/year-in-code/scripts/lib/collect.mjs'

function pull(number, language = 'Go', repo = 'org/app') {
  return {
    number, title: 'Feat(ui): share', additions: 12, deletions: number, mergedAt: '2026-03-24T01:30:00Z',
    repository: { nameWithOwner: repo, isPrivate: true, primaryLanguage: language && { name: language } },
  }
}

function fixtures(pulls = [pull(1)]) {
  const days = Array.from({ length: 84 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
    contributionCount: i === 81 ? 7 : 0,
  }))
  const viewer = {
    login: 'octo', name: 'Mona Lisa', databaseId: 42,
    contributionsCollection: {
      totalCommitContributions: 6,
      contributionCalendar: { totalContributions: 7, weeks: [{ contributionDays: days }] },
    },
  }
  const counts = new Map([
    ['is:pr reviewed-by:octo -author:octo created:2026-01-01..2026-03-24', 4],
    ['is:pr is:merged org:org merged:2026-01-01..2026-03-24', 20],
    ['is:pr is:merged org:org author:octo merged:2026-01-01..2026-03-24', 1],
    ['is:pr is:merged org:org author:hubot merged:2026-01-01..2026-03-24', 3],
    ['is:pr is:merged org:org author:zero merged:2026-01-01..2026-03-24', 0],
  ])
  return {
    year: 2026, zone: 'America/Los_Angeles', org: 'org', clones: ['app'], emails: ['extra@work.org'],
    now: () => new Date('2026-03-25T02:30:00Z'),
    sleep: assert.fail,
    async gh(args) {
      assert.equal(args[0], 'api')
      if (args[1] === 'orgs/org/members') {
        assert.ok(args.includes('--paginate'))
        const pages = [[{ login: 'octo' }], [{ login: 'hubot' }, { login: 'zero' }]]
        return args.includes('--slurp') ? JSON.stringify(pages) : pages.map(page => JSON.stringify(page)).join('\n')
      }
      if (args[1] === 'users/octo') return '{"name":"Mona Lisa"}'
      if (args[1] === 'users/hubot') return '{"name":null}'
      if (args[1] === 'users/zero') return '{"name":"Zero"}'
      assert.equal(args[1], 'graphql')
      if (args.some(arg => arg.includes('contributionsCollection'))) {
        assert.ok(args.includes('from=2026-01-01T00:00:00Z'))
        assert.ok(args.includes('to=2026-03-24T23:59:59Z'))
        return JSON.stringify({ data: { viewer } })
      }
      const q = args.find(arg => arg.startsWith('q=')).slice(2)
      if (counts.has(q)) return JSON.stringify({ data: { search: { issueCount: counts.get(q) } } })
      const [, first, last] = q.match(/^is:pr is:merged author:octo merged:(\S+)\.\.(\S+)$/)
      const nodes = pulls.filter(p => p.mergedAt.slice(0, 10) >= first && p.mergedAt.slice(0, 10) <= last)
      const search = { nodes, issueCount: nodes.length, pageInfo: { hasNextPage: false, endCursor: null } }
      return JSON.stringify({ data: { search } })
    },
    async git(cwd, args) {
      assert.equal(cwd, 'app')
      if (args[0] === 'symbolic-ref') return 'origin/main\n'
      if (args[0] === 'config') return 'local@work.org\n'
      assert.equal(args[0], 'log')
      return [
        '42+Octo@users.noreply.github.com', 'octo@users.noreply.github.com', 'extra@work.org', 'local@work.org',
      ].map((email, i) => [i, email, '2026-03-01T10:00:00+01:00', i === 0 ? 'Copilot' : '', ''].join('\0')).join('')
    },
  }
}

test('builds the whole stats object', async () => {
  const stats = await collectStats(fixtures())
  assert.deepEqual(Object.keys(stats).sort(), [
    'schema', 'year', 'asOf', 'zone', 'generatedAt', 'viewer', 'calendar', 'commits',
    'pullRequests', 'languages', 'hours', 'agents', 'team', 'dropped',
  ].sort())
  assert.equal(stats.schema, 1)
  assert.equal(stats.year, 2026)
  assert.equal(stats.asOf, '2026-03-24')
  assert.equal(stats.zone, 'America/Los_Angeles')
  assert.equal(Date.parse(stats.generatedAt), fixtures().now().valueOf())
  assert.deepEqual(stats.viewer, { login: 'octo', name: 'Mona Lisa', firstName: 'Mona' })
  assert.equal(stats.calendar.total, 7)
  assert.equal(stats.calendar.daysElapsed, 83)
  assert.deepEqual(stats.calendar.days[0], ['2026-01-01', 0])
  assert.deepEqual(stats.calendar.days.at(-1), ['2026-03-24', 0])
  assert.deepEqual(stats.commits, { count: 4, source: 'clones', activeDays: 1 })
  assert.equal(stats.hours.commits, 4)
  assert.equal(stats.hours.byHour[10], 4)
  assert.deepEqual(stats.agents, { commits: 4, withAgent: 1, share: 0.25, top: [{ name: 'Copilot', count: 1 }] })
  const summary = { repo: 'org/app', number: 1, private: true, title: 'Feat(ui): share' }
  const biggest = { ...summary, linesChanged: 13 }
  const mergedByHour = Array(24).fill(0)
  mergedByHour[18] = 1
  assert.deepEqual(stats.pullRequests, {
    merged: 1, reviewed: 4, features: 1, biggest, onBusiestDay: [summary], mergedByHour,
    byRepo: [{ repo: 'org/app', private: true, merged: 1, language: 'Go' }],
    featureTitles: [{ ...biggest, mergedAt: '2026-03-24T01:30:00Z' }],
  })
  assert.deepEqual(stats.languages, [{ name: 'Go', share: 1 }])
  assert.deepEqual(stats.dropped, [])
})

test('places a late-evening merge on the right local day and hour', async () => {
  const { pullRequests, calendar } = await collectStats(fixtures())
  assert.equal(calendar.busiestDay.date, '2026-03-23')
  assert.equal(pullRequests.mergedByHour[18], 1)
  assert.equal(pullRequests.onBusiestDay[0].number, 1)
})

test('drops what it cannot count and says why', async () => {
  const stats = await collectStats({ ...fixtures(), clones: [], org: undefined, git: assert.fail })
  for (const field of ['hours', 'agents', 'team']) {
    assert.equal(stats[field], null)
    const reason = field === 'team' ? 'no organisation was given' : 'no local clones were given'
    assert.ok(stats.dropped.some(drop => drop.field === field && drop.reason === reason))
  }
  assert.deepEqual(stats.commits, { count: 6, source: 'github', activeDays: null })
})

test('commit days are null without clones', async () => {
  const stats = await collectStats({ ...fixtures(), clones: [], git: assert.fail })
  assert.equal(stats.calendar.activeDays, 1)
  assert.equal(stats.commits.activeDays, null)
  assert.ok(stats.dropped.some(drop => drop.field === 'commits.activeDays' && drop.reason))
})

test('handles a year with no pull requests', async () => {
  const { pullRequests, languages, dropped } = await collectStats(fixtures([]))
  assert.equal(pullRequests.merged, 0)
  assert.equal(pullRequests.biggest, null)
  assert.deepEqual(languages, [])
  for (const field of ['pullRequests.biggest', 'pullRequests.byRepo', 'pullRequests.featureTitles',
    'pullRequests.onBusiestDay', 'languages']) {
    assert.ok(dropped.some(drop => drop.field === field && drop.reason))
  }
})

test('language shares sum to 1 and skip repos with no language', async () => {
  const stats = await collectStats(fixtures([
    pull(1, null, 'org/unknown'), pull(2, 'Ruby', 'org/b'), pull(3), pull(4), pull(5, 'Go', 'org/c'),
  ]))
  assert.deepEqual(stats.languages, [{ name: 'Go', share: 0.75 }, { name: 'Ruby', share: 0.25 }])
  assert.equal(stats.languages.reduce((sum, language) => sum + language.share, 0), 1)
  assert.equal(stats.pullRequests.byRepo[0].merged, 2)
  assert.equal(stats.pullRequests.byRepo.find(r => r.repo === 'org/unknown').language, null)
})

test('leaves out team members with zero and keeps the org total', async () => {
  const { team } = await collectStats(fixtures())
  assert.equal(team.org, 'org')
  assert.equal(team.total, 20)
  assert.deepEqual(team.members.sort((a, b) => a.login.localeCompare(b.login)), [
    { login: 'hubot', firstName: 'hubot', merged: 3, viewer: false },
    { login: 'octo', firstName: 'Mona', merged: 1, viewer: true },
  ])
})

test('limits ranked lists and normalizes the five displayed languages', async () => {
  const pulls = Array.from({ length: 27 }, (_, i) => pull(i + 1, 'lang' + (i % 6), 'org/' + (i % 6)))
  pulls.at(-1).title = 'fix: bug'
  const { pullRequests, languages } = await collectStats(fixtures(pulls))
  assert.equal(pullRequests.biggest.number, 27)
  assert.equal(pullRequests.features, 26)
  assert.deepEqual(pullRequests.featureTitles.map(p => p.number), Array.from({ length: 20 }, (_, i) => 26 - i))
  assert.deepEqual(pullRequests.onBusiestDay.map(p => p.number), Array.from({ length: 10 }, (_, i) => 27 - i))
  assert.equal(languages.length, 5)
  assert.ok(Math.abs(languages.reduce((sum, l) => sum + l.share, 0) - 1) < 1e-12)
  assert.equal(languages[0].share, 5 / 23)
})
