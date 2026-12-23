import { barChart } from './bars.mjs'

export function render({ metric, members }, ctx) {
  const rows = members.toSorted((a, b) => b.value - a.value).map(member => ({
    label: member.label, value: member.value,
    highlight: member.you, animal: member.animal ?? (member.you ? null : 'dodo'),
  }))
  return barChart(ctx.mast('On the team'), ctx.text(metric, 'heavy', 90, 'metric'), rows, null, ctx)
}
