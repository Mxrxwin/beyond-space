// Radial profile in km from Saturn's centre, from the PDS Ring-Moon
// Systems Node. Optical depth, colour and fine striations are illustrative.
export const saturnRadius = 58232,
  ringExtent = 2.44
export function opacity(km: number) {
  if (km < 66900 || km > 140612) return 0
  if (km < 74491) return 0.09
  if (km < 91975) return 0.32
  if (km < 117570) return 0.94
  if (km < 122050) return 0.055
  if ((km >= 133423 && km < 133745) || (km >= 136487 && km < 136522)) return 0
  if (km < 136770) return 0.72
  return km >= 139826 ? 0.39 : 0
}
export const profileWidth = 4096
export function ringProfile() {
  const profile = new Uint8ClampedArray(4 * profileWidth)
  for (let j = 0; j < profileWidth; j++) {
    const km = ((j + 0.5) / profileWidth) * ringExtent * saturnRadius
    const stripe =
      0.88 +
      0.055 * Math.sin(km * 0.002) +
      0.085 * Math.sin(km * 0.007) +
      0.08 * Math.cos(km * 0.021) +
      0.055 * Math.sin(km * 0.069)
    const v = stripe * (km < 91975 ? 0.76 : km < 117570 ? 1 : 0.89)
    profile.set([252 * v, 231 * v, 199 * v, 255 * opacity(km) * stripe], j * 4)
  }
  return profile
}
// Cache two halves for the 2D fallback so the disk occludes the far side.
export function createRings() {
  let halves: HTMLCanvasElement[] | undefined
  return (g: CanvasRenderingContext2D, x: number, y: number, r: number, front: boolean) => {
    if (!halves) {
      const profile = ringProfile()
      halves = [-1, 1].map((sign) => {
        const c = document.createElement('canvas')
        c.width = 2048
        c.height = 320
        const ctx = c.getContext('2d')!
        const frame = ctx.createImageData(c.width, c.height)
        for (let i = 0; i < c.width * c.height; i++) {
          const u = ((i % c.width) + 0.5) / 1024 - 1,
            v = (Math.floor(i / c.width) + 0.5) / 320
          const k = 4 * Math.floor(profileWidth * Math.hypot(u, sign < 0 ? 1 - v : v))
          if (k < profile.length) for (let j = 0; j < 4; j++) frame.data[4 * i + j] = profile[k + j]
        }
        ctx.putImageData(frame, 0, 0)
        return c
      })
    }
    const size = r * ringExtent
    g.save()
    g.translate(x, y)
    g.rotate(-0.28)
    g.drawImage(halves[front ? 1 : 0], -size, front ? 0 : -size * 0.31, 2 * size, size * 0.31)
    g.restore()
  }
}
