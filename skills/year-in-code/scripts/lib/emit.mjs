import { mkdir, readFile, readdir, writeFile, copyFile } from 'node:fs/promises'
import { join, extname, basename, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { planScenes } from './plan.mjs'
import { renderScene, validateStory } from './story.mjs'

const assets = fileURLToPath(new URL('../../assets/', import.meta.url))
const dimensions = 'data-width="1080" data-height="1920"'
const cli = 'npx --yes hyperframes@0.10.66'
const json = value => JSON.stringify(value, null, 2) + '\n'
const precision = n => Number(n.toFixed(9))

function index(scenes, seconds) {
  const hosts = scenes.map(({ id, start, duration }) => {
    const end = precision(start + duration)
    return `    <div class="clip" id="${id}" data-composition-id="${id}"
      data-composition-src="compositions/${id}.html"
      data-start="${precision(start)}" data-duration="${precision(end - precision(start))}"
      data-track-index="1" data-track-kind="graphics" ${dimensions}></div>`
  })
  return `<!doctype html>
<html lang="en" data-resolution="portrait">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=1080, height=1920">
  <title>Year in Code</title>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    html, body, #root { margin: 0; width: 1080px; height: 1920px; background: #0a0d12; overflow: hidden }
    #root { position: relative }
    .clip { position: absolute; inset: 0 }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${seconds}" ${dimensions}>
${hosts.join('\n')}
  </div>
  <script>
    window.__timelines = window.__timelines || {};
    window.__timelines["main"] = gsap.timeline({ paused: true });
  </script>
</body>
</html>
`
}

// Measure only during composition setup. Count-based sizing handles normal
// copy. Condense exceptionally wide glyphs without truncation or a third line.
function fitLines(stage) {
  for (const span of stage.querySelectorAll('.copy')) {
    const box = span.parentElement
    const width = box.clientWidth
    const height = parseFloat(getComputedStyle(box).lineHeight)
    if (!width || !height) continue
    let target = width
    if (box.classList.contains('one')) {
      target = Math.max(width, span.scrollWidth)
    } else if (span.offsetHeight > height * 2 + 1) {
      let lo = width
      let hi = width * Math.ceil(span.offsetHeight / height)
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2)
        span.style.width = mid + 'px'
        if (span.offsetHeight > height * 2 + 1) lo = mid
        else hi = mid
      }
      target = hi
    }
    if (target > width) {
      span.style.width = target + 'px'
      span.style.transform = 'scaleX(' + width / target + ')'
    }
  }
}

function animateCounters(tl, select, time) {
  select('.count .copy').forEach((node, i, all) => {
    const label = node.textContent
    const match = label.match(/^([\d,]+(?:\.\d+)?)(.*)$/)
    if (!match) return
    const end = Number(match[1].replaceAll(',', ''))
    if (!Number.isFinite(end)) return
    const decimals = match[1].split('.')[1]?.length ?? 0
    const format = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals, maximumFractionDigits: decimals,
    })
    const state = { value: 0 }
    tl.fromTo(state, { value: 0 }, {
      value: end, duration: time * .59, ease: 'power2.out',
      onUpdate() {
        node.textContent = state.value === end ? label : format.format(state.value) + match[2]
      },
    }, time * (.03 + .29 * i / all.length))
  })
}

