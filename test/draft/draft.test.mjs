import assert from 'node:assert/strict'
import test from 'node:test'
import { draftStory, main } from '../../skills/year-in-code/scripts/draft.mjs'
import { DAY_SOURCE } from '../../skills/year-in-code/scripts/lib/benchmark.mjs'
import { validateStory } from '../../skills/year-in-code/scripts/lib/story.mjs'

function hours(peak, count) {
  const bins = Array(24).fill(0)
  bins[peak] = count
  return bins
}

function publicStats() {
  const pull = { repo: 'moon-mice/star-map', number: 42, private: false, title: 'feat(map)!: save orbits' }
  return {
    schema: 1, year: 2026,
    viewer: { login: 'luma-lunar', firstName: 'Luma' },
    calendar: {
      total: 1234, activeDays: 2, daysElapsed: 3,
      days: [['2026-01-01', 500], ['2026-01-02', 734], ['2026-01-03', 0]],
      longestStreak: { days: 2, start: '2026-01-01', end: '2026-01-02' },
      busiestDay: { date: '2026-01-02', count: 734 },
    },
    commits: { count: 900, source: 'clones' },
    pullRequests: {
      merged: 12, reviewed: 7, features: 1,
      byRepo: [{ repo: pull.repo, private: false, merged: 12, language: 'Go' }],
      biggest: { ...pull, linesChanged: 321 },
      onBusiestDay: [pull], featureTitles: [{ ...pull, linesChanged: 321 }],
      mergedByHour: hours(10, 12),
    },
    languages: [{ name: 'Go', share: 1 }],
    hours: { byHour: hours(14, 900), commits: 900 },
    agents: {
      commits: 900, withAgent: 545, share: 545 / 900,
      top: [{ name: 'Codex', count: 500 }, { name: 'Claude', count: 45 }],
    },
    team: {
      org: 'moon-mice', total: 40,
      members: [
        { firstName: 'Sara', login: 'comet-mouse', merged: 8, viewer: false },
        { firstName: 'Luma', login: 'luma-lunar', merged: 12, viewer: true },
        { firstName: 'Sam', login: 'crater-mouse', merged: 20, viewer: false },
      ],
    },
  }
}

function privateStats() {
  const stats = publicStats()
  const pulls = stats.pullRequests
  const pull = { repo: 'moon-mice/hidden-asteroid', number: 3, private: true, title: 'feat: launch Stardust' }
  pulls.biggest = { ...pull, linesChanged: 765 }
  pulls.onBusiestDay.push({ ...pull, title: 'Rescue the cheese probe' })
  pulls.byRepo[0].merged = 7
  pulls.byRepo.push(
    { repo: pull.repo, private: true, merged: 3, language: 'Go' },
    { repo: 'moon-mice/secret-cheese', private: true, merged: 2, language: 'Go' },
  )
  pulls.features = 2
  pulls.featureTitles.unshift({ ...pull, title: 'feat: open the comet vault' })
  return stats
}

function scene(story, type) {
  return story.scenes.find(entry => entry.type === type)
}

test('writes every scene when everything was counted', () => {
  const stats = publicStats()
  const draft = draftStory(stats)
  assert.deepEqual(draft.scenes.map(s => s.type), [
    'title', 'total', 'calendar', 'streak', 'busiestDay', 'clock', 'pullRequests',
    'agents', 'repos', 'features', 'team', 'percentile', 'share',
  ])
  assert.equal(draft.name, 'Luma')
  assert.equal(draft.year, 2026)
  assert.equal(scene(draft, 'title').headline, 'My 2026 on GitHub')
  assert.deepEqual(scene(draft, 'total'), { type: 'total', value: 1234, label: 'contributions' })
  assert.deepEqual(scene(draft, 'calendar'), {
    type: 'calendar', days: stats.calendar.days, activeDays: 2, daysElapsed: 3,
  })
  assert.deepEqual(scene(draft, 'streak'), { type: 'streak', ...stats.calendar.longestStreak })
  assert.deepEqual(scene(draft, 'clock'), {
    type: 'clock', source: 'commits', byHour: hours(14, 900), peakHour: 14, nickname: 'Afternoon engine',
  })
  assert.deepEqual(scene(draft, 'agents'), { type: 'agents', ...stats.agents })
})

