import { agentFromTrailer } from './agents.mjs'

// With -z, each record ends with a NUL, including records with no trailers.
const format = '%H%x00%ae%x00%aI%x00%(trailers:key=Co-authored-by,valueonly,unfold,separator=%x0a)'

async function defaultBranch(cwd, git) {
  try {
    return (await git(cwd, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])).trim()
  } catch {
    return (await git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim()
  }
}

async function authorEmails(cwd, git, emails) {
  const addresses = new Set(emails.map(email => email.trim().toLowerCase()))
  try {
    const configured = (await git(cwd, ['config', 'user.email'])).trim()
    if (configured) addresses.add(configured.toLowerCase())
  } catch (error) {
    // git config exits with 1 when the key is unset.
    if (error.code !== 1 || error.stderr) throw error
  }
  return addresses
}

export async function readClones({ clones, emails = [], year, asOf = `${year}-12-31`, git }) {
  const byHour = Array(24).fill(0)
  const seen = new Set()
  const days = new Set()
  const counts = new Map()
  let withAgent = 0

  for (const cwd of clones) {
    const branch = await defaultBranch(cwd, git)
    const authors = await authorEmails(cwd, git, emails)
    const log = await git(cwd, ['log', '-z', `--format=${format}`, branch, '--'])
    const fields = log.split('\0')
    if (fields.pop() !== '' || fields.length % 4 !== 0) {
      throw new Error(`Incomplete git log in ${cwd}`)
    }
    for (let i = 0; i < fields.length; i += 4) {
      const [hash, email, date, trailers] = fields.slice(i, i + 4)
      if (seen.has(hash) || !authors.has(email.toLowerCase())) continue
      if (!hash || !/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):/.test(date)) {
        throw new Error(`Invalid git log entry in ${cwd}`)
      }
      const day = date.slice(0, 10)
      if (!day.startsWith(`${year}-`) || day > asOf) continue

      seen.add(hash)
      days.add(day)
      byHour[Number(date.slice(11, 13))]++
      const agents = new Set(trailers.split('\n').map(agentFromTrailer).filter(Boolean))
      if (agents.size) withAgent++
      for (const name of agents) counts.set(name, (counts.get(name) ?? 0) + 1)
    }
  }

  const top = Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
  return { byHour, commits: seen.size, activeDays: days.size, withAgent, top }
}
