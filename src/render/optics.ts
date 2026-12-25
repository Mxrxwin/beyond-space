// All lengths in the lens model use the Schwarzschild radius as one unit.
export const shadowRatio = 1.5 * Math.sqrt(3)
export const lensWidth = 1024,
  lensHeight = 256,
  lensExtent = 16

// Advance u = Rs / r along a null geodesic from a distant observer.
// A ray intersects a thin disk at phi and again at phi + pi. Store both
// inverse radii in RG and BA. Bilinear interpolation works across byte carries.
export function lensTable() {
  const table = new Uint8Array(lensWidth * lensHeight * 4)
  const store = (row: number, i: number, channel: number, value: number) => {
    const k = 4 * (row * lensWidth + i) + channel
    table[k] = value >> 8
    table[k + 1] = value & 255
  }
  const step = Math.PI / (lensHeight - 1)
  for (let i = 0; i < lensWidth; i++) {
    const b = (lensExtent * i) / (lensWidth - 1)
    let u = 0,
      du = 1 / Math.max(0.01, b)
    for (let j = 0; j <= 2 * (lensHeight - 1); j++) {
      const value = Math.round(Math.min(1, u) * 65535)
      if (j < lensHeight) store(j, i, 0, value)
      if (j >= lensHeight - 1) store(j - lensHeight + 1, i, 2, value)
      if (u >= 1) continue
      // Velocity Verlet for u'' = 1.5 u² - u. Stop at the horizon or infinity.
      du += 0.5 * step * u * (1.5 * u - 1)
      u += step * du
      if (u <= 0) break
      du += 0.5 * step * u * (1.5 * u - 1)
    }
  }
  return table
}

// Two adjacent slices of a periodic 3D volume share a texture fetch.
export function noiseTable() {
  const data = new Uint8Array(256 * 256 * 4)
  let s = 4153757
  for (let i = 0; i < data.length; i += 4) {
    for (let j = 0; j < 3; j++) {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0
      data[i + j] = s >>> 24
    }
    data[i + 3] = 255
  }
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++)
      data[4 * (y * 256 + x) + 1] = data[4 * (((y + 79) & 255) * 256 + ((x + 37) & 255))]
  return data
}
