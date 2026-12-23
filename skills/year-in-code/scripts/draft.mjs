import { readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { animalFor } from './lib/animals.mjs'
import { DAY_SOURCE, percentileForDays } from './lib/benchmark.mjs'
import { validateStory } from './lib/story.mjs'

function cut(text, limit) {
  const chars = [...text]
  if (chars.length <= limit) return text
  const space = chars.lastIndexOf(' ', limit)
  return chars.slice(0, space > 0 ? space : limit).join('').replace(/[\p{P}\s]+$/u, '')
}

function busiestDayScene({ date, count }, pulls) {
  const first = pulls.slice(0, 3)
  const scene = { type: 'busiestDay', date, count, lines: [] }
  if (first.some(pull => pull.private)) {
    scene.needs = [
      'lines: describe up to 3 of the pull requests merged that day in plain words, 44 characters each; read pullRequests.onBusiestDay in stats.json',
    ]
  } else {
    scene.lines = first.map(pull => cut(pull.title, 44))
  }
  return scene
}

function nickname(hour) {
  if (hour < 5 || hour >= 21) return 'Night owl'
  if (hour < 9) return 'Early bird'
  if (hour < 12) return 'Morning shipper'
  if (hour < 17) return 'Afternoon engine'
  return 'Evening closer'
}

function pullRequestsScene({ merged, reviewed, biggest }) {
  const scene = { type: 'pullRequests', merged }
  if (reviewed > 0) scene.reviewed = reviewed
  if (biggest) {
    scene.biggest = {
      description: biggest.private ? '' : cut(biggest.title, 44),
      linesChanged: biggest.linesChanged,
    }
    if (biggest.private) {
      scene.needs = [
        'biggest.description: say in plain words what the biggest pull request did, 44 characters; read pullRequests.biggest in stats.json',
      ]
    }
  }
  return scene
}

function reposScene(byRepo, languages) {
  const first = byRepo.slice(0, 3)
  const top = first.map(entry => ({
    label: entry.private ? '' : entry.repo.split('/').at(-1),
    merged: entry.merged,
  }))
  const scene = { type: 'repos', count: byRepo.length, languages, top }
  if (first.some(entry => entry.private)) {
    scene.needs = [
      'top[].label: give each private repo a plain description such as "The main web app", 28 characters; read pullRequests.byRepo in stats.json',
    ]
  }
  return scene
}

function featuresScene({ features, featureTitles }) {
  const scene = { type: 'features', count: features, items: [] }
  if (featureTitles.some(pull => pull.private)) {
    scene.needs = [
      'items: pick up to 5 features a stranger would find interesting and describe each in plain words, 36 characters; read pullRequests.featureTitles in stats.json',
    ]
  } else {
    scene.items = featureTitles.slice(0, 5).map(({ title }) => {
      const text = title.replace(/^feat[^:]*:\s*/i, '').replace(/^./u, letter => letter.toUpperCase())
      return { label: cut(text, 36) }
    })
  }
  return scene
}

function teamScene(members, name) {
  const viewer = members.find(member => member.viewer)
  const top = members.toSorted((a, b) => b.merged - a.merged).slice(0, 12)
  if (!top.includes(viewer)) top[11] = viewer
  const taken = new Set()
  const bars = top.map(member => {
    const value = member.merged
    if (member.viewer) return { label: name, value, you: true }
    const animal = animalFor(member.firstName, taken)
    taken.add(animal.id)
    return { label: animal.name, animal: animal.id, value, you: false }
  })
  return { type: 'team', metric: 'merged pull requests', members: bars }
}

function percentileScene({ count: commits, activeDays }, name) {
  const baseline = 673
  const multiple = commits / baseline
  const value = multiple < 10 ? Math.round(multiple * 10) / 10 : Math.round(multiple)
  const percentile = Number.isFinite(activeDays) ? percentileForDays(activeDays) : 0
  if (percentile >= 50) {
    const scene = {
      type: 'percentile', mode: 'curve', headline: `Top ${100 - percentile}%`,
      label: 'of developers by days with a commit',
      markers: [{ label: cut(name, 14), value: activeDays, you: true }],
      source: DAY_SOURCE,
    }
    if (commits >= 100) {
      scene.note = `${commits.toLocaleString('en-US')} commits, ${value.toLocaleString('en-US')} times the median of ${baseline}`
    }
    return scene
  }
  if (commits < 100) return null
  return {
    type: 'percentile', mode: 'multiple', value, commits, baseline,
    source: 'GitClear, public GitHub profiles, 2020 to 2024',
  }
}

function shareScene({ calendar, pullRequests, agents }) {
  const stat = (value, label) => ({ value: value.toLocaleString('en-US'), label })
  const stats = [
    stat(calendar.total, 'contributions'),
    stat(pullRequests.merged, 'pull requests merged'),
    stat(calendar.longestStreak?.days ?? 0, 'day streak'),
    agents
      ? { value: agents.share.toLocaleString('en-US', { style: 'percent' }), label: 'built with agents' }
      : stat(calendar.activeDays, 'active days'),
  ]
  return { type: 'share', stats }
}

export function draftStory(stats, { name } = {}) {
  const { year, calendar, hours, pullRequests, agents, languages, team, commits } = stats
  const { total, days, activeDays, daysElapsed, longestStreak, busiestDay } = calendar
  const firstName = name || stats.viewer?.firstName || 'You'
  const scenes = [{ type: 'title', headline: `My ${year} on GitHub` }]
  if (total > 0) {
    scenes.push({ type: 'total', value: total, label: 'contributions' })
    scenes.push({ type: 'calendar', days, activeDays, daysElapsed })
    if (longestStreak?.days >= 2) scenes.push({ type: 'streak', ...longestStreak })
    if (busiestDay) scenes.push(busiestDayScene(busiestDay, pullRequests.onBusiestDay))
  }

  const byHour = hours ? hours.byHour : pullRequests.mergedByHour
  if (byHour?.some(count => count > 0)) {
    const peakHour = byHour.indexOf(Math.max(...byHour))
    const source = hours ? 'commits' : 'merges'
    scenes.push({ type: 'clock', byHour, peakHour, nickname: nickname(peakHour), source })
  }
  if (pullRequests.merged > 0) scenes.push(pullRequestsScene(pullRequests))
  if (agents) {
    const { share, commits, withAgent, top } = agents
    scenes.push({ type: 'agents', share, commits, withAgent, top: top.slice(0, 3) })
  }
  if (pullRequests.byRepo.length) scenes.push(reposScene(pullRequests.byRepo, languages))
  if (pullRequests.features > 0) scenes.push(featuresScene(pullRequests))
  if (team?.members.length >= 2 && team.members.some(member => member.viewer)) {
    scenes.push(teamScene(team.members, firstName))
  }
  const comparison = percentileScene(commits, firstName)
  if (comparison) scenes.push(comparison)
  scenes.push(shareScene(stats))
  return { schema: 1, year, name: firstName, scenes }
}

function printLine(output, message) {
  const line = message.trim().replace(/\s*[\r\n]+\s*/g, ' ') + '\n'
  if (typeof output === 'function') output(line)
  else output.write(line)
}

export async function main(argv, { stdout, stderr, readFile, writeFile }) {
  try {
    const { values, positionals } = parseArgs({
      args: argv, allowPositionals: true,
      options: { out: { type: 'string' }, name: { type: 'string' } },
    })
    if (positionals.length !== 1 || !positionals[0].trim() || !values.out?.trim()) {
      throw new Error('Usage: node scripts/draft.mjs <stats.json> --out <story.json> [--name <first name>]')
    }
    const stats = JSON.parse(await readFile(positionals[0], 'utf8'))
    if (stats?.schema !== 1) throw new Error('Expected stats.json schema 1')

    const story = draftStory(stats, { name: values.name })
    const unfinished = story.scenes.filter(scene => scene.needs).map(scene => scene.type)
    if (!unfinished.length) {
      const [problem] = validateStory(story)
      if (problem) throw new Error(problem)
    }
    await writeFile(values.out, JSON.stringify(story, null, 2) + '\n')
    const summary = unfinished.length
      ? `${unfinished.length} need your words: ${unfinished.join(', ')}.`
      : 'None need your words.'
    printLine(stdout, `Drafted ${story.scenes.length} scenes. ${summary}`)
    return 0
  } catch (error) {
    printLine(stderr, error instanceof SyntaxError ? 'Invalid JSON in stats file' : error.message)
    return 1
  }
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2), {
    stdout: process.stdout, stderr: process.stderr, readFile,
    writeFile: (file, data) => writeFile(file, data, { mode: 0o600 }),
  })
}
