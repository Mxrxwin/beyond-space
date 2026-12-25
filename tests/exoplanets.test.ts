import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { AU, distance, LY } from '../src/atlas/orbits.js'
import { focusSpan } from '../src/atlas/camera.js'
import { details } from './card.js'
const db = catalog()
test('13 confirmed planets belong to three hosts, with no candidate or invented radius', () => {
  const planets = Object.values(db).filter((o) => o.planetData)
  assert.equal(planets.length, 13)
  assert.ok(!db['proxima-c'])
  assert.equal(planets.filter((o) => o.d === 0).length, 6)
  assert.equal(db['trappist-1-e'].d, 0.92 * db.earth.d)
  assert.equal(db['trappist-1-e'].period, 6.101013)
  assert.equal(db['proxima-b'].planetData!.mass, 1.055)
  assert.ok(Math.abs(Math.hypot(...db['trappist-1'].pos) / LY - 40) < 1e-8)
  for (const o of planets) {
    const star = db[o.parent!],
      group = db[star.planetarySystem!]
    assert.ok(db.exoplanets.children!.includes(group.id))
    assert.ok(group.children!.includes(o.id))
    assert.equal(o.planetData!.method === 'rv', !o.d)
    assert.equal(o.type, 'exoplanet')
    assert.equal(o.path!.length, 161)
    assert.ok(Math.abs(distance(star.pos, o.pos) - o.a!) < 0.1)
    assert.ok(o.a! < 0.1 * AU && focusSpan(group, db) > o.a! * 3)
    for (const point of o.path!) assert.ok(Math.abs(Math.hypot(...point) - o.a!) < 1e-6)
  }
})
test('cards preserve the distinction between mass and minimum mass, including both translations', () => {
  const rv = details(db['barnard-d'], db, 1)
  assert.match(rv, /Минимальная масса/)
  assert.match(rv, /Радиус неизвестен/)
  assert.doesNotMatch(rv, />Диаметр</)
  assert.match(rv, /exoplanetarchive.ipac.caltech.edu/)
  assert.doesNotMatch(rv, /\/moons\//)
  const transit = details(db['trappist-1-h'], db, 0)
  assert.match(transit, /0.755 R⊕/)
  assert.match(transit, /Transit/)
  assert.doesNotMatch(transit, /Minimum mass/)
  assert.match(details(db['trappist-1'], db, 1), /data-object="trappist-1-system"/)
  assert.match(details(db['trappist-1-system'], db, 0), /data-object="trappist-1-h"/)
})
