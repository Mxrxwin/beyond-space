import { nebulae } from './nebulae.js'
import type { Morphology } from '../atlas/types.js'
import { lensExtent, shadowRatio } from './optics.js'
// Seeded particles are illustration layers, never catalogue entries.
export function random(seed = 17) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function glow(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1,
) {
  if (r <= 0) return
  const fill = g.createRadialGradient(x, y, 0, x, y, r)
  fill.addColorStop(0, color)
  fill.addColorStop(1, color.slice(0, 7) + '00')
  g.save()
  g.globalAlpha *= alpha
  g.fillStyle = fill
  g.fillRect(x - r, y - r, 2 * r, 2 * r)
  g.restore()
}
export function background(g: CanvasRenderingContext2D, w: number, h: number) {
  const rng = random()
  g.fillStyle = '#010204'
  g.fillRect(0, 0, w, h)
  // A faint band of unresolved light, built once per viewport. The dark
  // lane and the brighter knots are procedural, separate from survey data.
  const dust = random(812)
  const size = Math.min(w, h)
  for (let i = 0; i < 110; i++) {
    const t = dust()
    const y = h * (0.84 - 0.68 * t + 0.055 * Math.sin(t * 10))
    const offset = (dust() + dust() - 1) * size * 0.19
    const radius = size * (0.045 + 0.115 * dust())
    const warm = t > 0.58 && t < 0.82
    glow(g, t * w, y + offset, radius, warm ? '#aa7763' : '#416590', 0.012 + 0.026 * dust())
  }
  for (let i = 0; i < (w * h) / 470; i++) {
    const x = rng() * w,
      y = rng() * h,
      s = rng() ** 7,
      r = 0.23 + s * 0.65
    const color = ['#b4d4ff', '#ffecdb', '#dde9ff', '#cad6e9'][i % 4]
    if (s > 0.78) glow(g, x, y, 4 + 5 * s, color, 0.09 * s)
    g.fillStyle = color
    g.globalAlpha = 0.17 + rng() * 0.63
    g.beginPath()
    g.arc(x, y, r, 0, 7)
    g.fill()
    if (s > 0.985) {
      g.fillRect(x - 3, y - 0.15, 6, 0.3)
      g.fillRect(x - 0.15, y - 3, 0.3, 6)
    }
  }
  g.globalAlpha = 1
}
// The small foreground layer has its own seed and is never hit-tested.
export function stardust(g: CanvasRenderingContext2D, w: number, h: number) {
  const rng = random(5127)
  const palette = ['#b8dcff', '#ffdfba', '#f4f7ff', '#a3bfea']
  for (let i = 0; i < (w * h) / 2350; i++) {
    const x = rng() * w,
      y = rng() * h
    const strength = rng() ** 5
    const color = palette[i % palette.length]
    if (strength > 0.52) glow(g, x, y, 4 + strength * 7, color, 0.12 * strength)
    g.fillStyle = color
    g.globalAlpha = 0.24 + 0.62 * strength
    g.beginPath()
    g.arc(x, y, 0.32 + strength * 0.64, 0, Math.PI * 2)
    g.fill()
    if (strength > 0.86) {
      g.globalAlpha = 0.3
      g.fillRect(x - 4, y - 0.24, 8, 0.48)
      g.fillRect(x - 0.2, y - 4, 0.4, 8)
    }
  }
  g.globalAlpha = 1
}
// Cache positions, never enlarged pixels. Dust stays fine even inside
// the cloud, and follows exactly the same path when zooming back in.
type Reservoir = 'oort' | 'kuiper'
const particles = new Map<Reservoir, Float32Array>()
function reservoir(id: Reservoir) {
  const cached = particles.get(id)
  if (cached) return cached
  const rng = random(241 + id.charCodeAt(0))
  const belt = id === 'kuiper'
  const points = new Float32Array(2 * 16000)
  for (let i = 0; i < points.length; i += 2) {
    const angle = rng() * Math.PI * 2
    const radius = belt ? 0.6 + 0.4 * rng() : 0.05 + 0.95 * rng()
    const z = belt ? 0 : rng() * 2 - 1
    const r = radius * Math.sqrt(1 - z * z)
    points[i] = r * Math.cos(angle)
    points[i + 1] = r * Math.sin(angle) * (belt ? 0.73 : 1) + (rng() + rng() + rng() - 1.5) * 0.012
  }
  particles.set(id, points)
  return points
}

