import type { Body, Catalog } from './types.js'
import { add, sub, mult } from './orbits.js'

// Model days per real second. The middle setting is the default.
// A step button advances by one second of playback at the selected rate.
const hour = 1 / 24
const rates: Record<string, number[]> = {
  inner: [1, 3, 7, 14, 30],
  solar: [7, 30, 90, 180, 365],
  dwarfs: [30, 90, 365, 2 * 365, 5 * 365],
  kuiper: [365, 2 * 365, 5 * 365, 10 * 365, 20 * 365],
  'mars-moons': [hour / 12, hour / 4, hour / 2, hour, 3 * hour],
  'earth-moon': [hour, 6 * hour, 1, 2, 5],
  'pluto-charon': [hour, 3 * hour, 6 * hour, 12 * hour, 1],
}
const shortRates = [hour / 4, hour, 3 * hour, 6 * hour, 12 * hour]
export function orbitalRates(o: Body | undefined) {
  if (o?.type !== 'group') return
  return rates[o.id] ?? (o.parent ? shortRates : undefined)
}

export function createOrbitClock(db: Catalog) {
  const bodies = Object.values(db)
  const primary = bodies.filter((o) => o.orbitAt && o.type !== 'moon')
  const moons = bodies.filter((o) => o.type === 'moon')
  const groups = bodies.filter((o) => o.type === 'group' && o.parent)
  let elapsed = 0
  const local = (o: Body) => o.orbitAt!((elapsed % o.period!) / o.period!)
  function move(days: number) {
    if (!Number.isFinite(days) || days === elapsed) return
    elapsed = days
    // Derive each frame from the original orbital elements, including when
    // rewinding. Never rotate the previous frame or rebuild sampled paths.
    for (const body of primary) body.pos = add(db[body.parent!].pos, local(body))
    // Earth's heliocentric ellipse describes the Earth–Moon barycentre.
    db.earth.pos = sub(db.earth.pos, mult(local(db.moon), 0.0121506))
    for (const moon of moons) moon.pos = add(db[moon.parent!].pos, local(moon))
    for (const group of groups) group.pos = db[group.parent!].pos
  }
  return {
    move,
    get days() {
      return elapsed
    },
  }
}
