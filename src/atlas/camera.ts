import type { Body, Catalog, Vec3, Scene, Point } from '../atlas/types.js'
import { lensExtent } from '../render/optics.js'
import { AU, LY, solarDiameter, distance, add, mult } from './orbits.js'
export const stops: [number, number, string][] = [
  [0, 20700, 'earth'],
  [0.1, 1.28e6, 'earth'],
  [0.21, 5.6 * AU, 'inner'],
  [0.32, 102 * AU, 'solar'],
  [0.43, 300000 * AU, 'oort'],
  [0.53, 36 * LY, 'near'],
  [0.62, 4100 * LY, 'near'],
  [0.705, 202000 * LY, 'milky'],
  [0.79, 9e6 * LY, 'local'],
  [0.9, 1.9e9 * LY, 'web'],
  [1, 123e9 * LY, 'cmb'],
]
// Hermite interpolation of log(span) matches the zoom velocity on both
// sides of a stop. Harmonic slopes keep the curve monotone even where the
// Oort cloud follows the much slower planetary section.
const slopes = stops.slice(1).map(([t, b], i) => Math.log(b / stops[i][1]) / (t - stops[i][0]))
const tangent = stops.map((_, i) => {
  if (i === 0) return slopes[0]
  if (i === slopes.length) return slopes[i - 1]
  return 2 / (1 / slopes[i - 1] + 1 / slopes[i])
})
function logGrowth(i: number, u: number) {
  const dt = stops[i + 1][0] - stops[i][0]
  return dt * u * (slopes[i] * u * (3 - 2 * u) + (1 - u) * ((1 - u) * tangent[i] - u * tangent[i + 1]))
}

// The same monotone inverse drives two-finger zoom across scale changes.
export function progressAtSpan(span: number) {
  const i = stops.findIndex(([, size]) => size >= span)
  if (i < 0) return 1
  if (i === 0 || span === stops[i][1]) return stops[i][0]
  const [t, a] = stops[i - 1]
  const goal = Math.log(span / a)
  let lo = 0,
    hi = 1
  for (let k = 0; k < 38; k++) {
    const u = (lo + hi) / 2
    if (logGrowth(i - 1, u) < goal) lo = u
    else hi = u
  }
  return t + ((stops[i][0] - t) * (lo + hi)) / 2
}
export function camera(p: number, hyp = true) {
  const n = stops.findLastIndex(([t]) => p >= t)
  const [t, a, initial] = stops[n]
  let id = initial
  const span =
    p === t || n === stops.length - 1 ? a : a * Math.exp(logGrowth(n, (p - t) / (stops[n + 1][0] - t)))
  if (p > 0.15 && p < 0.26) id = 'inner'
  if (p >= 0.26 && p < 0.363) id = 'solar'
  if (p >= 0.363 && p < 0.47) id = hyp && p > 0.385 ? 'oort' : 'kuiper'
  if (p >= 0.47 && p < 0.65) id = 'near'
  if (p >= 0.65 && p < 0.752) id = 'milky'
  if (p >= 0.752 && p < 0.831) id = 'local'
  if (p >= 0.831 && p < 0.986) id = 'web'
  if (p >= 0.986) id = 'cmb'
  return { span, id, n }
}
// Use the 3D separation rather than changing zoom as the viewing angle changes.
// The midpoint stays on screen even when both bodies move.
export function pairScene(
  a: Body,
  b: Body,
  width: number,
  height: number,
  visibleHeight = height,
): Scene {
  const clearance = distance(a.pos, b.pos) + Math.max(a.d, b.d)
  return {
    origin: mult(add(a.pos, b.pos), 0.5),
    span:
      Math.max(1, clearance) *
      Math.max(2.45, (1.55 * height) / Math.max(width, 1), (1.4 * height) / Math.max(visibleHeight, 1)),
  }
}

