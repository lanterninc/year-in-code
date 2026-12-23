export function render({ headline }, { frame, mast, text, matrix }) {
  // Two interlocking, stepped chevrons echo the angle brackets in source code.
  const mark = matrix(15, 15 * 9, i => {
    const x = i % 15
    const y = Math.floor(i / 15)
    const left = x - Math.abs(4 - y)
    const right = 14 - x - Math.abs(4 - y)
    if (left >= 0 && left < 3) return 'gold'
    if (right >= 0 && right < 3) return 'lilac'
    if (x === 8 - Math.round((y - 1) / 2)) return 'paper'
    return ''
  }, 'mark', 'pixel')
  return frame(`
    ${mast('Year in code')}
    <div class="stack spread opener">
      ${mark}
      ${text(headline, 'heavy headline', 174, 'headline')}
    </div>`, `
    .opener { padding: 50px 0 78px }
    .mark { gap: 9px }
    .headline { line-height: .98 }`, `
    enter('.pixel', {scale: .4, opacity: .3}, {scale: 1, opacity: 1}, 0, .34, .53, 'expo.out');
    enter('.headline', {y: 54, opacity: .5}, {y: 0, opacity: 1}, .09, .48);`)
}
