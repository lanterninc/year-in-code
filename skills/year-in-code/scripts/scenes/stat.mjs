export function render({ kicker, value, label, note }, { frame, mast, count, text, matrix }) {
  const cells = matrix(13, 39, i => {
    const row = Math.floor(i / 13)
    const x = i % 13
    if ((x + row) % 6 === 0) return 'lilac'
    return (x + row) % 3 === 0 ? 'gold' : ''
  })
  return frame(`
    ${mast(kicker ?? 'Year in code', 'kicker')}
    <div class="stack">
      ${cells}
      ${count(value, 'hero', 260, 'value')}
      ${text(label, 'rise', 88, 'label')}
      ${note ? text(note, 'mono dim rise', 40, 'note') : ''}
    </div>`)
}