export function focusSpan(o: Body, db: Catalog) {
  if (o.id === 'cmb') return stops[stops.length - 1][1]
  // Keep the framing constant as Eris moves towards or away from the Sun.
  if (o.id === 'dwarfs') return o.d * 1.55
  if (o.id === 'alpha')
    return 3.1 * Math.max(...(o.children ?? []).map((id) => distance(o.pos, db[id].pos)))
  if (o.type === 'group' && o.parent && db[o.parent].satelliteGroup === o.id)
    return 3.1 * Math.max(...o.children!.map((id) => db[id].a!))
  if (['pleiades', 'virgo', 'andromeda', 'bode'].includes(o.id))
    return Math.max(o.d * 1.85, ...(o.children ?? []).map((id) => 3.1 * distance(o.pos, db[id].pos)))
  if (o.type === 'exoplanet' && !o.d) return db.earth.d * 1.85
  if (o.id === 'jupiter') return o.d * 1.88
  if (o.id === 'earth') return o.d * 1.8
  if (o.id === 'sun') return o.d * 2.1
  if (o.id === 'saturn') return o.d * 4.1
  if (o.type === 'quasar') return 4e12
  if (o.type === 'black') return o.d * lensExtent
  return (o.d || solarDiameter) * (o.type === 'group' ? 1.65 : 1.85)
}
export function project(point: Vec3, origin: Vec3, scale: number, x: number, y: number): Point {
  const a = (point[0] - origin[0]) * scale,
    b = (point[1] - origin[1]) * scale,
    c = (point[2] - origin[2]) * scale
  return [x + a * 0.95106 - b * 0.30902, y - (b * 0.95106 + a * 0.30902) * 0.73 - c * 0.68345]
}
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n))

export function fadeIn(start: number, end: number, value: number) {
  const t = clamp((value - start) / (end - start))
  return t * t * (3 - 2 * t)
}

// A search can jump between close-ups separated by billions of screen
// widths. Only dissolve if the projected gap cannot fit either view.
export function distantJump(from: Scene, to: Scene, aspect: number) {
  const [x, y] = project(to.origin, from.origin, 1 / Math.max(from.span, to.span), 0, 0)
  return Math.abs(x) > Math.max(1, aspect) || Math.abs(y) > 1
}

export function flightDuration(from: Scene, to: Scene) {
  const wide = Math.max(from.span, to.span)
  const zoom = Math.log(wide / Math.min(from.span, to.span))
  const pan = clamp(distance(from.origin, to.origin) / wide)
  return Math.min(2.2, 0.46 + 0.21 * Math.sqrt(zoom) + 0.16 * pan)
}

// Integrate a smooth acceleration ramp, then cruise at a steady speed.
// At departure and arrival both velocity and acceleration are zero.
export function flightEase(p: number) {
  if (p <= 0 || p >= 1) return clamp(p)
  const ramp = 0.22
  const x = Math.min(p, 1 - p)
  const u = x / ramp
  const eased = (x < ramp ? ramp * u * u * u * (1 - u / 2) : x - ramp / 2) / (1 - ramp)
  return p < 0.5 ? eased : 1 - eased
}

// Interpolate the target's offset in screen space. A linear world-space
// pan would push the target out of frame as magnification increases.
// Always evaluate from the wider end so Back traces the same line.
export function flightScene(from: Scene, to: Scene, progress: number): Scene {
  if (progress <= 0) return from
  if (progress >= 1) return to
  const inward = from.span >= to.span
  const wide = inward ? from : to
  const narrow = inward ? to : from
  // Use the same rounded complement on the outward and return legs.
  const left = inward ? 1 - progress : progress
  const t = flightEase(1 - left)
  const logScale = t * Math.log(narrow.span / wide.span)
  const scale = Math.exp(logScale)
  const span = clamp(wide.span * scale, narrow.span, wide.span)
  // The remaining displacement in world units shrinks with the span.
  // Work relative to the nearer endpoint to preserve close-up precision.
  const remaining = (1 - t) * scale
  const travelled = t - (1 - t) * Math.expm1(logScale)
  const origin = wide.origin.map((v, i) =>
    remaining < 0.5
      ? narrow.origin[i] + (v - narrow.origin[i]) * remaining
      : v + (narrow.origin[i] - v) * travelled,
  ) as Vec3
  return { span, origin }
}

export function layer(d: number, important: boolean) {
  return d >= 10 ? 'sphere' : d >= 1 || important ? 'point' : 'hidden'
}