test('leaves out scenes whose data is missing', () => {
  const stats = publicStats()
  stats.hours = stats.agents = stats.team = null
  stats.commits.source = 'github'
  stats.calendar.longestStreak.days = 1
  Object.assign(stats.pullRequests, { reviewed: 0, biggest: null, features: 0, featureTitles: [] })
  const draft = draftStory(stats)
  for (const type of ['agents', 'team', 'streak', 'features']) assert.equal(scene(draft, type), undefined)
  assert.deepEqual(scene(draft, 'pullRequests'), { type: 'pullRequests', merged: 12 })
  assert.deepEqual(scene(draft, 'clock'), {
    type: 'clock', source: 'merges', byHour: hours(10, 12), peakHour: 10, nickname: 'Morning shipper',
  })
})

test('leaves out the percentile under 100 commits', () => {
  const stats = publicStats()
  stats.commits.count = 99
  assert.equal(scene(draftStory(stats), 'percentile'), undefined)
  stats.commits.count = 100
  assert.equal(scene(draftStory(stats), 'percentile').commits, 100)
})

test('fills public text and leaves private text for the agent', () => {
  const stats = publicStats()
  const draft = draftStory(stats)
  const title = stats.pullRequests.biggest.title
  assert.deepEqual(scene(draft, 'pullRequests'), {
    type: 'pullRequests', merged: 12, reviewed: 7, biggest: { description: title, linesChanged: 321 },
  })
  assert.deepEqual(scene(draft, 'busiestDay'), {
    type: 'busiestDay', date: '2026-01-02', count: 734, lines: [title],
  })
  assert.deepEqual(scene(draft, 'features').items, [{ label: 'Save orbits' }])

  const mixed = draftStory(privateStats())
  assert.deepEqual(scene(mixed, 'pullRequests').biggest, { description: '', linesChanged: 765 })
  assert.deepEqual(scene(mixed, 'pullRequests').needs, [
    'biggest.description: say in plain words what the biggest pull request did, 44 characters; read pullRequests.biggest in stats.json',
  ])
  assert.deepEqual(scene(mixed, 'busiestDay').lines, [])
  assert.deepEqual(scene(mixed, 'busiestDay').needs, [
    'lines: describe up to 3 of the pull requests merged that day in plain words, 44 characters each; read pullRequests.onBusiestDay in stats.json',
  ])
  assert.deepEqual(scene(mixed, 'repos'), {
    type: 'repos', count: 3, languages: stats.languages,
    top: [{ label: 'star-map', merged: 7 }, { label: '', merged: 3 }, { label: '', merged: 2 }],
    needs: ['top[].label: give each private repo a plain description such as "The main web app", 28 characters; read pullRequests.byRepo in stats.json'],
  })
  assert.deepEqual(scene(mixed, 'features'), {
    type: 'features', count: 2, items: [],
    needs: ['items: pick up to 5 features a stranger would find interesting and describe each in plain words, 36 characters; read pullRequests.featureTitles in stats.json'],
  })
  assert.doesNotMatch(JSON.stringify(mixed), /hidden-asteroid|secret-cheese|Stardust|cheese probe|comet vault/i)
})