export function drawReservoir(
  g: CanvasRenderingContext2D,
  id: Reservoir,
  x: number,
  y: number,
  radius: number,
  width: number,
  height: number,
) {
  const points = reservoir(id)
  const size = Math.max(0.42, Math.min(1, Math.sqrt(radius / 560)))
  // Small paths bound tessellation work. Cull individual grains before
  // adding them, particularly when just a sliver of the belt is visible.
  for (let i = 0; i < points.length; i += 512) {
    const bright = i % 4096 === 0
    const grain = size * (bright ? 0.92 : 0.58)
    g.fillStyle = bright ? '#ffe9ce9c' : '#c4daff65'
    g.beginPath()
    let visible = false
    for (let j = i; j < Math.min(points.length, i + 512); j += 2) {
      const px = x + points[j] * radius
      const py = y + points[j + 1] * radius
      if (px < -1 || py < -1 || px > width + 1 || py > height + 1) continue
      g.moveTo(px + grain, py)
      g.arc(px, py, grain, 0, Math.PI * 2)
      visible = true
    }
    if (visible) g.fill()
  }
}

const sprites = new Map<string, HTMLCanvasElement>()
export function field(id: string) {
  if (sprites.has(id)) return sprites.get(id)!
  const canvas = document.createElement('canvas'),
    rng = random(241 + id.charCodeAt(0))
  canvas.width = canvas.height = 1200
  const g = canvas.getContext('2d')!
  g.translate(600, 600)
  g.globalCompositeOperation = 'lighter'
  const normal = () => rng() + rng() + rng() - 1.5
  if (id === 'web') {
    const nodes = Array.from({ length: 155 }, () => [rng() * 1190 - 595, rng() * 1190 - 595])
    for (const [x, y] of nodes) {
      glow(g, x, y, 48, '#6899fc', 0.13)
      for (const [u, v] of nodes) {
        const dist = Math.hypot(x - u, y - v)
        if (dist > 164 || x >= u) continue
        const warp = normal() * 58
        for (let i = 0; i < 540; i++) {
          const t = rng(),
            s = Math.sin(t * Math.PI),
            b = normal() * 12
          g.fillStyle = i % 8 ? '#8fb9f93b' : '#ffd3bd8d'
          g.fillRect(x + (u - x) * t + b, y + (v - y) * t + warp * s + normal() * 11, 1.3, 1.3)
        }
      }
    }
  } else {
    const spiral = ['milky', 'andromeda', 'whirlpool', 'triangulum', 'bode'].includes(id)
    const nebula = ['orion', 'crab'].includes(id)
    g.rotate(id === 'andromeda' ? -0.39 : 0.27)
    g.scale(1, id === 'andromeda' ? 0.32 : id === 'milky' ? 0.68 : 0.85)
    glow(g, 0, 0, 520, '#436897', 0.16)
    for (let i = 0; i < 49000; i++) {
      const t = rng() ** 1.36,
        theta = spiral
          ? Math.log(t + 0.07) * 2.51 +
            (i % (id === 'milky' ? 4 : 2)) * Math.PI * (id === 'milky' ? 0.5 : 1) +
            normal() * 0.52
          : rng() * 6.283
      const x = t * 520 * Math.cos(theta) + normal() * 55,
        y = t * 520 * Math.sin(theta) + normal() * 52
      const color = nebula
        ? i % 2
          ? '#d87194'
          : '#72a3f6'
        : t < 0.25
          ? '#ffca88'
          : i % 11
            ? '#8ba9ff'
            : '#ffa5cc'
      if (i % 15 === 0) glow(g, x, y, nebula ? 68 : 26, color, nebula ? 0.022 : 0.036)
      g.fillStyle = color + (nebula ? '48' : '99')
      g.fillRect(x, y, rng() * 2, 1.4)
      if (i % 127 === 0) glow(g, x, y, 6, '#e2ecff', 0.72)
    }
    if (!nebula) {
      glow(g, 0, 0, 190, '#ffb370', 0.66)
      glow(g, 0, 0, 72, '#fff0c2', 0.92)
    }
  }
  if (sprites.size >= 7) sprites.delete(sprites.keys().next().value!)
  sprites.set(id, canvas)
  return canvas
}
// Two fixed textures at most. Zoom and animation never allocate a new disk.
const disks = new Map<string, HTMLCanvasElement>()
function diskTexture(color: string) {
  if (disks.has(color)) return disks.get(color)!
  const canvas = document.createElement('canvas')
  const r = 512
  canvas.width = 2 * r
  canvas.height = r
  const g = canvas.getContext('2d')!
  const rng = random()
  g.translate(r, r / 2)
  g.globalCompositeOperation = 'lighter'
  function disk(front: boolean) {
    for (let i = 0; i < 520; i++) {
      const a = rng() * Math.PI + (front ? 0 : Math.PI)
      const f = (rng() ** 2 * 0.69 + 0.19) * r
      g.beginPath()
      g.ellipse(0, 0, f, f * 0.17, 0, a, a + rng() * 0.55)
      g.strokeStyle = (i % 4 ? color : '#fff3cd') + '86'
      g.lineWidth = r * (0.002 + rng() * 0.014)
      g.stroke()
    }
  }
  disk(false)
  const R = (r * shadowRatio) / lensExtent
  glow(g, 0, 0, R * 1.5, color, 0.8)
  g.globalCompositeOperation = 'source-over'
  g.fillStyle = '#000'
  g.beginPath()
  g.arc(0, 0, R, 0, 7)
  g.fill()
  g.shadowBlur = r * 0.065
  g.shadowColor = color
  g.strokeStyle = '#fff1cc'
  g.lineWidth = r * 0.012
  g.stroke()
  g.shadowBlur = 0
  g.globalCompositeOperation = 'lighter'
  disk(true)
  disks.set(color, canvas)
  return canvas
}
export function singularity(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  quasar: boolean,
  time: number,
) {
  g.save()
  g.translate(x, y)
  g.rotate(-0.23)
  const color = quasar ? '#9bcaff' : '#ff912f'
  glow(g, 0, 0, r * 1.7, color, 0.21)
  if (quasar)
    for (const s of [-1, 1]) {
      g.save()
      g.scale(0.09, 1)
      glow(g, 0, s * r, r * 1.55, '#73abff', 0.42)
      g.restore()
    }
  if (r < 32 && !disks.has(color)) {
    // A brief marker on approach, before WebGL takes over.
    g.scale(1, 0.24)
    glow(g, 0, 0, r, color)
  } else {
    g.drawImage(diskTexture(color), -r, -r / 2, 2 * r, r)
    g.scale(1, 0.17)
    for (let i = 0; i < 4; i++) {
      const radius = r * (0.34 + i * 0.072)
      const a = (time * 0.86) / (1 + i * 0.31) + i * 2.4
      glow(
        g,
        Math.cos(a) * radius,
        Math.sin(a) * radius,
        r * (0.18 - i * 0.018),
        '#fff1cc',
        0.36 - i * 0.045,
      )
    }
  }
  g.restore()
}

