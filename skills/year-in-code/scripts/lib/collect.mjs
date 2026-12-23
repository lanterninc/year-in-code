import { summarizeCalendar } from './calendar.mjs'
import { readClones } from './clones.mjs'
import { api, fetchMergedPulls, graphql, isFeatureTitle, searchCount } from './pulls.mjs'

const viewerQuery = `
  query($from: DateTime!, $to: DateTime!) {
    viewer {
      login name databaseId
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }`

function localClock(zone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  })
  return instant => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map(p => [p.type, p.value]))
    return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) }
  }
}

function readCalendar(calendar, start, end) {
  if (!Array.isArray(calendar?.weeks)) throw new Error('GitHub returned no contribution calendar')
  const days = []
  const expected = new Date(start)
  for (const week of calendar.weeks) {
    if (!Array.isArray(week?.contributionDays)) throw new Error('GitHub returned an incomplete contribution calendar')
    for (const { date, contributionCount } of week.contributionDays) {
      if (date < start || date > end) continue
      if (date !== expected.toISOString().slice(0, 10)) {
        throw new Error(`Unexpected day in the GitHub contribution calendar: ${date}`)
      }
      days.push([date, contributionCount])
      expected.setUTCDate(expected.getUTCDate() + 1)
    }
  }
  if (days.at(-1)?.[0] !== end) {
    throw new Error(`GitHub's contribution calendar is incomplete through ${end}`)
  }
  return { days, ...summarizeCalendar(days) }
}

function summarizePulls(pulls, reviewed, busiestDay, localTime) {
  const repos = new Map()
  const mergedByHour = Array(24).fill(0)
  const onBusiestDay = []
  const featureTitles = []
  let features = 0
  let biggest = null

  for (const pull of pulls.sort((a, b) => b.linesChanged - a.linesChanged)) {
    const { repo, number, title, language, linesChanged, mergedAt } = pull
    if (!repos.has(repo)) repos.set(repo, { repo, private: pull.private, merged: 0, language })
    repos.get(repo).merged++

    const { date, hour } = localTime(new Date(mergedAt))
    mergedByHour[hour]++
    const item = { repo, number, title, private: pull.private }
    biggest ??= { ...item, linesChanged }
    if (date === busiestDay?.date && onBusiestDay.length < 10) onBusiestDay.push(item)
    if (isFeatureTitle(title)) {
      features++
      if (featureTitles.length < 20) featureTitles.push({ ...item, linesChanged, mergedAt })
    }
  }

  const byRepo = [...repos.values()].sort((a, b) => b.merged - a.merged)
  return { merged: pulls.length, reviewed, features, byRepo, biggest, onBusiestDay, featureTitles, mergedByHour }
}