test('checks privacy across all features but only the three displayed merges and repos', () => {
  const stats = publicStats()
  const pulls = stats.pullRequests
  const titles = ['feat: map', 'FEAT!: zoom', 'feat(ui): search', 'feat: pin', 'feat: reset', 'feat: fly']
  pulls.featureTitles = titles.map(title => ({ title, private: false }))
  pulls.features = titles.length
  pulls.onBusiestDay = [...pulls.featureTitles.slice(0, 3), { title: 'Hidden', private: true }]
  pulls.byRepo = ['one', 'two', 'three', 'four'].map((repo, i) => ({
    repo: 'moon-mice/' + repo, merged: 3, private: i === 3,
  }))
  stats.agents.top.push({ name: 'Cursor', count: 2 }, { name: 'Copilot', count: 1 })
  const draft = draftStory(stats)
  assert.deepEqual(scene(draft, 'features').items.map(item => item.label), ['Map', 'Zoom', 'Search', 'Pin', 'Reset'])
  assert.deepEqual(scene(draft, 'busiestDay').lines, titles.slice(0, 3))
  assert.deepEqual(scene(draft, 'repos').top.map(item => item.label), ['one', 'two', 'three'])
  assert.equal(scene(draft, 'repos').count, 4)
  assert.deepEqual(scene(draft, 'agents').top, stats.agents.top.slice(0, 3))
  assert.deepEqual(validateStory(draft), [])
  pulls.featureTitles[5].private = true
  const features = scene(draftStory(stats), 'features')
  assert.deepEqual(features.items, [])
  assert.equal(features.needs.length, 1)
})

test('gives teammates animals and never their names', () => {
  const draft = draftStory(publicStats())
  assert.deepEqual(scene(draft, 'team'), {
    type: 'team', metric: 'merged pull requests',
    members: [
      { label: 'Seal', animal: 'seal', value: 20, you: false },
      { label: 'Luma', value: 12, you: true },
      { label: 'Shark', animal: 'shark', value: 8, you: false },
    ],
  })
  assert.doesNotMatch(JSON.stringify(draft), /Sam|Sara|crater-mouse|comet-mouse/)
})

test('keeps the viewer when a team is cut to 12', () => {
  const stats = publicStats()
  stats.team.members = Array.from({ length: 15 }, (_, i) => ({
    firstName: i === 0 ? 'Luma' : 'Zorb' + i, merged: i + 1, viewer: i === 0,
  }))
  const draft = draftStory(stats, { name: 'Nova' })
  const { members } = scene(draft, 'team')
  assert.deepEqual(members.map(m => m.value), [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 1])
  assert.deepEqual(members.at(-1), { label: 'Nova', value: 1, you: true })
  assert.deepEqual(validateStory(draft), [])
})

test('only shows a team when the viewer and a teammate were counted', () => {
  const stats = publicStats()
  const members = stats.team.members
  assert.equal(scene(draftStory(stats), 'team').members.length, 3)
  for (const viewer of [true, false]) {
    stats.team.members = members.filter(member => member.viewer === viewer)
    assert.equal(scene(draftStory(stats), 'team'), undefined)
  }
})

test('picks the nickname from the peak hour', () => {
  const stats = publicStats()
  for (const [peak, nickname] of [
    [6, 'Early bird'], [10, 'Morning shipper'], [14, 'Afternoon engine'],
    [18, 'Evening closer'], [23, 'Night owl'], [2, 'Night owl'],
  ]) {
    stats.hours.byHour = hours(peak, 900)
    const clock = scene(draftStory(stats), 'clock')
    assert.equal(clock.peakHour, peak)
    assert.equal(clock.nickname, nickname)
  }
})

test('computes the multiple', () => {
  const stats = publicStats()
  assert.deepEqual(scene(draftStory(stats), 'percentile'), {
    type: 'percentile', mode: 'multiple', commits: 900, value: 1.3, baseline: 673,
    source: 'GitClear, public GitHub profiles, 2020 to 2024',
  })
  stats.commits.count = 7356
  assert.equal(scene(draftStory(stats), 'percentile').value, 11)
})

