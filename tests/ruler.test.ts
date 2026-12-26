import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { project } from '../src/atlas/camera.js'
import { AU, LY } from '../src/atlas/orbits.js'
import { visibleLine } from '../src/render/ruler.js'
import { diameters } from '../src/ui/Ruler.js'
import { estimatedAge, travel } from '../src/ui/Details.js'

test('one-way light time uses the 3D distance and localized units', () => {
  assert.equal(travel(299792.458, 0), '1 s')
  assert.equal(travel(AU, 0), '8.317 min')
  assert.equal(travel(LY, 0), '1 yr')
  assert.equal(travel(LY, 1), '1 год')
  assert.equal(travel(8.6 * LY, 1), '8,6 года')
  assert.equal(travel(11 * LY, 1), '11 лет')
  assert.equal(travel(299792.458 * 45, 1), '45 с')
  assert.equal(travel(299792.458 * 90, 1), '1,5 мин')
})

test('dashed measurements clip at screen edges before drawing even across extreme zoom levels', () => {
  assert.equal(visibleLine([0, -1], [50, -1], 100, 100), null)
  assert.equal(visibleLine([110, 10], [110, 300], 100, 100), null)
  assert.deepEqual(visibleLine([3, 4], [3, 4], 100, 100), [
    [3, 4],
    [3, 4],
  ])
  assert.deepEqual(visibleLine([-50, 0], [150, 100], 100, 100), [
    [0, 25],
    [100, 75],
  ])
  assert.deepEqual(visibleLine([50, 50], [1e25, 50], 100, 100), [
    [50, 50],
    [100, 50],
  ])
  assert.deepEqual(visibleLine([1e25, 50], [50, 50], 100, 100), [
    [100, 50],
    [50, 50],
  ])
  assert.deepEqual(visibleLine([-1e9, 250], [1e9, 250], 1440, 900)?.[0], [0, 250])
})

test('Sirius is more distant in 3D but projects closer than Alpha Centauri', () => {
  const { sirius, alpha, solar } = catalog()
  const onMap = (p: typeof sirius) => Math.hypot(...project(p.pos, solar.pos, 1 / LY, 0, 0))
  assert.ok(Math.abs(Math.hypot(...sirius.pos) / LY - 8.6) < 1e-9)
  assert.ok(Math.abs(Math.hypot(...alpha.pos) / LY - 4.3441) < 1e-9)
  assert.ok(Math.abs(onMap(sirius) - 3.54) < 0.01)
  assert.ok(Math.abs(onMap(alpha) - 4.34) < 0.01)
})
test('diameters compare known physical bodies in either order, never viewport sizes', () => {
  const db = catalog()
  const ratio = diameters(db.earth, db.sun)!
  assert.equal(ratio.large.id, 'sun')
  assert.equal(ratio.small.id, 'earth')
  assert.equal(ratio.ratio, 1391400 / 12742)
  assert.deepEqual(diameters(db.sun, db.earth), ratio)
  for (const id of ['solar', 'alpha', 'proxima-b', 'oort', 'sgr', 'web', 'cmb'])
    assert.equal(diameters(db.earth, db[id]), undefined)
  assert.match(estimatedAge('sirius', 0)!, /225–250/)
  assert.match(estimatedAge('alpha-centauri-b', 1)!, /5,3 ± 0,3/)
  assert.equal(estimatedAge('vega', 1), undefined)
})
