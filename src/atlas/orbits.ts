import type { Vec3 } from '../atlas/types.js'
export const AU = 149597870.7,
  LY = 9460730472580.8,
  solarDiameter = 2 * 695700, // IAU 2015 B3 nominal radius in km
  rad = Math.PI / 180
// These all-sky views use the origin for framing only.
export const canMeasure = (id: string) => id !== 'web' && id !== 'cmb'
export const add = (a: Vec3, b: Vec3) => a.map((v, i) => v + b[i]) as Vec3
export const sub = (a: Vec3, b: Vec3) => a.map((v, i) => v - b[i]) as Vec3
export const mult = (a: Vec3, s: number) => a.map((v) => v * s) as Vec3
export const distance = (a: Vec3, b: Vec3) => Math.hypot(...sub(a, b))
const { sin, cos, sqrt } = Math
// JPL secular elements and rates, J2000 ecliptic, valid 1800–2050.
const elements: Record<string, number[]> = {
  mercury: [
    0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906,
    -0.00594749, 149472.67411175, 0.16047689, -0.12534081,
  ],
  venus: [
    0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107,
    -0.0007889, 58517.81538729, 0.00268329, -0.27769418,
  ],
  earth: [
    1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392,
    -0.01294668, 35999.37244981, 0.32327364, 0,
  ],
  mars: [
    1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882,
    -0.00813131, 19140.30268499, 0.44441088, -0.29257343,
  ],
  jupiter: [
    5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253,
    -0.00183714, 3034.74612775, 0.21252668, 0.20469106,
  ],
  saturn: [
    9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991,
    0.00193609, 1222.49362201, -0.41897216, -0.28867794,
  ],
  uranus: [
    19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503, -0.00196176, -0.00004397,
    -0.00242939, 428.48202785, 0.40805281, 0.04240589,
  ],
  neptune: [
    30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105,
    0.00035372, 218.45945325, -0.32241464, -0.00508664,
  ],
}
export function orbit(id: string, days: number) {
  const row = elements[id],
    t = days / 36525
  const [a, e, i, L, p, n] = row.slice(0, 6).map((x, j) => (x + row[j + 6] * t) * (j > 1 ? rad : 1))
  const w = p - n,
    M = (L - p) % (2 * Math.PI)
  return kepler(a, e, i, n, w, M)
}
export function kepler(a: number, e: number, i: number, n: number, w: number, M: number) {
  return ellipse(a * AU, e, i, n, w, M)
}

// Hold the fitted ellipse fixed for playback. Equal increments of time
// advance mean anomaly, not true anomaly or distance along the orbit.
function ellipse(radius: number, e: number, i: number, n: number, w: number, M: number, direction = 1) {
  function orbitAt(turns: number) {
    const mean = (M + direction * turns * 2 * Math.PI) % (2 * Math.PI)
    let E = mean
    for (let j = 0; j < 7 && e !== 0; j++) E -= (E - e * sin(E) - mean) / (1 - e * cos(E))
    return point(E)
  }
  function point(u: number): Vec3 {
    const x = radius * (cos(u) - e),
      y = radius * sqrt(1 - e * e) * sin(u)
    const X = x * cos(w) - y * sin(w),
      Y = x * sin(w) + y * cos(w)
    return [X * cos(n) - Y * cos(i) * sin(n), X * sin(n) + Y * cos(i) * cos(n), Y * sin(i)]
  }
  return { pos: orbitAt(0), orbitAt, path: sample(point), a: radius }
}
export const sample = (fn: (angle: number) => Vec3) =>
  Array.from({ length: 161 }, (_, j) => fn((2 * Math.PI * j) / 160))
export function equatorial(ra: number, dec: number, ly: number) {
  const a = ra * rad,
    d = dec * rad,
    k = 23.43928 * rad
  const x = cos(a) * cos(d),
    y = sin(a) * cos(d),
    z = sin(d)
  return mult([x, y * cos(k) + z * sin(k), z * cos(k) - y * sin(k)], ly * LY)
}
// Low-order lunar orbit. The Galilean moons use mean longitudes and circular radii.
export function satellite(
  id: string,
  days: number,
  r: number,
  phase: number,
  period: number,
  node = 100.5,
  inclination = 2.2,
) {
  const t = days + 1.5,
    n = (id === 'moon' ? 125.1228 - 0.0529538083 * t : node) * rad
  const i = (id === 'moon' ? 5.1454 : inclination) * rad
  const direction = Math.sign(period)
  if (id === 'moon') {
    const w = (318.0634 + 0.1643573223 * t) * rad
    const M = (115.3654 + 13.0649929509 * t) * rad
    return ellipse(r, 0.0549, i, n, w, M)
  }
  return ellipse(r, 0, i, n, 0, (phase + (360 * days) / period) * rad - n, direction)
}
