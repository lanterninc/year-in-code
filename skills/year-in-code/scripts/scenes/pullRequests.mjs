export function render({ merged, reviewed, biggest }, { frame, mast, text, count }) {
  return frame(`
    ${mast('Pull requests')}
    <div class="stack">
      <div>
        ${count(merged, 'hero', 276)}
        ${text('merged', 'heavy rise', 112)}
      </div>
      ${reviewed === undefined ? '' : `<div class="review">
        ${count(reviewed, 'violet heavy', 92)}
        ${text('reviewed', 'rise', 64)}
      </div>`}
      ${biggest ? `<div class="biggest">
        ${text('Largest merge', 'mono kicker rise', 36)}
        ${text(biggest.description, 'rise', 64, 'description')}
        <div class="diff">
          <i class="cell gold light"></i>
          ${count(biggest.linesChanged, 'hot', 52)}
          ${text('lines changed', 'mono one', 38)}
        </div>
      </div>` : ''}
    </div>`, `
    .review, .diff { display: flex; gap: 24px; align-items: baseline }
    .review .count, .diff .count { max-width: 440px }
    .biggest { background: var(--empty); padding: 52px; border-radius: 50px; display: grid; gap: 32px; margin-top: 50px }
    .diff { align-items: center; gap: 18px }
    .diff .cell { width: 32px }`, `
    enter('.biggest', {scale: .86, opacity: 0}, {scale: 1, opacity: 1}, .31, .42);`)
}