// Cache thumbnails by morphology and nebula palette. Position, angular size and distance
// come from the individual record. This is not the photograph in the drawer.
const thumbnails = new Map<string, HTMLCanvasElement>()
export function deepField(morph: Morphology, id = '') {
  const palette = nebulae[id]
  const key = palette ? id : morph
  if (thumbnails.has(key)) return thumbnails.get(key)!
  const c = document.createElement('canvas')
  c.width = c.height = 640
  const g = c.getContext('2d')!,
    rng = random(319 + (palette?.seed ?? morph.charCodeAt(0)))
  const noise = () => rng() + rng() + rng() - 1.5
  g.translate(320, 320)
  g.globalCompositeOperation = 'lighter'
  if (morph === 'planetary') {
    g.scale(1, 0.76)
    glow(g, 0, 0, 240, '#278daa', 0.56)
    for (let i = 0; i < 1500; i++) {
      const a = rng() * Math.PI * 2,
        r = 173 + noise() * 68
      glow(
        g,
        Math.cos(a) * r,
        Math.sin(a) * r,
        17 + rng() * 14,
        r > 190 ? (palette?.bright ?? '#f15857') : (palette?.diffuse ?? '#36d7b5'),
        0.13,
      )
    }
    glow(g, 0, 0, 7, '#ebffff')
  } else {
    const cluster = ['open', 'globular', 'cloud'].includes(morph)
    const spiral = morph === 'spiral',
      nebula = morph === 'nebula'
    const central = morph === 'globular' || morph === 'elliptical'
    g.scale(
      1,
      ({ lenticular: 0.27, starburst: 0.36, spiral: 0.67, elliptical: 0.78 } as Record<string, number>)[
        morph
      ] || 1,
    )
    if ((!cluster && !nebula) || central) glow(g, 0, 0, central ? 210 : 110, '#ffbd7e', 0.7)
    for (let i = 0; i < (cluster && !central ? 1300 : 18000); i++) {
      const u = rng() ** (central ? 2.1 : 1.14)
      const theta = spiral
        ? (i % 2) * Math.PI + 2.43 * Math.log(0.065 + u) + noise() * 0.6
        : rng() * Math.PI * 2
      const x = Math.cos(theta) * u * 285 + noise() * 16,
        y = Math.sin(theta) * u * 285 + noise() * 16
      const color = nebula
        ? x + y > 20
          ? (palette?.bright ?? '#ff8092')
          : (palette?.diffuse ?? '#6a94ef')
        : central || (!cluster && u < 0.3)
          ? '#ffddac'
          : '#a3ccff'
      if (nebula && i % 12 === 0) glow(g, x, y, 28, color, 0.022)
      if (cluster && i % 9 === 0) glow(g, x, y, 6, color, 0.5)
      g.fillStyle = color + (cluster ? 'bf' : '72')
      const size = cluster ? 0.65 + 1.6 * rng() : 0.3 + 1.25 * rng()
      g.fillRect(x, y, size, size)
    }
  }
  if (thumbnails.size >= 12) thumbnails.delete(thumbnails.keys().next().value!)
  thumbnails.set(key, c)
  return c
}

// Decorative light only. No changes to catalogue positions or picking.
export function fieldLight(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  seed: number,
  time: number,
  cloud?: string,
) {
  const rng = random(3247 + seed * 193)
  g.save()
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < (cloud ? 8 : 28); i++) {
    const angle = rng() * Math.PI * 2
    const rho = r * (cloud ? 0.48 : 0.81) * Math.sqrt(rng())
    const u = x + rho * Math.cos(angle),
      v = y + rho * Math.sin(angle)
    const phase = rng() * 6.28 + time * (0.32 + rng() * 0.66)
    const flux = 0.76 + 0.24 * Math.sin(phase)
    if (cloud) glow(g, u, v, r * 0.33, cloud, 0.16 * flux)
    else {
      const color = i % 5 ? '#c0ddff' : '#ffebc5'
      const size = Math.min(2, r * 0.004) * (0.44 + 0.56 * rng())
      glow(g, u, v, size * 5, color, 0.39 * flux)
      glow(g, u, v, size * 1.35, color, flux)
    }
  }
  g.restore()
}