function languageShares(byRepo) {
  const counts = new Map()
  for (const { language, merged } of byRepo) {
    if (language) counts.set(language, (counts.get(language) ?? 0) + merged)
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const total = top.reduce((sum, [, count]) => sum + count, 0)
  return top.map(([name, count]) => ({ name, share: count / total }))
}

function firstName(name, login) {
  return name?.trim().split(/\s+/)[0] || login
}

async function readTeam(client, org, viewer, range) {
  const pages = await api(client, [`orgs/${org}/members`, '--paginate', '--slurp'])
  const query = `is:pr is:merged org:${org}`
  const total = await searchCount(client, `${query} merged:${range}`)
  const members = []
  for (const { login } of pages.flat()) {
    if (!login) throw new Error(`GitHub returned a member without a login for ${org}`)
    const merged = await searchCount(client, `${query} author:${login} merged:${range}`)
    if (!merged) continue
    const { name } = await api(client, [`users/${login}`])
    members.push({ login, firstName: firstName(name, login), merged, viewer: login === viewer })
  }
  return { org, total, members }
}

function droppedFields({ viewer, calendar, commits, pullRequests, languages, hours, agents, team }) {
  const dropped = []
  const drop = (field, reason) => dropped.push({ field, reason })
  if (!viewer.name) drop('viewer.name', 'no GitHub name was set')
  if (!calendar.longestStreak) drop('calendar.longestStreak', 'no days had contributions')
  if (!calendar.busiestDay) drop('calendar.busiestDay', 'no days had contributions')
  if (commits.activeDays === null) drop('commits.activeDays', 'no local clones were given')
  if (!pullRequests.byRepo.length) drop('pullRequests.byRepo', 'no pull requests were merged')
  if (!pullRequests.biggest) drop('pullRequests.biggest', 'no pull requests were merged')
  if (!pullRequests.onBusiestDay.length) {
    drop('pullRequests.onBusiestDay', calendar.busiestDay
      ? 'no pull requests were merged on the busiest day' : 'no days had contributions')
  }
  if (!pullRequests.featureTitles.length) drop('pullRequests.featureTitles', 'no feature pull requests were merged')
  for (const [i, repo] of pullRequests.byRepo.entries()) {
    if (!repo.language) drop(`pullRequests.byRepo[${i}].language`, 'GitHub reported no primary language')
  }
  if (!languages.length) drop('languages', 'no merged pull requests had a known repository language')
  if (!hours) drop('hours', 'no local clones were given')
  if (!agents) drop('agents', 'no local clones were given')
  else if (!agents.top.length) drop('agents.top', 'no commits named a coding agent')
  if (!team) drop('team', 'no organisation was given')
  else if (!team.members.length) drop('team.members', 'no organisation members had merged pull requests')
  return dropped
}

export async function collectStats({
  year, asOf, zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  org, clones = [], emails = [], gh, git, sleep, now,
}) {
  const generated = now()
  const localTime = localClock(zone)
  const today = localTime(generated).date
  year ??= Number(today.slice(0, 4))
  if (!/^[1-9]\d{3}$/.test(year)) throw new Error('Expected a four-digit year')
  year = Number(year)
  const start = `${year}-01-01`
  const last = `${year}-12-31`
  asOf ??= today < last ? today : last
  if (asOf < start || asOf > last || !Number.isFinite(Date.parse(asOf)) ||
      new Date(asOf).toISOString().slice(0, 10) !== asOf) {
    throw new Error(`Expected --as-of to be a date in ${year} (YYYY-MM-DD)`)
  }

  const client = { gh, sleep }
  const { viewer } = await graphql(client, viewerQuery, {
    from: `${start}T00:00:00Z`, to: `${asOf}T23:59:59Z`,
  })
  if (!viewer?.login || !viewer.contributionsCollection) throw new Error('GitHub returned incomplete viewer data')
  const { login, name, databaseId, contributionsCollection } = viewer
  const calendar = readCalendar(contributionsCollection.contributionCalendar, start, asOf)
  const pulls = await fetchMergedPulls({ login, start, end: asOf, gh, sleep })
  const range = `${start}..${asOf}`
  const reviewed = await searchCount(client, `is:pr reviewed-by:${login} -author:${login} created:${range}`)
  const pullRequests = summarizePulls(pulls, reviewed, calendar.busiestDay, localTime)

  let hours = null
  let agents = null
  let commits
  if (clones.length) {
    if (!Number.isSafeInteger(databaseId)) throw new Error('GitHub returned no numeric user ID for commit matching')
    const addresses = [...emails, `${databaseId}+${login}@users.noreply.github.com`, `${login}@users.noreply.github.com`]
    const local = await readClones({ clones, emails: addresses, year, asOf, git })
    const { byHour, commits: count, activeDays, withAgent, top } = local
    hours = { byHour, commits: count }
    agents = { commits: count, withAgent, share: count ? withAgent / count : 0, top }
    commits = { count, source: 'clones', activeDays }
  } else {
    const count = contributionsCollection.totalCommitContributions
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('GitHub returned no valid commit count')
    commits = { count, source: 'github', activeDays: null }
  }

  const stats = {
    schema: 1, year, asOf, zone, generatedAt: generated.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    viewer: { login, name: name ?? null, firstName: firstName(name, login) },
    calendar, commits, pullRequests, languages: languageShares(pullRequests.byRepo), hours, agents,
    team: org ? await readTeam(client, org, login, range) : null,
  }
  return { ...stats, dropped: droppedFields(stats) }
}
