import { lensExtent } from './optics.js'
import { AU, LY, distance } from './orbits.js'
export const stops = [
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
export function camera(p, hyp = true) {
  const n = stops.findLastIndex(([t]) => p >= t)
  let [t, a, id] = stops[n],
    [end, b] = stops[n + 1] || [2, a]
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
export function focusSpan(o, db) {
  if (o.id === 'alpha' || o.id === 'galilean')
    return 3.1 * Math.max(...o.children.map((id) => distance(o.pos, db[id].pos)))
  if (['pleiades', 'virgo', 'andromeda', 'bode'].includes(o.id))
    return Math.max(o.d * 1.85, ...o.children.map((id) => 3.1 * distance(o.pos, db[id].pos)))
  if (o.id === 'jupiter') return o.d * 1.88
  if (o.id === 'earth') return o.d * 1.8
  if (o.id === 'sun') return o.d * 2.1
  if (o.id === 'saturn') return o.d * 4.1
  if (o.type === 'quasar') return 4e12
  if (o.type === 'black') return o.d * lensExtent
  return (o.d || 1392700) * (o.type === 'group' ? 1.65 : 1.85)
}
export function project(point, origin, scale, x, y) {
  const a = (point[0] - origin[0]) * scale,
    b = (point[1] - origin[1]) * scale,
    c = (point[2] - origin[2]) * scale
  return [x + a * 0.95106 - b * 0.30902, y - (b * 0.95106 + a * 0.30902) * 0.73 - c * 0.68345]
}
export const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n))
export function layer(d, important) {
  return d >= 10 ? 'sphere' : d >= 1 || important ? 'point' : 'hidden'
}
