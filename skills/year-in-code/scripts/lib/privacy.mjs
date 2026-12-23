import { onScreenText } from './story.mjs'

export function checkPrivacy(story, stats) {
  const pr = stats.pullRequests ?? {}
  const privateText = new Map()
  function add(s) {
    if (s?.trim()) privateText.set(s.toLowerCase(), s)
  }
  for (const item of [pr.biggest, ...pr.onBusiestDay ?? [], ...pr.featureTitles ?? []]) {
    if (item?.private === true) add(item.title)
  }
  for (const item of pr.byRepo ?? []) {
    const name = item.repo.split('/').at(-1)
    if (item.private === true && [...name].length >= 4) add(name)
  }
  for (const member of stats.team?.members ?? []) {
    if (member.viewer || member.login?.toLowerCase() === stats.viewer?.login?.toLowerCase()) continue
    add(member.login)
    add(member.firstName)
  }

  const problems = []
  for (const { scene, text } of onScreenText(story)) {
    const lower = text.toLowerCase()
    for (const [needle, match] of privateText) {
      if (lower.includes(needle)) problems.push(`${scene}: "${text}" contains private text "${match}"`)
    }
  }
  return problems
}
