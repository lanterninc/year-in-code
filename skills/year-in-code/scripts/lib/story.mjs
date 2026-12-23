import { statSync } from 'node:fs'
import { ANIMALS } from './animals.mjs'
import { DAY_CURVE } from './benchmark.mjs'
import { planScenes } from './plan.mjs'
import { fitSize } from './fit.mjs'
import { render as title } from '../scenes/title.mjs'
import { render as total } from '../scenes/total.mjs'
import { render as calendar } from '../scenes/calendar.mjs'
import { render as streak } from '../scenes/streak.mjs'
import { render as busiestDay } from '../scenes/busiestDay.mjs'
import { render as clock } from '../scenes/clock.mjs'
import { render as pullRequests } from '../scenes/pullRequests.mjs'
import { render as agents } from '../scenes/agents.mjs'
import { render as repos } from '../scenes/repos.mjs'
import { render as features } from '../scenes/features.mjs'
import { render as team } from '../scenes/team.mjs'
import { render as percentile } from '../scenes/percentile.mjs'
import { render as share } from '../scenes/share.mjs'
import { render as stat } from '../scenes/stat.mjs'
import { render as bars } from '../scenes/bars.mjs'
import { render as gallery } from '../scenes/gallery.mjs'

const renderers = { title, total, calendar, streak, busiestDay, clock, pullRequests,
  agents, repos, features, team, percentile, share, stat, bars, gallery }

export const LIMITS = {
  title: { headline: 28 },
  total: { label: 20 },
  calendar: {},
  streak: {},
  busiestDay: { lines: 44 },
  clock: { nickname: 20 },
  pullRequests: { description: 44 },
  agents: {},
  repos: { label: 28 },
  features: { label: 36 },
  team: { metric: 28, label: 14 },
  percentile: { headline: 10, label: 44, 'markers.label': 14, note: 60, source: 60 },
  share: { value: 8, label: 18, cta: 48 },
  stat: { kicker: 32, value: 10, label: 32, note: 60 },
  bars: { title: 32, label: 18, note: 60 },
  gallery: { title: 32, label: 36 },
}

const animals = new Set(['dodo', ...Object.values(ANIMALS).flat().map(a => a.id)])
const record = value => !!value && typeof value === 'object' && !Array.isArray(value)
const string = value => typeof value === 'string' && value.trim().length > 0
const number = value => Number.isFinite(value) && value >= 0
const integer = value => number(value) && Number.isInteger(value)
const date = value => string(value) && /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)

function image(path) {
  if (!string(path)) return false
  try { return statSync(path).isFile() } catch { return false }
}

const rules = {
  string, number, integer, date, image,
  boolean: value => typeof value === 'boolean',
  fraction: value => number(value) && value <= 1,
  hour: value => integer(value) && value < 24,
  animal: value => animals.has(value),
  source: value => ['commits', 'merges'].includes(value),
  mode: value => ['multiple', 'percentile', 'curve'].includes(value),
  days: value => integer(value) && value <= DAY_CURVE.max,
}

function list(item, min, max) {
  return { item, min, max }
}

// The same shapes select the fields safe to include in the editable scene data.
const fields = {
  title: { headline: 'string' },
  total: { value: 'integer', label: 'string' },
  calendar: { days: list(['date', 'integer'], 0, Infinity), activeDays: 'integer', daysElapsed: 'integer' },
  streak: { days: 'integer', start: 'date', end: 'date' },
  busiestDay: { date: 'date', count: 'integer', lines: list('string', 0, 3) },
  clock: { byHour: list('integer', 24, 24), peakHour: 'hour', nickname: 'string', source: 'source' },
  pullRequests: { merged: 'integer', 'reviewed?': 'integer',
    'biggest?': { description: 'string', linesChanged: 'integer' } },
  agents: { share: 'fraction', commits: 'integer', withAgent: 'integer',
    top: list({ name: 'string', count: 'integer' }, 0, 3) },
  repos: { count: 'integer', languages: list({ name: 'string', share: 'fraction' }, 0, 5),
    top: list({ label: 'string', merged: 'integer' }, 0, 3) },
  features: { count: 'integer', items: list({ label: 'string', 'image?': 'image' }, 0, 5) },
  team: { metric: 'string', members: list({
    label: 'string', 'animal?': 'animal', value: 'integer', you: 'boolean',
  }, 2, 12) },
  percentile: { mode: 'mode', value: 'number', commits: 'integer', baseline: 'integer', source: 'string' },
  share: { stats: list({ value: 'string', label: 'string' }, 4, 4), 'cta?': 'string' },
  stat: { 'kicker?': 'string', value: 'string', label: 'string', 'note?': 'string' },
  bars: { title: 'string', items: list({ label: 'string', value: 'integer', 'highlight?': 'boolean' }, 2, 12),
    'note?': 'string' },
  gallery: { title: 'string', items: list({ label: 'string', image: 'image' }, 1, 5) },
}

const curveFields = {
  type: 'string', mode: 'mode', headline: 'string', label: 'string',
  markers: list({ label: 'string', value: 'days', you: 'boolean', 'animal?': 'animal' }, 1, 6),
  'note?': 'string', source: 'string',
}

function sceneFields({ type, mode }) {
  return type === 'percentile' && mode === 'curve' ? curveFields : fields[type]
}

