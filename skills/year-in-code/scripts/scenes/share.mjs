export function render({ stats, cta }, { frame, mast, name, year, text, count, picture }) {
  return frame(`
    ${mast('Year in code · GitHub')}
    <div class="byline">
      ${text(name, 'heavy one', 134)}
      ${text(year, 'heavy hot right one', 120)}
    </div>
    <div class="tiles">
      ${stats.map(({ value, label }) => `<div class="tile">
        <i class="cell light"></i>
        ${count(value, 'heavy', 120, 'value')}
        ${text(label, '', 45, 'label')}
      </div>`).join('')}
    </div>
    ${cta ? text(cta, 'mono', 40, 'cta') : ''}
    <div class="credit">
      ${picture('assets/lantern-logo.svg', 'logo', 1)}
      ${text('Design by Lantern', 'one', 42)}
    </div>`, `
    .byline { display: grid; grid-template-columns: 1fr 318px; gap: 28px; align-items: baseline; margin: 20px 0 }
    .tiles { flex: 1; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 20px }
    .tile { display: flex; flex-direction: column; background: var(--empty); border-radius: 48px; padding: 34px; gap: 16px }
    .tile .cell { width: 44px; margin-bottom: auto; background: var(--amber) }
    .tile:nth-child(2) .cell, .tile:nth-child(3) .cell { background: var(--purple) }
    .tile:first-child { background: var(--amber); color: var(--ground) }
    .tile:first-child .cell { background: var(--ground) }
    .tile:last-child { background: var(--purple); color: var(--ground) }
    .tile:last-child .cell { background: var(--ground) }
    .tile .type:last-child { height: 100px }
    .credit { display: flex; gap: 24px; align-items: center }
    .credit img { width: 68px; height: 68px }`, `
    enter('.tile', {scale: .8, opacity: 0}, {scale: 1, opacity: 1}, 0, .27, .24, 'expo.out');
    enter('.credit', {opacity: 0}, {opacity: 1}, .41, .21);`)
}
