export function render({ share, top }, { frame, mast, count, text, matrix }) {
  const pct = Math.round(100 * share)
  const commits = matrix(20, 100, i => i < pct ? 'lilac' : 'gold', 'commits', 'commit')
  return frame(`
    ${mast('Agent co-authors')}
    <div class="stack">
      ${commits}
      <div>
        ${count(pct + '%', 'hero violet', 240)}
        ${text('of commits were built with an agent', 'rise', 79)}
      </div>
      <div class="leaders">
        ${top.map(agent => `<div class="leader">
          ${text(agent.name, 'one', 54)}
          ${count(agent.count, 'mono violet right', 48)}
        </div>`).join('')}
      </div>
    </div>`, `
    .commits { gap: 9px; margin-bottom: 22px }
    .leaders { margin-top: 22px }
    .leader { border-top: 3px solid var(--empty); padding: 17px 0; display: grid; grid-template-columns: 1fr 320px }`, `
    enter('.commit', {scale: .2}, {scale: 1}, 0, .19, .22);
    enter('.commit.lilac', {backgroundColor: '#ffb000'}, {backgroundColor: '#8f7cff'}, .18, .13, .46);
    enter('.leader', {opacity: 0, x: 36}, {opacity: 1, x: 0}, .46, .26, .20);`)
}
