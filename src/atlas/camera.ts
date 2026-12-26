import type { Body, Catalog, Vec3, Scene, Point } from '../atlas/types.js'
import { lensExtent } from '../render/optics.js'
import { AU, LY, distance, add, mult } from './orbits.js'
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
// Invert the same exponential interpolation used by camera().
export function progressAtSpan(span: number) {
  const i = stops.findIndex(([, size]) => size >= span)
  if (i < 0) return 1
  if (i === 0) return 0
  const [t, a] = stops[i - 1],
    [end, b] = stops[i]
  return t + ((end - t) * Math.log(span / a)) / Math.log(b / a)
}
export function camera(p: number, hyp = true) {
  const n = stops.findLastIndex(([t]) => p >= t)
  const [t, a, initial] = stops[n],
    [end, b] = stops[n + 1] || [2, a]
  let id = initial
  const span = a * (b / a) ** ((p - t) / (end - t))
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
  return (o.d || 1392700) * (o.type === 'group' ? 1.65 : 1.85)
}
export function project(point: Vec3, origin: Vec3, scale: number, x: number, y: number): Point {
  const a = (point[0] - origin[0]) * scale,
    b = (point[1] - origin[1]) * scale,
    c = (point[2] - origin[2]) * scale
  return [x + a * 0.95106 - b * 0.30902, y - (b * 0.95106 + a * 0.30902) * 0.73 - c * 0.68345]
}
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n))

function flightPeak(from: Scene, to: Scene, separation: number) {
  // Leave more room for sideways motion when many decades of zoom
  // compress the crossing into a few frames.
  const widest = Math.max(from.span, to.span, 2 * separation)
  const decades = Math.log10(widest / from.span) + Math.log10(widest / to.span)
  const crossing = separation * (2 + 0.18 * Math.max(0, decades - 4))
  return Math.max(widest, Math.min(stops[stops.length - 1][1], crossing))
}

// Measure zoom in log space. A short hop between moons should take less
// time than crossing the Galaxy, even when the two targets are equally large.
export function flightDuration(from: Scene, to: Scene) {
  const peak = flightPeak(from, to, distance(from.origin, to.origin))
  const zoom = Math.log(peak / from.span) + Math.log(peak / to.span)
  return Math.min(2.2, 0.5 + 0.19 * Math.sqrt(zoom))
}

export function flightScene(from: Scene, to: Scene, progress: number): Scene {
  if (progress <= 0) return from
  if (progress >= 1) return to
  const t = progress * progress * (3 - 2 * progress)
  const separation = distance(from.origin, to.origin)
  if (!separation) return { origin: to.origin, span: from.span * (to.span / from.span) ** t }

  // A smooth crest replaces the two zoom ramps. Pan fastest at the widest
  // view, easing out before close-up coordinates need full precision.
  const peak = flightPeak(from, to, separation)
  const a = Math.acosh(peak / from.span)
  const b = Math.acosh(peak / to.span)
  const z = (a + b) * t - a
  const span = peak / Math.cosh(z)
  // Normalised tanh, evaluated from the nearer endpoint to avoid cancellation.
  const forward = z <= 0
  const start = forward ? from : to
  const end = forward ? to : from
  const u = forward ? t : 1 - t
  const fraction = a + b === 0 ? u : (Math.sinh((a + b) * u) / Math.sinh(a + b)) * (span / end.span)
  const origin = start.origin.map((v, i) => v + (end.origin[i] - v) * fraction) as Vec3
  return { span, origin }
}

export function layer(d: number, important: boolean) {
  return d >= 10 ? 'sphere' : d >= 1 || important ? 'point' : 'hidden'
}
