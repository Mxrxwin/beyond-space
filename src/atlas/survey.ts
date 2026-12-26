import type { Body, TextPair, Vec3, StarRow } from '../atlas/types.js'
import { equatorial, LY } from './orbits.js'
import { project, clamp } from './camera.js'

// Keep numerical records separate from materialised cards. A click or a deep link
// creates a card, never one element per star in the document.
const popular: Record<number, TextPair> = {
  30438: ['Canopus', 'Канопус'],
  24608: ['Capella', 'Капелла'],
  7588: ['Achernar', 'Ахернар'],
  68702: ['Hadar', 'Хадар'],
  80763: ['Antares A', 'Антарес A'],
  65474: ['Spica', 'Спика'],
  37826: ['Pollux', 'Поллукс'],
  113368: ['Fomalhaut', 'Фомальгаут'],
  49669: ['Regulus', 'Регул'],
  25336: ['Bellatrix', 'Беллатрикс'],
  26311: ['Alnilam', 'Альнилам'],
  26727: ['Alnitak A', 'Альнитак A'],
  62956: ['Alioth', 'Алиот'],
  54061: ['Dubhe', 'Дубхе'],
  67301: ['Alkaid', 'Алькаид'],
  65378: ['Mizar A', 'Мицар A'],
  53910: ['Merak', 'Мерак'],
  36850: ['Castor A', 'Кастор A'],
}
const palette: Record<string, string> = {
  O: '#93b2ff',
  B: '#acc9ff',
  A: '#e0edff',
  F: '#fff8e9',
  G: '#ffdfa9',
  K: '#ffbf89',
  M: '#ff9666',
}
interface Marker {
  id: string
  hip: number
  ly: number
  ra: number
  dec: number
  pos: Vec3
  px: number
  py: number
  mag: number
  extra: string
  color: string
  source: number
}
export type Survey = ReturnType<typeof createSurvey>
export function createSurvey(
  { starRows, constellations }: { starRows: StarRow[]; constellations: string[] },
  coreStars: Body[] = [],
) {
  const byId = new Map<string, Marker>(),
    stars: Marker[] = []
  const zero: Vec3 = [0, 0, 0]
  for (const [hip, ly, a, d, v, spectral, source] of starRows) {
    const ra = a / 1e5,
      dec = d / 1e5,
      id = 'hip-' + hip
    const pos = equatorial(ra, dec, ly)
    const [px, py] = project(pos, zero, 1 / LY, 0, 0)
    const star = {
      hip,
      id,
      ly,
      ra,
      dec,
      pos,
      px,
      py,
      mag: v / 100,
      extra: spectral,
      color: palette[spectral[0]],
      source,
    }
    byId.set(id, star)
    stars.push(star)
  }
  function card(id: string): (Marker & Body & { constellation: string }) | undefined {
    const s = byId.get(id)
    if (!s) return
    const code = 'HIP ' + s.hip
    return {
      ...s,
      names: popular[s.hip] || [code, code],
      type: 'star',
      d: 0,
      constellation: constellations[s.source],
    }
  }
  // Brightest first. Suppress markers in crowded screen cells, never move their centres.
  // The visible screen set remains bounded even when the full catalogue is in range.
  // One byte per screen cell, reused throughout a zoom or flight.
  let used = new Uint8Array(0)
  function visible(
    span: number,
    origin: Vec3,
    width: number,
    height: number,
    cx: number,
    cy: number,
    callback: (s: Marker, x: number, y: number, intensity: number) => void,
  ) {
    const extent = span / LY
    if (extent < 7 || extent > 65000) return
    const [ox, oy] = project(origin, zero, 1 / LY, 0, 0)
    const k = height / extent,
      cell = 14,
      cols = Math.ceil(width / cell) + 1
    const limit = Math.min(1500, Math.ceil((width * height) / 800))
    if (width <= 0 || height <= 0) return
    const cells = cols * Math.ceil(height / cell)
    if (cells > used.length) used = new Uint8Array(cells)
    else used.fill(0, 0, cells)
    let count = 0
    const depth = Math.hypot(...origin) / LY
    const fade = clamp((65000 - extent) / 40000)
    for (const s of stars) {
      if (Math.abs(s.ly - depth) > extent * 1.5) continue
      const dx = (s.px - ox) * k,
        dy = (s.py - oy) * k
      const x = cx + dx,
        y = cy + dy
      if (x < 6 || y < 6 || x > width - 6 || y > height - 6) continue
      const key = Math.floor(y / cell) * cols + Math.floor(x / cell)
      if (used[key]) continue
      const intensity =
        fade *
        clamp((1.5 - Math.abs(s.ly - depth) / extent) * 3) *
        clamp(Math.sqrt(dx * dx + dy * dy) / 30)
      if (intensity < 0.12) continue
      used[key] = 1
      callback(s, x, y, intensity)
      if (++count >= limit) break
    }
  }
  // Neighbours in physical space (three coordinates), not neighbours on the sky.
  const allStars = [...coreStars, ...stars]
  function nearest(point: Vec3, count = 4) {
    const closest: { id: string; sq: number }[] = []
    for (const s of allStars) {
      const dx = point[0] - s.pos[0],
        dy = point[1] - s.pos[1],
        dz = point[2] - s.pos[2]
      const sq = dx * dx + dy * dy + dz * dz
      if (sq === 0 || (closest.length >= count && sq >= closest[count - 1].sq)) continue
      let i = closest.length
      while (i > 0 && closest[i - 1].sq > sq) i--
      closest.splice(i, 0, { id: s.id, sq })
      if (closest.length > count) closest.pop()
    }
    return closest.map((x) => x.id)
  }
  // Only the small named subset needs a text index. A numeric lookup
  // makes cards for the displayed rows, never the whole survey.
  const namedStars = Object.keys(popular).flatMap((hip) => card('hip-' + hip) ?? [])
  function findHip(prefix: string, limit: number, exclude?: string): Body[] {
    const exact = byId.get('hip-' + prefix)
    const results: Body[] = []
    if (exact && exact.id !== exclude) results.push(card(exact.id)!)
    for (const s of stars) {
      if (results.length >= limit) break
      if (s !== exact && s.id !== exclude && s.id.startsWith(prefix, 4)) results.push(card(s.id)!)
    }
    return results
  }
  return { card, visible, nearest, namedStars, findHip, count: stars.length }
}
