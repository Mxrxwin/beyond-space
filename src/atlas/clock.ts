import type { Body, Catalog } from './types.js'
import { add, sub, mult } from './orbits.js'

// Model days per real second, in wheel order.
export const orbitalRates = [3 / 24, 6 / 24, 1, 7, 30]
export const defaultRateIndex = orbitalRates.indexOf(6 / 24)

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
