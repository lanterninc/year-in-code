import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchMergedPulls, isFeatureTitle } from '../../skills/year-in-code/scripts/lib/pulls.mjs'

const year = { login: 'octo', start: '2026-01-01', end: '2026-12-31' }

function pageSize(args) {
  const query = args.find(arg => arg.startsWith('query='))
  return Number(query.match(/first:\s*(\d+)/)[1])
}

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
    const first = pageSize(args)
    if (first === 1) {
      counts.add(q)
    } else {
      assert.ok(counts.has(q), 'read the window count before paging')
      const offset = Number(variable('cursor') ?? 0)
      pages.push({ start, end, issueCount, offset, first })
      result.nodes = matches.slice(offset, offset + first)
      result.pageInfo = { hasNextPage: offset + first < matches.length, endCursor: String(offset + first) }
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
  assert.ok(pages.every(page => page.issueCount <= 1000 && page.offset + page.first <= 1000))
  assert.deepEqual(result.find(p => p.number === 1), {
    repo: 'org/app', number: 1, title: 'feat: save', private: true, language: 'Go',
    mergedAt: '2026-03-23T11:59:59Z', linesChanged: 120,
  })
})

test('asks for 50 pulls a page', async () => {
  const { gh, pages } = search(Array.from({ length: 1000 }, (_, i) => pull(i + 1, '2026-03-01T01:00:00Z')))
  await fetchMergedPulls({ ...year, gh })
  assert.equal(pages.length, 20)
  assert.ok(pages.every(page => page.first === 50))
})

test('falls back to smaller pages when a page keeps failing', async () => {
  const pulls = Array.from({ length: 1000 }, (_, i) => pull(i + 1, '2026-03-01T01:00:00Z'))
  const { gh, pages } = search(pulls)
  const waits = []
  const result = await fetchMergedPulls({
    ...year, sleep: async ms => waits.push(ms),
    async gh(args) {
      if (pageSize(args) === 50) throw new Error('gh: HTTP 502')
      return gh(args)
    },
  })
  assert.deepEqual(waits, [5000, 15000, 45000])
  assert.equal(pages.length, 50)
  assert.ok(pages.every(page => page.first === 20))
  assert.deepEqual(result.map(p => p.number), pulls.map(p => p.number))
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

test('retries a server error and then succeeds', async () => {
  const { gh } = search()
  const waits = []
  const calls = []
  const result = await fetchMergedPulls({
    ...year, sleep: async ms => waits.push(ms),
    async gh(args) {
      calls.push(args)
      if (calls.length <= 2) throw new Error('gh: HTTP 502')
      return gh(args)
    },
  })
  assert.deepEqual(result, [])
  assert.deepEqual(waits, [5000, 15000])
  assert.deepEqual(calls[0], calls[1])
  assert.deepEqual(calls[1], calls[2])
})

test('gives up on server errors after the third wait with a message the person can act on', async () => {
  const { gh } = search(Array.from({ length: 51 }, (_, i) => pull(i + 1, '2026-03-01T01:00:00Z')))
  const waits = []
  const sizes = []
  await assert.rejects(fetchMergedPulls({
    ...year, sleep: async ms => waits.push(ms),
    async gh(args) {
      if (args.includes('cursor=50')) {
        sizes.push(pageSize(args))
        throw new Error('gh: HTTP 502\n')
      }
      return gh(args)
    },
  }), { message: 'GitHub is not answering right now (gh: HTTP 502). Wait a few minutes and run this again.' })
  assert.deepEqual(waits, [5000, 15000, 45000])
  assert.deepEqual(sizes, [50, 50, 50, 50, 20])
})

test('counts rate limits and server errors separately', async () => {
  const { gh } = search()
  const waits = []
  const errors = ['Rate limit exceeded', 'gh: HTTP 502']
  const result = await fetchMergedPulls({
    ...year, sleep: async ms => waits.push(ms),
    async gh(args) {
      if (errors.length) throw new Error(errors.shift())
      return gh(args)
    },
  })
  assert.deepEqual(result, [])
  assert.deepEqual(waits, [30000, 5000])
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
