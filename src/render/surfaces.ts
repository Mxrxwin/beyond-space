// Synthetic colour maps for bodies without an embedded survey map.
// Each octave wraps in longitude. A fixed seed keeps visits reproducible.
export const mapWidth = 512,
  mapHeight = 256
export function surfacePixels(id: string, color: string) {
  let seed = 37
  for (const ch of id) seed = Math.imul(seed, 31) + ch.charCodeAt(0)
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const w = mapWidth,
    h = mapHeight
  function noise(start: number, end: number) {
    const result = new Float32Array(w * h)
    for (let cells = start; cells <= end; cells *= 2) {
      const grid = new Float32Array(cells * (cells / 2 + 1))
      for (let k = 0; k < grid.length; k++) grid[k] = random() - 0.5
      const amplitude = Math.pow(start / cells, 0.48)
      for (let y = 0; y < h; y++) {
        const v = (cells * y) / w,
          row = Math.floor(v) * cells
        let fy = v % 1
        fy *= fy * (3 - 2 * fy)
        for (let x = 0; x < w; x++) {
          const u = (cells * x) / w,
            left = row + Math.floor(u),
            right = row + ((Math.floor(u) + 1) % cells)
          let fx = u % 1
          fx *= fx * (3 - 2 * fx)
          result[y * w + x] +=
            amplitude *
            ((grid[left] * (1 - fx) + grid[right] * fx) * (1 - fy) +
              (grid[left + cells] * (1 - fx) + grid[right + cells] * fx) * fy)
        }
      }
    }
    return result
  }
  const land = noise(8, 64),
    detail = noise(64, 512)
  const rgb = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16))
  const rocky = /^(trappist-1|barnard|proxima)-[b-h]$/.test(id)
  const layered = ['trappist-1-c', 'trappist-1-g', 'barnard-b'].includes(id)
  const pixels = new Uint8ClampedArray(4 * w * h)
  for (let j = 0; j < w * h; j++) {
    const x = ((j % w) * Math.PI * 2) / w,
      lat = (Math.floor(j / w) / h - 0.5) * Math.PI
    const n = land[j],
      grain = detail[j],
      t = n + 0.45 * grain
    let value = 0.85 + 0.45 * t,
      red = 0,
      blue = 0
    if (layered) {
      const relief = n + 0.14 * grain + 0.21 * Math.sin(lat * 5 + 0.85 * Math.sin(4 * x))
      const strata = Math.sin(relief * 35)
      value = 0.84 + 0.37 * relief + 0.06 * strata + 0.16 * grain
      red = 12 * Math.tanh(relief * 6)
      blue = 18 * Math.cos(relief * 9)
    } else if (rocky) {
      const bed = Math.tanh(8 * (t + 0.09 * Math.sin(9 * x + 3 * n)))
      const ridge = Math.exp(-Math.abs(t) * 26)
      value = 0.81 + 0.29 * t + 0.14 * bed + 0.15 * ridge
      red = 18 * bed
      blue = 11 * grain - 16 * bed
    } else if (id === 'titan') {
      value = 0.91 + 0.06 * n + 0.03 * Math.sin(lat * 14 + n * 0.3) - 0.14 * lat * lat
      blue = lat * lat * 18
    } else if (id === 'io') {
      red = 32 * Math.sin(t * 6)
      blue = -42 * n
      value = 0.89 + 0.27 * t - 0.52 * Math.max(0, grain - 0.35)
    } else if (id === 'europa' || id === 'enceladus') {
      const europa = id === 'europa'
      const fault = Math.min(
        Math.abs(Math.sin(4 * x + 14 * lat + 4 * Math.sin(x * 3 + lat) + n * 0.55)),
        Math.abs(Math.sin(5 * x - 9 * lat + 3 * Math.cos(5 * x + lat) + n * 0.64)),
      )
      const line = Math.exp(-fault * 8) * (europa ? 0.95 + 0.5 * grain : Math.max(0, lat - 0.25))
      value = 0.91 + 0.16 * t - 0.34 * line
      red = europa ? 36 * line : 0
      blue = europa ? -30 * line : 44 * line
    } else if (id === 'pluto' || id === 'triton') {
      const frost = Math.min(1, Math.max(0, (Math.abs(lat) + t * 0.65 - 0.48) * 2))
      value = 0.73 + 0.33 * t + 0.38 * frost
      blue = 50 * frost
      red = 22 * (1 - frost)
    } else if (id === 'iapetus') value *= 0.63 + 0.46 * Math.tanh(4 * (Math.cos(x) + t * 0.4))
    else if (id === 'ganymede') value += 0.12 * Math.tanh(12 * t)
    pixels[j * 4] = rgb[0] * value + red
    pixels[j * 4 + 1] = rgb[1] * value
    pixels[j * 4 + 2] = rgb[2] * value + blue
    pixels[j * 4 + 3] = 255
  }
  const count = layered
    ? 70
    : rocky
      ? 170
      : ['titan', 'europa', 'enceladus', 'pluto', 'triton'].includes(id)
        ? 0
        : id === 'callisto'
          ? 1900
          : id === 'io'
            ? 220
            : 680
  for (let j = 0; j < count; j++) {
    const x0 = Math.floor(random() * w),
      y0 = Math.floor((0.5 + Math.asin(2 * random() - 1) / Math.PI) * h)
    const r = 1 + Math.pow(random(), 6) * 9
    for (let y = Math.max(0, Math.floor(y0 - r)); y <= Math.min(h - 1, y0 + r); y++)
      for (let x = Math.floor(x0 - r); x <= x0 + r; x++) {
        const d = Math.hypot(x - x0, y - y0) / r
        if (d > 1) continue
        const k = (y * w + ((x + w) % w)) * 4
        const v =
          id === 'io' ? (d < 0.48 ? -0.69 : -0.22) : d > 0.78 ? 0.22 : -0.12 + (0.38 * (y - y0)) / r
        for (let i = 0; i < 3; i++) pixels[k + i] += v * 170
      }
  }
  return pixels
}
