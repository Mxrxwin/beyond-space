import type { Body, Catalog, Point } from '../atlas/types.js'
import { AU } from '../atlas/orbits.js'

// Leave the planet itself clickable. A separate count in the label opens
// the system when several moons would share the same pointer target.
export function solarDetail(
  db: Catalog,
  show: Set<string>,
  target: Body | undefined,
  span: number,
  scale: number,
  project: (pos: Body['pos']) => Point,
) {
  const counts = new Map<string, number>()
  if (target?.id === 'dwarfs' || target?.id === 'kuiper') {
    for (const id of target.children!) show.add(id)
    if (target.id === 'dwarfs') {
      show.delete('inner')
      show.delete('solar')
      show.add('sun')
    }
  } else if (span >= AU && span <= 240 * AU) {
    const points = Array.from(show, (id) => project(db[id].pos))
    for (const id of db.dwarfs.children!) {
      const pt = project(db[id].pos)
      if (points.some(([x, y]) => Math.hypot(x - pt[0], y - pt[1]) < 20)) continue
      show.add(id)
      points.push(pt)
    }
  }
  if (target && target.type !== 'group' && target.type !== 'shell') show.add(target.id)
  if (target?.parent) show.add(target.parent)
  for (const id of [...show]) {
    const primary = db[id]
    if (!primary.children || (primary.type !== 'planet' && primary.type !== 'dwarf')) continue
    const key = primary.satelliteGroup
    const moons = (key ? db[key] : primary).children!
    const expanded = key && target?.id === key && scale * db[key].d >= 100
    const [cx, cy] = project(primary.pos)
    const occupied: Point[] = []
    for (const moon of moons) {
      const [x, y] = project(db[moon].pos)
      if (
        !expanded &&
        target?.id !== moon &&
        (Math.hypot(cx - x, cy - y) < Math.max(16, (primary.d * scale) / 2 + 7) ||
          occupied.some(([a, b]) => Math.hypot(a - x, b - y) < 15))
      ) {
        if (key) counts.set(id, (counts.get(id) ?? 0) + 1)
        continue
      }
      occupied.push([x, y])
      show.add(moon)
    }
  }
  return counts
}
