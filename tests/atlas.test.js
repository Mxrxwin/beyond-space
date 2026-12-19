import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/catalog.js'
import { project, camera, focusSpan, layer } from '../src/camera.js'
import { distance, AU, LY } from '../src/orbits.js'
import { details } from '../src/details.js'
const db = catalog(new Date('2026-12-19T00:00:00Z'))
test('the eight planet distances stay inside the orbital extrema', () => {
  for (const o of Object.values(db).filter((o) => o.type === 'planet')) {
    const distances = o.path.map((p) => Math.hypot(...p)),
      d = Math.hypot(...o.pos)
    assert.ok(d > Math.min(...distances) - 0.0001 * AU && d < Math.max(...distances) + 0.0001 * AU)
  }
  assert.ok(Math.abs(Math.hypot(...db.earth.pos) / AU - 0.984) < 0.002)
})
test('3D ruler measures the Jovian moons relative to Jupiter', () => {
  for (const id of db.galilean.children)
    assert.ok(Math.abs(distance(db.jupiter.pos, db[id].pos) - db[id].a) < 0.001)
  assert.ok(Math.abs(distance(db.sun.pos, db['proxima-centauri'].pos) / LY - 4.2465) < 0.0001)
})
test('scale is continuous, monotone and capped at the CMB', () => {
  let previous = 0
  for (let i = 0; i <= 10000; i++) {
    const { span, id } = camera(i / 10000)
    assert.ok(db[id] && span > previous && (!previous || span / previous < 1.02))
    previous = span
    assert.notEqual(camera(i / 10000, false).id, 'oort')
  }
  assert.equal(camera(1).id, 'cmb')
})
test('all named bodies have a finite camera target, valid links and two localisations', () => {
  globalThis.window = {}
  for (const o of Object.values(db)) {
    assert.ok(o.pos.every(Number.isFinite) && focusSpan(o, db) > 0, o.id)
    for (const id of o.children || []) assert.ok(db[id], id)
    for (const l of [0, 1])
      assert.doesNotMatch(
        details(o, db, l, () => '', true),
        /undefined|NaN/,
      )
  }
})
test('screen projection subtracts the origin before scaling and honours LOD thresholds', () => {
  assert.deepEqual(project(db.ton.pos, db.ton.pos, 1, 500, 300), [500, 300])
  assert.equal(layer(0.9, false), 'hidden')
  assert.equal(layer(0.9, true), 'point')
  assert.equal(layer(9, false), 'point')
  assert.equal(layer(10, false), 'sphere')
})
