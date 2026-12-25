import type { Scene } from '../src/atlas/types.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { flightDuration, flightScene, focusSpan } from '../src/atlas/camera.js'
import { distance } from '../src/atlas/orbits.js'

const db = catalog(new Date('2026-12-19T00:00:00Z'))
const target = (id: string) => ({ origin: db[id].pos, span: focusSpan(db[id], db) })

test('same-centre flights zoom throughout, without a pause at either end', () => {
  for (const [a, b] of [
    ['milky', 'sgr'],
    ['m87', 'm87star'],
    ['galilean', 'jupiter'],
  ]) {
    const from = target(a)
    const to = target(b)
    let last = from.span
    for (let i = 1; i <= 100; i++) {
      const scene = flightScene(from, to, i / 100)
      assert.ok(scene.span < last && scene.span >= to.span)
      assert.deepEqual(scene.origin, to.origin)
      last = scene.span
    }
  }
})

test('long flights are reversible and arrive at exact coordinates even across extreme scales', () => {
  for (const [a, b] of [
    ['earth', 'ton'],
    ['m87star', 'sgr'],
    ['europa', 'io'],
    ['solar', 'moon'],
    ['milky', 'sgr'],
    ['earth', 'earth'],
    ['cmb', 'earth'],
  ]) {
    const from = target(a)
    const to = target(b)
    assert.equal(flightScene(from, to, 0), from)
    assert.equal(flightScene(from, to, 1), to)
    assert.equal(flightDuration(from, to), flightDuration(to, from))
    const d = distance(from.origin, to.origin)
    let previous = 0
    for (let i = 0; i <= 200; i++) {
      const t = i / 200
      const scene = flightScene(from, to, t)
      const reverse = flightScene(to, from, 1 - t)
      assert.ok(Number.isFinite(scene.span) && scene.span > 0)
      assert.ok(Math.abs(scene.span / reverse.span - 1) < 1e-10)
      assert.ok(distance(scene.origin, reverse.origin) < scene.span * 1e-7)
      const travelled = distance(from.origin, scene.origin)
      assert.ok(travelled >= previous - d * 1e-12 && travelled <= d * (1 + 1e-12))
      previous = travelled
    }
  }
  assert.ok(
    flightDuration(target('europa'), target('io')) < flightDuration(target('earth'), target('sgr')),
  )
})

test('a new destination starts on the displayed frame and the widest point has no zoom kink', () => {
  const a: Scene = { origin: [0, 0, 0], span: 100 }
  const b: Scene = { origin: [1000, 0, 0], span: 100 }
  const mid = flightScene(a, b, 0.5)
  assert.ok(Math.abs(mid.origin[0] - 500) < 1e-9)
  assert.equal(mid.span, 2000)
  for (const t of [0.49999, 0.50001]) assert.ok(Math.abs(flightScene(a, b, t).span - mid.span) < 0.0001)
  const interrupted = flightScene(target('earth'), target('sgr'), 0.37)
  assert.equal(flightScene(interrupted, target('moon'), 0), interrupted)
  const close: Scene = { origin: [1, 0, 0], span: 100 }
  assert.deepEqual(flightScene(a, close, 0.5), { origin: [0.5, 0, 0], span: 100 })
})
