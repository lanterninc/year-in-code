import { cards } from './features.mjs'

export function render({ title, items }, ctx) {
  return cards(ctx.mast('Gallery'), ctx.text(title, 'heavy', 104, 'title'), items, ctx, 1.5)
}
