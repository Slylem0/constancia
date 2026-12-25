// A QR-like block: three finder squares and a fixed scatter of modules. Decorative, not a code.
const qrSize = 15
export const qrPath = (() => {
  const cells = Array.from({ length: qrSize }, () => Array<boolean>(qrSize).fill(false))
  let seed = 11
  for (const row of cells) for (let x = 0; x < qrSize; x++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    row[x] = (seed >> 16) % 3 === 0
  }
  for (const [ox, oy] of [[0, 0], [8, 0], [0, 8]]) {
    for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) {
      const x = ox + dx, y = oy + dy
      if (x < 0 || y < 0 || x >= qrSize || y >= qrSize) continue
      const inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6
      const ring = dx === 0 || dx === 6 || dy === 0 || dy === 6
      const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4
      cells[y][x] = inside && (ring || core)
    }
  }
  return cells.flatMap((row, y) => row.flatMap((on, x) => on ? [`M${x} ${y}h1v1h-1z`] : [])).join('')
})()
