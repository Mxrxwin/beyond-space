import type { Body, Catalog, Point } from '../atlas/types.js'
import { fadeIn } from '../atlas/camera.js'
import { AU } from '../atlas/orbits.js'

// Express clearance in CSS pixels. Use orbit radii for planets so advancing
// the clock cannot fold a system during a conjunction.
export function groupDetail(scale: number, galaxyGap: number) {
  return {
    inner: fadeIn(18, 62, 1.52 * AU * scale),
    outer: fadeIn(17, 60, 30.1 * AU * scale),
    local: fadeIn(26, 86, galaxyGap),
  }
}

// Leave the planet itself clickable. A separate count in the label opens
// the system when several moons would share the same pointer target.
export function solarDetail(
  db: Catalog,
  show: Set<string>,
  target: Body | undefined,
  span: number,
  scale: number,
  project: (pos: Body['pos']) => Point,
  visibility = new Map<string, number>(),
) {
  if (target?.id === 'dwarfs' || target?.id === 'kuiper') {
    for (const id of target.children!) show.add(id)
    if (target.id === 'dwarfs') {
      show.delete('inner')
      show.delete('solar')
      show.add('sun')
    }
  } else if (span >= AU && span <= 6000 * AU) {
    const points = Array.from(show, (id) => project(db[id].pos))
    for (const id of db.dwarfs.children!) {
      const pt = project(db[id].pos)
      const gap = Math.min(...points.map(([x, y]) => Math.hypot(x - pt[0], y - pt[1])))
      const alpha = fadeIn(20, 34, gap) * fadeIn(12, 38, db[id].a! * scale)
      if (!alpha) continue
      visibility.set(id, alpha)
      show.add(id)
      points.push(pt)
    }
  }
  if (target && target.type !== 'group' && target.type !== 'shell') show.add(target.id)
  if (target?.parent) show.add(target.parent)
  return orbitingBodies(db, show, target, scale, project)
}

// Called after the stellar and Solar System visibility passes. The same
// projected clearance rule applies to planets around a star and to moons.
function orbitingBodies(
  db: Catalog,
  show: Set<string>,
  target: Body | undefined,
  scale: number,
  project: (pos: Body['pos']) => Point,
) {
  const counts = new Map<string, number>()
  for (const id of [...show]) {
    const primary = db[id]
    const key = primary.satelliteGroup ?? primary.planetarySystem
    if (!key && !((primary.type === 'planet' || primary.type === 'dwarf') && primary.children)) continue
    const members = (key ? db[key] : primary).children!
    const expanded = key && target?.id === key && scale * db[key].d >= 100
    const [cx, cy] = project(primary.pos)
    const occupied: Point[] = []
    for (const member of members) {
      const [x, y] = project(db[member].pos)
      if (
        !expanded &&
        target?.id !== member &&
        (Math.hypot(cx - x, cy - y) < Math.max(16, (primary.d * scale) / 2 + 7) ||
          occupied.some(([a, b]) => Math.hypot(a - x, b - y) < 15))
      ) {
        if (key) counts.set(id, (counts.get(id) ?? 0) + 1)
        continue
      }
      occupied.push([x, y])
      show.add(member)
    }
  }
  return counts
}