test('uses the curve when commit days are known and at or above the median', () => {
  const stats = publicStats()
  stats.commits = { count: 8967, source: 'clones', activeDays: 306 }
  assert.deepEqual(scene(draftStory(stats), 'percentile'), {
    type: 'percentile', mode: 'curve', headline: 'Top 4%',
    label: 'of developers by days with a commit',
    markers: [{ label: 'Luma', value: 306, you: true }],
    note: '8,967 commits, 13 times the median of 673', source: DAY_SOURCE,
  })
  stats.commits = { count: 900, source: 'clones', activeDays: 156 }
  const comparison = scene(draftStory(stats, { name: 'abcdefghijklmnop' }), 'percentile')
  assert.equal(comparison.headline, 'Top 50%')
  assert.equal(comparison.markers[0].label, 'abcdefghijklmn')
  assert.equal(comparison.note, '900 commits, 1.3 times the median of 673')
})

test('keeps the multiple when commit days are unknown', () => {
  const stats = publicStats()
  stats.calendar.activeDays = 306
  stats.commits = { count: 8967, source: 'github', activeDays: null }
  assert.equal(scene(draftStory(stats), 'percentile').mode, 'multiple')
  delete stats.commits.activeDays
  assert.equal(scene(draftStory(stats), 'percentile').mode, 'multiple')
})

test('keeps the multiple below the median', () => {
  const stats = publicStats()
  stats.commits.activeDays = 155
  assert.equal(scene(draftStory(stats), 'percentile').mode, 'multiple')
})

test('a curve draft validates', () => {
  const stats = publicStats()
  stats.commits.activeDays = 331
  for (const count of [900, 100, 99]) {
    stats.commits.count = count
    const draft = draftStory(stats)
    const comparison = scene(draft, 'percentile')
    assert.equal(comparison.headline, 'Top 1%')
    assert.equal('note' in comparison, count >= 100)
    assert.deepEqual(validateStory(draft), [])
  }
})

test('a draft with nothing private validates', () => {
  const draft = draftStory(publicStats())
  assert.deepEqual(validateStory(draft), [])
  assert.ok(draft.scenes.every(s => !('needs' in s)))
})

test('a draft with private work validates once its needs are filled', () => {
  const draft = draftStory(privateStats())
  assert.ok(validateStory(draft).some(problem => problem.includes('needs')))
  scene(draft, 'busiestDay').lines = ['Improved the flight path']
  scene(draft, 'pullRequests').biggest.description = 'Added a launch screen'
  for (const repo of scene(draft, 'repos').top) {
    if (!repo.label) repo.label = 'The flight planner'
  }
  scene(draft, 'features').items = [{ label: 'New route previews' }]
  for (const entry of draft.scenes) delete entry.needs
  assert.deepEqual(validateStory(draft), [])
})

test('picks four share stats', () => {
  const stats = publicStats()
  assert.deepEqual(scene(draftStory(stats), 'share').stats, [
    { value: '1,234', label: 'contributions' },
    { value: '12', label: 'pull requests merged' },
    { value: '2', label: 'day streak' },
    { value: '61%', label: 'built with agents' },
  ])
  stats.agents = { commits: 900, withAgent: 0, share: 0, top: [] }
  assert.deepEqual(scene(draftStory(stats), 'share').stats[3], { value: '0%', label: 'built with agents' })
  stats.agents = null
  assert.deepEqual(scene(draftStory(stats), 'share').stats[3], { value: '2', label: 'active days' })
})

test('cuts long public titles on a word boundary', () => {
  const stats = publicStats()
  const pulls = stats.pullRequests
  pulls.biggest.title = 'Track all of the friendly stars in the sky, even during the day'
  pulls.onBusiestDay[0].title = 'Chart the moon and find all its hidden caves tonight'
  pulls.features = 3
  pulls.featureTitles = [
    { title: 'feat: add a way to save favorite moon maps, complete with stars', private: false },
    { title: 'feat: add a way to save favorite moon maps with stars', private: false },
    { title: 'feat: add a way to save favorite sun maps, complete with stars', private: false },
  ]
  const draft = draftStory(stats)
  assert.equal(scene(draft, 'pullRequests').biggest.description, 'Track all of the friendly stars in the sky')
  assert.deepEqual(scene(draft, 'busiestDay').lines, ['Chart the moon and find all its hidden caves'])
  assert.deepEqual(scene(draft, 'features').items, [
    { label: 'Add a way to save favorite moon' },
    { label: 'Add a way to save favorite moon maps' },
    { label: 'Add a way to save favorite sun maps' },
  ])
})

