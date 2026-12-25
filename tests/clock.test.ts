import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { createOrbitClock, defaultRateIndex, orbitalRates } from '../src/atlas/clock.js'
import { add, distance, kepler, mult, sub } from '../src/atlas/orbits.js'
import { elapsedTime, rateText } from '../src/ui/OrbitClock.js'

const date = new Date('2026-12-26T00:00:00Z')
test('the model clock restores all centres exactly and keeps orbit samples across seeks', () => {
  const db = catalog(date),
    clock = createOrbitClock(db)
  const bodies = Object.values(db)
  const initial = bodies.map((o) => o.pos),
    paths = bodies.map((o) => o.path)
  assert.equal(bodies.filter((o) => o.orbitAt).length, 48)
  clock.move(-38.125)
  const earlier = bodies.map((o) => o.pos)
  for (let i = 0; i < 200; i++) clock.move(12345.25 * i)
  clock.move(-38.125)
  assert.deepEqual(
    bodies.map((o) => o.pos),
    earlier,
  )
  clock.move(0)
  assert.deepEqual(
    bodies.map((o) => o.pos),
    initial,
  )
  bodies.forEach((o, i) => assert.equal(o.path, paths[i]))
})
test('equal time advances mean anomaly and covers more distance near periapsis', () => {
  const { orbitAt } = kepler(1, 0.45, 0, 0, 0, 0)
  assert.ok(distance(orbitAt(0), orbitAt(0.01)) > distance(orbitAt(0.5), orbitAt(0.51)) * 2)
  assert.ok(distance(orbitAt(0.25), orbitAt(-0.75)) < 1e-5)
})
test('a moving Earth follows the barycentre and moons stay bound to moving primaries', () => {
  const db = catalog(date),
    clock = createOrbitClock(db)
  for (const t of [1 / 24, 100, -3, 7305]) {
    clock.move(t)
    const barycentre = add(db.earth.pos, mult(sub(db.moon.pos, db.earth.pos), 0.0121506))
    assert.ok(distance(barycentre, db.earth.orbitAt!(t / db.earth.period!)) < 0.0001)
    for (const body of Object.values(db)) {
      if (body.type === 'group' && body.parent) assert.equal(body.pos, db[body.parent].pos)
      if ((body.type === 'moon' && body.id !== 'moon') || body.planetData) {
        assert.ok(Math.abs(distance(body.pos, db[body.parent!].pos) - body.a!) < 0.1, body.id)
      }
    }
  }
})
test('Triton advances in the opposite direction to Proteus and completes a full turn', () => {
  const db = catalog(date),
    clock = createOrbitClock(db)
  for (const id of ['triton', 'proteus']) {
    clock.move(0)
    const relative = () => sub(db[id].pos, db.neptune.pos)
    const start = relative()
    clock.move(db[id].period! / 4)
    const next = relative()
    assert.equal(Math.sign(start[0] * next[1] - start[1] * next[0]), id === 'triton' ? -1 : 1)
    clock.move(db[id].period!)
    assert.ok(distance(start, relative()) < 0.00001)
  }
})
test('the global speed scale includes the six-hour default and keeps negative time precise', () => {
  assert.equal(orbitalRates[defaultRateIndex], 0.25)
  assert.equal(rateText(orbitalRates[defaultRateIndex], 0), '6h/s')
  assert.equal(rateText(orbitalRates[defaultRateIndex], 1), '6ч/с')
  assert.ok(orbitalRates.every((v, i) => v > 0 && (!i || v > orbitalRates[i - 1])))
  assert.equal(new Set(orbitalRates.map((v) => rateText(v, 0))).size, orbitalRates.length)
  assert.equal(elapsedTime(-1.25, 1), '−1 д 06:00')
  assert.equal(elapsedTime(1 / 24, 0), '+0 d 01:00')
  assert.equal(elapsedTime(0.999999, 1), '+1 д 00:00')
})
