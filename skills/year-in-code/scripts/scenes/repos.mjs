export function render({ count: total, top, languages }, { frame, mast, count, text }) {
  const colors = ['amber', 'purple', 'ink', 'dim', 'heat3']
  const swatch = i => 'background:var(--' + colors[i] + ')'
  return frame(`
    ${mast('Repositories')}
    <div class="stack">
      <div>${count(total, 'hero', 226)}${text(total === 1 ? 'repo worked in' : 'repos worked in', 'rise', 85)}</div>
      ${languages.length ? `<div class="languages">
        <div class="spectrum">${languages.map(({ share }, i) =>
          `<i class="grow" style="${swatch(i)};flex:${share}"></i>`).join('')}</div>
        <div class="legend">${languages.map(({ name, share }, i) =>
          `<div class="language"><i class="cell light" style="${swatch(i)}"></i>
            ${text(name, 'one', 38)}${count(Math.round(share * 100) + '%', 'mono dim right', 35)}
          </div>`).join('')}</div>
      </div>` : ''}
      ${top.length ? `<div class="repo-list">
        ${text('Most pull requests merged', 'mono kicker rise one', 35)}
        ${top.map(repo => `<div class="repo">
          ${text(repo.label, 'rise', 48, 'label')}
          ${count(repo.merged, 'hot right', 49)}
        </div>`).join('')}
      </div>` : ''}
    </div>`, `
    .languages { margin: 12px 0 }
    .spectrum { display: flex; gap: 8px; height: 78px; margin-bottom: 30px }
    .spectrum i { min-width: 12px; border-radius: 14px }
    .legend { display: grid; grid-template-columns: repeat(2,1fr); gap: 18px 48px }
    .language { display: grid; grid-template-columns: 30px 1fr 104px; gap: 14px; align-items: center }
    .repo-list { margin-top: 18px }
    .repo { display: grid; grid-template-columns: 1fr 196px; align-items: center; gap: 28px; margin-top: 28px }`)
}