test('an empty year still drafts a title and a share card', () => {
  const draft = draftStory({
    schema: 1, year: 2025, viewer: { firstName: null },
    calendar: {
      total: 0, days: [['2025-01-01', 0]], activeDays: 0, daysElapsed: 1,
      longestStreak: null, busiestDay: null,
    },
    commits: { count: 0, source: 'github' }, hours: null, agents: null, team: null, languages: [],
    pullRequests: {
      merged: 0, reviewed: 0, features: 0, biggest: null, byRepo: [], onBusiestDay: [],
      featureTitles: [], mergedByHour: Array(24).fill(0),
    },
  })
  assert.equal(draft.name, 'You')
  assert.deepEqual(draft.scenes.map(s => s.type), ['title', 'share'])
  assert.equal(draft.scenes[0].headline, 'My 2025 on GitHub')
  assert.deepEqual(scene(draft, 'share').stats.map(s => s.value), ['0', '0', '0', '0'])
  assert.deepEqual(validateStory(draft), [])
})

async function run(stats, args = []) {
  let stdout = '', stderr = ''
  const writes = []
  const code = await main(['stats.json', '--out', 'story.json', ...args], {
    stdout: { write(line) { stdout += line } },
    stderr: { write(line) { stderr += line } },
    async readFile(file) {
      assert.equal(file, 'stats.json')
      if (stats instanceof Error) throw stats
      return JSON.stringify(stats)
    },
    async writeFile(file, content) { writes.push([file, JSON.parse(content)]) },
  })
  return { code, stdout, stderr, writes }
}

test('the command line writes the story and says what needs words', async () => {
  const stats = privateStats()
  const result = await run(stats, ['--name', 'Nova'])
  assert.equal(result.code, 0, result.stderr)
  assert.equal(result.stderr, '')
  assert.deepEqual(result.writes, [['story.json', draftStory(stats, { name: 'Nova' })]])
  assert.equal(result.writes[0][1].name, 'Nova')
  assert.equal(result.stdout, 'Drafted 13 scenes. 4 need your words: busiestDay, pullRequests, repos, features.\n')
  const ready = await run(publicStats())
  assert.equal(ready.code, 0, ready.stderr)
  assert.equal(ready.stdout, 'Drafted 13 scenes. None need your words.\n')
})

test('the command line rejects a stats file with the wrong schema and writes nothing', async () => {
  const result = await run({ ...publicStats(), schema: 2 })
  assert.equal(result.code, 1)
  assert.match(result.stderr, /^[^\r\n]*schema[^\r\n]*\n$/i)
  assert.equal(result.stdout, '')
  assert.deepEqual(result.writes, [])
})

test('the command line reports an unreadable stats file on one line and writes nothing', async () => {
  const result = await run(new Error('Cannot read stats.json\nAccess denied'))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /^[^\r\n]+\n$/)
  assert.equal(result.stdout, '')
  assert.deepEqual(result.writes, [])
})

test('the command line requires both input and output paths', async () => {
  for (const argv of [['--out', 'story.json'], ['stats.json']]) {
    let error = ''
    const code = await main(argv, {
      stdout: assert.fail, stderr: line => { error += line },
      readFile: assert.fail, writeFile: assert.fail,
    })
    assert.equal(code, 1)
    assert.match(error, /^Usage: .*--out.*\n$/)
  }
})
