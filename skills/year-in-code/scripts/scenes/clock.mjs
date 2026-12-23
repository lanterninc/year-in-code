export function render({ byHour, peakHour, nickname, source }, { frame, mast, text }) {
  const hour = `${peakHour % 12 || 12} ${peakHour < 12 ? 'AM' : 'PM'}`
  const max = Math.max(...byHour, 1)
  const bars = byHour.map((n, i) => {
    const color = i === peakHour ? 'amber' : n === 0 ? 'empty' : 'purple'
    return `<i class="hour" style="height:${32 + n / max * 430}px;background:var(--${color})"></i>`
  })
  return frame(`
    ${mast('Peak hour · ' + source)}
    <div class="stack">
      ${text(nickname, 'heavy', 110, 'nickname')}
      <div class="dial">${bars.join('')}</div>
      <div class="axis">${['12 AM', '6 AM', 'Noon', '6 PM'].map(t => text(t, 'mono dim one', 34)).join('')}</div>
      ${text(hour, 'hero peak one', 206)}
    </div>`, `
    .dial { height: 508px; display: flex; align-items: flex-end; gap: 7px }
    .hour { width: 32px; border-radius: 8px; transform-origin: center bottom }
    .axis { display: grid; grid-template-columns: repeat(4, 1fr); margin-top: -20px }
    .peak { margin-top: 28px }`, `
    select('.hour').forEach((bar, i) => {
      const angle = i * Math.PI / 12;
      const ring = {
        x: 468 + Math.sin(angle) * 226 - (i * 39 + 16),
        y: -238 - Math.cos(angle) * 226,
        scaleY: 32 / bar.offsetHeight
      };
      tl.fromTo(bar, {opacity: .18}, {opacity: 1, duration: .09*time}, .16*time*i/24);
      tl.fromTo(bar, ring, {x: 0, y: 0, scaleY: 1, duration: .39*time, ease: 'power3.inOut'},
        (.24 + .27*i/24)*time);
    });
    enter('.peak, .axis', {opacity: 0}, {opacity: 1}, .56, .23, .12);`)
}
