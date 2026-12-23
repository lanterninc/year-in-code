export function fitSize(text, limit, basePx, minPx) {
  const length = [...text].length
  return length <= limit ? basePx : Math.max(minPx, Math.floor(basePx * limit / length))
}
