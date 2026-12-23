import { CARD_SECONDS } from '../lib/plan.mjs'

export function render({ count: total, items }, ctx) {
  const { mast, count, text, matrix } = ctx
  const header = mast('Features shipped')
  const intro = `<div>${count(total, 'hero', items.length ? 202 : 300)}
    ${text(total === 1 ? 'feature shipped' : 'features shipped', 'one', items.length ? 75 : 92)}</div>`
  if (!items.length) {
    const art = matrix(12, 60, i => (i * 7 % 13) < 6 ? 'gold' : 'lilac')
    return ctx.frame(`${header}<div class="stack">${intro}${art}</div>`)
  }
  return cards(header, intro, items, ctx, 2.5)
}

export function cards(header, intro, items, ctx, opening) {
  const { frame, text, matrix, picture, duration } = ctx
  const fullDuration = opening + items.length * CARD_SECONDS
  const slot = (duration - 1.25) / (fullDuration - 1.25)
  const deck = items.map(({ label, image }, i) => {
    const pattern = row => matrix(12, 36, n => {
      const step = (n % 12 + row * 5 + i * 3) % 12
      if (step % 5 === Math.floor(n / 12)) return 'gold'
      return step === 4 || step === 8 ? 'lilac' : 'low'
    }, '', '')
    return `<div class="card">
      ${image ? `<div class="phone">${picture(image, 'shot-' + i, i + 1)}</div>
        ${text(label, 'center', 62, 'label')}` :
      `<div class="poster">${pattern(0)}${text(label, 'heavy', 92, 'label')}${pattern(1)}</div>`}
    </div>`
  })
  return frame(`
    ${header}
    ${intro}
    <div class="deck">${deck.join('')}</div>
    <div class="steps">${items.map(() => '<i></i>').join('')}</div>`, `
    .deck { position: relative; flex: 1 }
    .card { position: absolute; inset: 0; display: flex; align-items: center; flex-direction: column; gap: 26px }
    .card > .type { width: 100% }
    .phone { flex: 1; min-height: 0; width: 62%; border: 12px solid var(--empty); background: var(--empty); border-radius: 60px; overflow: hidden; position: relative }
    .phone img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: top }
    .poster { width: 100%; height: 100%; padding: 44px; background: var(--empty); border-radius: 58px;
      display: flex; flex-direction: column; justify-content: space-between }
    .poster .matrix { gap: 10px }
    .poster .cell:not(.gold):not(.lilac) { background: var(--ground) }
    .steps { display: flex; gap: 14px }
    .steps i { flex: 1; background: var(--empty); height: 22px; border-radius: 7px }`, `
    const cards = select('.card');
    const steps = select('.steps i');
    const slot = ${slot};
    cards.forEach((card, i) => {
      const at = (${opening} + ${CARD_SECONDS} * i) * slot;
      if (i) tl.fromTo(cards[i-1], {autoAlpha: 1}, {autoAlpha: 0, duration: .14 * slot, immediateRender: false}, at - .14 * slot);
      tl.fromTo(card, {scale: .94, autoAlpha: 0}, {scale: 1, autoAlpha: 1, duration: .4 * slot, ease: 'power4.out'}, at);
      tl.fromTo(steps[i], {backgroundColor: '#161b24'}, {backgroundColor: '#ffb000', duration: .22 * slot}, at);
    });`)
}
