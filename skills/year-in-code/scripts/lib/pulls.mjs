const countQuery = `
  query($q: String!) {
    search(query: $q, type: ISSUE, first: 1) { issueCount }
  }`

const pullsQuery = `
  query($q: String!, $cursor: String) {
    search(query: $q, type: ISSUE, first: 100, after: $cursor) {
      issueCount
      pageInfo { hasNextPage endCursor }
      nodes {
        ... on PullRequest {
          number title mergedAt additions deletions
          repository { nameWithOwner isPrivate primaryLanguage { name } }
        }
      }
    }
  }`

export function isFeatureTitle(title) {
  return /^feat[(:!]/i.test(title)
}

export async function api({ gh, sleep }, args) {
  const waits = [30000, 60000, 120000]
  for (let attempt = 0; ; attempt++) {
    let body
    try {
      body = await gh(['api', ...args])
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error('The GitHub CLI (gh) is not installed. Install it from https://cli.github.com and run: gh auth login')
      }
      if (/rate limit|abuse/i.test(error.message)) {
        if (attempt === waits.length) throw error
        await sleep(waits[attempt])
        continue
      }
      if (/auth login|not logged in|authentication/i.test(error.message)) {
        throw new Error('You are not signed in to GitHub. Run: gh auth login')
      }
      throw error
    }
    return JSON.parse(body)
  }
}

export async function graphql(client, query, variables) {
  const args = ['graphql', '-f', `query=${query}`]
  for (const [key, value] of Object.entries(variables)) {
    if (value != null) args.push('-f', `${key}=${value}`)
  }
  const { data, errors } = await api(client, args)
  if (errors?.length) throw new Error(errors.map(error => error.message).join(' '))
  if (!data) throw new Error('GitHub returned no GraphQL data')
  return data
}

export async function searchCount(client, q) {
  const { search } = await graphql(client, countQuery, { q })
  if (!Number.isSafeInteger(search?.issueCount) || search.issueCount < 0) {
    throw new Error(`GitHub returned no valid count for ${q}`)
  }
  return search.issueCount
}

function readPull(node) {
  const repo = node?.repository
  if (!repo?.nameWithOwner || typeof repo.isPrivate !== 'boolean' ||
      (repo.primaryLanguage !== null && !repo.primaryLanguage?.name) ||
      !Number.isSafeInteger(node.number) || typeof node.title !== 'string' ||
      !node.mergedAt || !Number.isFinite(Date.parse(node.mergedAt)) ||
      !Number.isSafeInteger(node.additions) || !Number.isSafeInteger(node.deletions)) {
    throw new Error('GitHub returned an incomplete merged pull request')
  }
  return {
    repo: repo.nameWithOwner,
    number: node.number,
    title: node.title,
    private: repo.isPrivate,
    language: repo.primaryLanguage?.name ?? null,
    mergedAt: node.mergedAt,
    linesChanged: node.additions + node.deletions,
  }
}

async function readPages(client, q, pulls) {
  let cursor
  for (let page = 0; page < 10; page++) {
    const { search } = await graphql(client, pullsQuery, { q, cursor })
    if (!Array.isArray(search?.nodes) || typeof search.pageInfo?.hasNextPage !== 'boolean') {
      throw new Error(`GitHub returned an incomplete search page for ${q}`)
    }
    for (const node of search.nodes) {
      const pull = readPull(node)
      pulls.set(`${pull.repo}#${pull.number}`, pull)
    }
    const { hasNextPage, endCursor } = search.pageInfo
    if (!hasNextPage) return
    if (!endCursor || endCursor === cursor) {
      throw new Error(`GitHub returned an invalid page cursor for ${q}`)
    }
    cursor = endCursor
  }
  throw new Error(`GitHub search exceeded 1,000 results while paging ${q}`)
}

const day = 86_400_000
const utcDate = ms => new Date(ms).toISOString().slice(0, 10)
const utcTime = ms => new Date(ms).toISOString().replace('.000Z', 'Z')

export async function fetchMergedPulls({ login, start, end, gh, sleep }) {
  const client = { gh, sleep }
  const query = (from, to) => `is:pr is:merged author:${login} merged:${from}..${to}`
  const pulls = new Map()
  let windowCount = 0

  // Use exclusive upper bounds internally. GitHub includes both endpoints.
  async function readWindow(from, until) {
    const wholeDays = until - from >= day
    const q = wholeDays
      ? query(utcDate(from), utcDate(until - day))
      : query(utcTime(from), utcTime(until - 1000))
    const count = await searchCount(client, q)
    if (count > 1000) {
      const unit = until - from > day ? day : 1000
      const half = Math.floor((until - from) / unit / 2) * unit
      if (!half) throw new Error(`More than 1,000 pulls merged in one second for ${q}`)
      await readWindow(from, from + half)
      await readWindow(from + half, until)
      return
    }
    windowCount += count
    if (count) await readPages(client, q, pulls)
  }

  const stop = Date.parse(end) + day
  let from = Date.parse(start)
  while (from < stop) {
    const date = new Date(from)
    const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
    const until = Math.min(nextMonth, stop)
    await readWindow(from, until)
    from = until
  }

  const expected = await searchCount(client, query(start, end))
  if (pulls.size !== expected || windowCount !== expected) {
    throw new Error(`Merged pull count (${pulls.size} distinct, ${windowCount} across windows) does not match GitHub's count (${expected})`)
  }
  return [...pulls.values()]
}
