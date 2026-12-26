import type { Scene } from '../src/atlas/types.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import {
  camera,
  stops,
  project,
  distantJump,
  flightDuration,
  flightScene,
  focusSpan,
} from '../src/atlas/camera.js'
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

test('a new destination starts on the displayed frame and equal-scale pans never pull back', () => {
  const a: Scene = { origin: [0, 0, 0], span: 100 }
  const b: Scene = { origin: [1000, 0, 0], span: 100 }
  const mid = flightScene(a, b, 0.5)
  assert.ok(Math.abs(mid.origin[0] - 500) < 1e-9)
  assert.equal(mid.span, 100)
  for (const t of [0.49999, 0.50001]) assert.ok(Math.abs(flightScene(a, b, t).span - mid.span) < 0.0001)
  const interrupted = flightScene(target('earth'), target('sgr'), 0.37)
  assert.equal(flightScene(interrupted, target('moon'), 0), interrupted)
  const close: Scene = { origin: [1, 0, 0], span: 100 }
  assert.deepEqual(flightScene(a, close, 0.5), { origin: [0.5, 0, 0], span: 100 })
})

test('zoom speed is continuous across all original scale stops', () => {
  const delta = 1e-6
  for (const [p, span] of stops) {
    assert.equal(camera(p).span, span)
    if (p === 0 || p === 1) continue
    const before = Math.log(span / camera(p - delta).span)
    const after = Math.log(camera(p + delta).span / span)
    assert.ok(before > 0 && after > 0)
    assert.ok(Math.abs(before / after - 1) < 0.0001, String(p))
  }
})

test('a visible point approaches the centre directly at every zoom level', () => {
  for (const [p, id] of [
    [0.1, 'moon'],
    [0.32, 'neptune'],
    [0.53, 'sirius'],
    [0.68, 'sgr'],
    [0.79, 'andromeda'],
  ] as const) {
    const from = { origin: db.earth.pos, span: camera(p).span }
    const to = target(id)
    assert.equal(distantJump(from, to, 1.6), false)
    assert.ok(to.span < from.span)
    const [x, y] = project(to.origin, from.origin, 1 / from.span, 0, 0)
    let previous = from.span
    let radius = Math.hypot(x, y)
    for (let i = 1; i <= 240; i++) {
      const scene = flightScene(from, to, i / 240)
      assert.ok(scene.span <= previous && scene.span >= to.span, id)
      const [u, v] = project(to.origin, scene.origin, 1 / scene.span, 0, 0)
      const next = Math.hypot(u, v)
      assert.ok(next <= radius + 1e-6, id)
      assert.ok(Math.abs(u * y - v * x) < 1e-6, id)
      previous = scene.span
      radius = next
    }
    assert.equal(radius, 0)
  }
})

test('a large depth difference alone never turns a visible selection into a jump', () => {
  const a: Scene = { span: 100, origin: [0, 0, 0] }
  const b: Scene = { span: 1, origin: [309.02, 951.06, -730 / 0.68345] }
  assert.equal(distantJump(a, b, 1.6), false)
  assert.equal(distantJump(target('earth'), target('sgr'), 1.6), true)
  assert.equal(distantJump(target('sgr'), target('earth'), 1.6), true)
})