function readFields(shape, value, path, limits, error, key) {
  if (typeof shape === 'string') {
    if (error && !rules[shape](value)) {
      const expected = shape === 'days' ? `an integer from 0 to ${DAY_CURVE.max}` : `a valid ${shape}`
      error(`${path} must be ${expected}`)
    } else if (limits[key] && [...value].length > 2 * limits[key]) {
      error(`${path} exceeds ${2 * limits[key]} characters`)
    }
    return value
  }
  if (Array.isArray(shape) || shape.item) {
    const { min = shape.length, max = shape.length } = shape
    if (!Array.isArray(value) || value.length < min || value.length > max) {
      return error(`${path} must be an array of ${min === max ? min : min + ' to ' + max} items`)
    }
    return value.map((v, i) => readFields(shape.item ?? shape[i], v, `${path}[${i}]`, limits, error, key))
  }
  if (!record(value)) return error(`${path} must be an object`)
  const result = {}
  for (const [field, spec] of Object.entries(shape)) {
    const name = field.replace(/\?$/, '')
    if (field.endsWith('?') && !Object.hasOwn(value, name)) continue
    const nested = key + '.' + name
    result[name] = readFields(spec, value[name], path ? path + '.' + name : name, limits, error,
      limits[nested] ? nested : name)
  }
  if (error && (shape === curveFields || shape === curveFields.markers.item)) {
    for (const name of Object.keys(value)) {
      if (!Object.hasOwn(result, name)) error(`${path ? path + '.' : ''}${name} is not a curve field`)
    }
  }
  return result
}

export function validateStory(story) {
  const problems = []
  if (!record(story)) return ['story must be an object']
  if (story.schema !== 1) problems.push('story schema must be 1')
  if (!integer(story.year)) problems.push('story year must be a non-negative integer')
  if (!string(story.name)) problems.push('story name must be a non-empty string')
  const scenes = story.scenes
  if (!Array.isArray(scenes) || !scenes.length) return [...problems, '1 title: missing title and share scenes']
  scenes.forEach((entry, i) => {
    const type = entry?.type
    const error = message => problems.push(`${i + 1} ${type ?? 'unknown'}: ${message}`)
    if (i === 0 && type !== 'title') error('first scene must be title')
    if (i === scenes.length - 1 && type !== 'share') error('last scene must be share')
    if (!string(type) || !Object.hasOwn(fields, type)) return error('unknown scene type')
    if (Object.hasOwn(entry, 'needs')) error('finish and remove needs')
    const shape = sceneFields(entry)
    readFields(shape, entry, '', LIMITS[type], error)
    if (shape === curveFields && Array.isArray(entry.markers) &&
        entry.markers.filter(marker => marker?.you === true).length > 1) {
      error('at most one marker may have you: true')
    }
    if (type === 'team' && Array.isArray(entry.members) &&
        entry.members.filter(member => member?.you === true).length !== 1) {
      error('exactly one member must have you: true')
    }
  })
  if (!problems.length) {
    try { planScenes(story) } catch (error) { problems.push(error.message) }
  }
  return problems
}

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

// Capture text at the point it enters the markup. A --list run uses the same
// renderer, including its conditional captions, without loading or writing assets.
export function renderScene(scene, story, frame, recordText = () => {}) {
  const { type, entry, id, duration } = scene
  const limits = LIMITS[type]
  const data = { type, ...readFields(sceneFields(entry), entry, '', limits) }
  const variables = []
  function text(value, classes = '', base = 48, field, min = 34) {
    const label = String(value)
    recordText(label)
    const size = fitSize(label, limits[field] ?? Infinity, base, min)
    const key = id + '-text-' + (variables.length + 1)
    variables.push({ id: key, type: 'string', label: field ?? label, default: label })
    return `<div class="type ${classes}" style="font-size:${size}px"><span class="copy" data-var-text="${key}">${escape(label)}</span></div>`
  }
  function count(value, classes = 'hero', size = 244, field) {
    const label = typeof value === 'number' ? value.toLocaleString('en-US') : value
    return text(label, 'count one ' + classes, size, field, classes.includes('hero') ? 200 : 34)
  }
  function mast(label, field) {
    return `<div class="mast">
      <div class="signal"><i></i><i></i><i></i></div>
      ${text(label, 'mono kicker one', 36, field)}
    </div>`
  }
  function matrix(columns, length, shade, classes = '', effect = 'light') {
    let cells = ''
    for (let i = 0; i < length; i++) cells += `<i class="cell ${effect} ${shade(i)}"></i>`
    return `<div class="matrix ${classes}" style="grid-template-columns:repeat(${columns},1fr)">${cells}</div>`
  }
  function picture(src, key, track) {
    return `<img id="${id}-${key}" class="clip" data-start="0" data-duration="${duration}"
      data-track-index="${track}" src="${escape(src).replaceAll('"', '&quot;')}" alt="">`
  }
  return renderers[type](data, {
    id, duration, name: story.name, year: story.year, text, count, mast, matrix, picture,
    frame: (body, css, motion) => frame?.({ data, variables, body, css, motion }),
  })
}

export function onScreenText(story) {
  const lines = []
  planScenes(story).forEach((scene, i) => {
    const name = `${i + 1} ${scene.type}`
    renderScene(scene, story, null, text => lines.push({ scene: name, text }))
  })
  return lines
}
