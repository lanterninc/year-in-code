#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { validateStory, onScreenText } from './lib/story.mjs'
import { checkPrivacy } from './lib/privacy.mjs'
import { emitProject } from './lib/emit.mjs'

async function json(file) {
  return JSON.parse(await readFile(file, 'utf8'))
}

export async function main(argv, { stdout, stderr }) {
  try {
    const { values, positionals } = parseArgs({
      args: argv, allowPositionals: true,
      options: { stats: { type: 'string' }, list: { type: 'boolean' }, force: { type: 'boolean' } },
    })
    if (positionals.length !== 2) {
      throw new Error('Usage: node scripts/build.mjs <story.json> <projectDir> [--stats <stats.json>] [--list] [--force]')
    }
    const [input, project] = positionals
    const story = await json(input)
    if (Array.isArray(story?.scenes)) {
      for (const scene of story.scenes) {
        if (!Array.isArray(scene?.items)) continue
        for (const item of scene.items) {
          if (typeof item?.image === 'string') item.image = resolve(dirname(input), item.image)
        }
      }
    }
    const errors = validateStory(story)
    if (!errors.length && values.stats !== undefined) errors.push(...checkPrivacy(story, await json(values.stats)))
    if (errors.length) {
      for (const error of errors) stderr.write(error + '\n')
      return 1
    }
    if (values.list) {
      for (const { scene, text } of onScreenText(story)) stdout.write(`${scene}: ${text}\n`)
    } else {
      const { scenes, seconds } = await emitProject(story, project, { force: values.force })
      stdout.write(`year-in-code 0.1.0 · ${scenes} scenes · ${seconds} seconds\n`)
    }
    return 0
  } catch (error) {
    stderr.write(error.message + '\n')
    return 1
  }
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2), process)