function composition({ id, duration }, base, { data, variables, body, css = '', motion = '' }) {
  const bindings = JSON.stringify(variables).replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('<', '&lt;')
  return `<template>
<style>
${base.replaceAll('#SCENE', '#' + id)}
${css}
</style>
<div id="${id}" data-composition-id="${id}" ${dimensions} data-composition-variables='${bindings}'>
  <div id="${id}-stage" class="stage">
${body}
  </div>
</div>
<script>
{
  const data = ${JSON.stringify(data, null, 2).replaceAll('<', '\\u003c')};
  const stage = document.getElementById("${id}-stage");
  const select = gsap.utils.selector(stage);
  const time = ${precision(duration - 1.25)};
  const tl = gsap.timeline({ paused: true });
  ${fitLines.toString()}
  fitLines(stage);
  ${animateCounters.toString()}
  animateCounters(tl, select, time);
  function enter(selector, from, to, at, length, spread = 0, ease = 'power4.out') {
    const nodes = select(selector);
    if (nodes.length) tl.fromTo(nodes, from, {
      ...to, duration: length * time, stagger: { amount: spread * time }, ease
    }, at * time);
  }
  enter('.signal i', { scale: .3, opacity: .35 }, { scale: 1, opacity: 1 }, 0, .18, .09);
  enter('.rise', { y: 32, opacity: 0 }, { y: 0, opacity: 1 }, .04, .24, .27);
  enter('.light', { scale: .25, opacity: .12 }, { scale: 1, opacity: 1 }, .06, .24, .56);
  enter('.grow', { scaleX: 0, transformOrigin: 'left center' }, { scaleX: 1 }, .13, .47, .31);
  ${motion}
  window.__timelines = window.__timelines || {};
  window.__timelines["${id}"] = tl;
}
</script>
</template>
`
}

function prepareImages(scenes) {
  const copies = new Map()
  const pictures = new Map()
  for (const { entry } of scenes) {
    if (entry.type === 'share') copies.set('lantern-logo.svg', join(assets, 'lantern-logo.svg'))
    if (entry.type === 'team' || (entry.type === 'percentile' && entry.mode === 'curve')) {
      const team = entry.type === 'team'
      for (const member of team ? entry.members : entry.markers) {
        const animal = member.animal ?? (team && !member.you ? 'dodo' : null)
        if (!animal) continue
        const file = 'animals/' + animal + '.svg'
        copies.set(file, join(assets, file))
      }
    }
    if (!['features', 'gallery'].includes(entry.type)) continue
    for (const item of entry.items) {
      if (!item.image) continue
      const path = resolve(item.image)
      if (/^(story|stats)\.json$/i.test(basename(path))) throw new Error('Private JSON cannot be an image')
      if (!pictures.has(path)) {
        const ext = extname(path).replace(/[^a-zA-Z0-9.]/g, '')
        const file = 'image-' + (pictures.size + 1) + ext
        copies.set(file, path)
        pictures.set(path, 'assets/' + file)
      }
      item.image = pictures.get(path)
    }
  }
  return copies
}

export async function emitProject(story, projectDir, { force = false } = {}) {
  const errors = validateStory(story)
  if (errors.length) throw new Error(errors.join('\n'))
  await mkdir(projectDir, { recursive: true })
  if (!force && (await readdir(projectDir)).length) {
    throw new Error('Project directory is not empty. Use --force to overwrite the project.')
  }

  const scenes = planScenes(structuredClone(story))
  const seconds = precision(scenes.at(-1).start + scenes.at(-1).duration)
  const copies = prepareImages(scenes)
  const base = await readFile(join(assets, 'base.css'), 'utf8')
  const write = (file, content) => writeFile(join(projectDir, file), content)
  await mkdir(join(projectDir, 'compositions'), { recursive: true })
  await mkdir(join(projectDir, 'assets'), { recursive: true })
  for (const [file, source] of copies) {
    if (file.startsWith('animals/')) await mkdir(join(projectDir, 'assets/animals'), { recursive: true })
    await copyFile(source, join(projectDir, 'assets', file))
  }
  for (const scene of scenes) {
    const html = renderScene(scene, story, parts => composition(scene, base, parts))
    await write('compositions/' + scene.id + '.html', html)
  }
  await write('index.html', index(scenes, seconds))
  await write('hyperframes.json', json({
    $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json',
    registry: 'https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry',
    paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' },
    media: { autoProxy: true },
  }))
  const name = 'year-in-code-' + story.year
  await write('meta.json', json({ id: name, name, createdAt: new Date().toISOString() }))
  await write('package.json', json({
    name, private: true, type: 'module',
    scripts: { dev: cli + ' preview', check: cli + ' check', render: cli + ' render', share: cli + ' share' },
  }))
  return { scenes: scenes.length, seconds }
}
