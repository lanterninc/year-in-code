import { execFile } from 'node:child_process'
import { open } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs, promisify } from 'node:util'
import { collectStats } from './lib/collect.mjs'

const usage = 'Usage: node stats.mjs --out <stats.json> [--year YYYY] [--org login] [--clones dir,dir] [--zone zone] [--as-of YYYY-MM-DD] [--email addr]'

function parseFlags(argv) {
  const string = { type: 'string' }
  const { values } = parseArgs({
    args: argv,
    options: {
      out: string, year: string, org: string, clones: string, zone: string, 'as-of': string,
      email: { type: 'string', multiple: true },
    },
  })
  if (!values.out?.trim()) throw new Error(usage)
  const clones = values.clones?.split(',').map(path => path.trim()) ?? []
  if (clones.includes('')) throw new Error('Expected --clones to list local clone directories')
  return {
    out: values.out, year: values.year, org: values.org, zone: values.zone,
    asOf: values['as-of'], clones, emails: values.email,
  }
}

export async function main(argv, { gh, git, sleep, now, stderr, writeFile }) {
  try {
    const { out, ...options } = parseFlags(argv)
    const stats = await collectStats({ ...options, gh, git, sleep, now })
    await writeFile(out, JSON.stringify(stats, null, 2) + '\n')
    return 0
  } catch (error) {
    const line = error.message.trim().replace(/\s*[\r\n]+\s*/g, ' ') + '\n'
    if (typeof stderr === 'function') stderr(line)
    else stderr.write(line)
    return 1
  }
}

const execute = promisify(execFile)

async function run(command, args, cwd) {
  try {
    const { stdout } = await execute(command, args, { cwd, maxBuffer: 128 * 1024 * 1024 })
    return stdout
  } catch (error) {
    if (error.stderr?.trim()) error.message = error.stderr.trim()
    throw error
  }
}

async function writePrivateFile(path, contents) {
  const file = await open(path, 'w', 0o600)
  try {
    // The creation mode alone does not protect an existing file.
    await file.chmod(0o600)
    await file.writeFile(contents)
  } finally {
    await file.close()
  }
}

if (import.meta.main) {
  const realIo = {
    gh: args => run('gh', args),
    git: (cwd, args) => run('git', args, cwd),
    sleep, now: () => new Date(), stdout: process.stdout, stderr: process.stderr,
    writeFile: writePrivateFile,
  }
  process.exitCode = await main(process.argv.slice(2), realIo)
}
