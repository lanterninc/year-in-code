import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchMergedPulls, isFeatureTitle } from '../../skills/year-in-code/scripts/lib/pulls.mjs'

const year = { login: 'octo', start: '2026-01-01', end: '2026-12-31' }

function search(pulls = [], yearCount = pulls.length) {
  const counts = new Set()
  const pages = []
  async function gh(args) {
    assert.deepEqual(args.slice(0, 2), ['api', 'graphql'])
    const variable = name => args.find(arg => arg.startsWith(name + '='))?.slice(name.length + 1)
    const q = variable('q')
    const [, start, end] = q.match(/^is:pr is:merged author:octo merged:(\S+)\.\.(\S+)$/)
    const matches = pulls.filter(({ mergedAt }) => {
      const date = mergedAt.slice(0, start.length)
      return date >= start && date <= end
    })
    const issueCount = start === year.start && end === year.end ? yearCount : matches.length
    const result = { issueCount }
    if (/first:\s*1\b/.test(variable('query'))) {
      counts.add(q)
    } else {
      assert.match(variable('query'), /first:\s*100\b/)
      assert.ok(counts.has(q), 'read the window count before paging')
      const offset = Number(variable('cursor') ?? 0)
      pages.push({ start, end, issueCount, offset })
      result.nodes = matches.slice(offset, offset + 100)
      result.pageInfo = { hasNextPage: offset + 100 < matches.length, endCursor: String(offset + 100) }
    }
    return JSON.stringify({ data: { search: result } })
  }
  return { gh, pages, counts }
}

function pull(number, mergedAt) {
  return {
    number, title: 'feat: save', additions: 100, deletions: 20, mergedAt,
    repository: { nameWithOwner: 'org/app', isPrivate: true, primaryLanguage: { name: 'Go' } },
  }
}

test('recognises feature titles', () => {
  for (const title of ['feat: x', 'Feat(ui): x', 'feat!: x']) assert.equal(isFeatureTitle(title), true)
  for (const title of ['feature flag cleanup', 'fix: feat parity']) assert.equal(isFeatureTitle(title), false)
})

test('splits a window that holds more than 1,000', async () => {
  const pulls = Array.from({ length: 1500 }, (_, i) =>
    pull(i + 1, i < 750 ? '2026-03-23T11:59:59Z' : '2026-03-23T12:00:00Z'))
  const { gh, pages, counts } = search(pulls)
  const result = await fetchMergedPulls({ ...year, gh })
  assert.equal(result.length, 1500)
  assert.equal(new Set(result.map(p => p.number)).size, 1500)
  assert.ok(counts.has('is:pr is:merged author:octo merged:2026-03-01..2026-03-31'))
  assert.ok(counts.has('is:pr is:merged author:octo merged:2026-03-23..2026-03-23'))
  assert.ok(pages.some(page => page.end === '2026-03-23T11:59:59Z'))
  assert.ok(pages.some(page => page.start === '2026-03-23T12:00:00Z'))
  assert.ok(pages.every(page => page.issueCount <= 1000 && page.offset + 100 <= 1000))
  assert.deepEqual(result.find(p => p.number === 1), {
    repo: 'org/app', number: 1, title: 'feat: save', private: true, language: 'Go',
    mergedAt: '2026-03-23T11:59:59Z', linesChanged: 120,
  })
})

test("fails when the windows do not add up to the year's count", async () => {
  const { gh } = search(Array.from({ length: 9 }, (_, i) => pull(i + 1, '2026-02-03T12:00:00Z')), 10)
  await assert.rejects(fetchMergedPulls({ ...year, gh }), /does not match/)
})

test('checks the distinct repo and number count', async () => {
  const first = pull(1, '2026-01-01T12:00:00Z')
  const second = pull(1, '2026-02-01T12:00:00Z')
  await assert.rejects(fetchMergedPulls({ ...year, gh: search([first, second]).gh }), /does not match/)
  second.repository.nameWithOwner = 'org/other'
  const result = await fetchMergedPulls({ ...year, gh: search([first, second]).gh })
  assert.equal(result.length, 2)
})

test('retries a rate limit and then succeeds', async () => {
  const { gh } = search()
  const waits = []
  const calls = []
  const result = await fetchMergedPulls({
    ...year, sleep: async ms => waits.push(ms),
    async gh(args) {
      calls.push(args)
      if (calls.length <= 2) throw new Error('You have exceeded a secondary rate limit')
      return gh(args)
    },
  })
  assert.deepEqual(result, [])
  assert.deepEqual(waits, [30000, 60000])
  assert.deepEqual(calls[0], calls[1])
  assert.deepEqual(calls[1], calls[2])
})

test('gives up after the third wait', async () => {
  const waits = []
  let calls = 0
  await assert.rejects(fetchMergedPulls({
    ...year, sleep: async ms => waits.push(ms),
    async gh() {
      calls++
      throw new Error('Rate limit exceeded')
    },
  }), /Rate limit/)
  assert.equal(calls, 4)
  assert.deepEqual(waits, [30000, 60000, 120000])
})

test('rejects a non-rate-limit error immediately', async () => {
  await assert.rejects(fetchMergedPulls({
    ...year, sleep: assert.fail, gh: async () => { throw new Error('search unavailable') },
  }), /search unavailable/)
})

test('rejects an incomplete search page with a GitHub error', async () => {
  const { gh } = search([pull(1, '2026-03-01T01:00:00Z')])
  await assert.rejects(fetchMergedPulls({
    ...year,
    async gh(args) {
      const response = JSON.parse(await gh(args))
      delete response.data.search.pageInfo
      return JSON.stringify(response)
    },
  }), /GitHub.*page/i)
})
