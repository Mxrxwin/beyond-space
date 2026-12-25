import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { pairScene, project } from '../src/atlas/camera.js'
import { AU, LY } from '../src/atlas/orbits.js'
import { visibleLine } from '../src/render/ruler.js'
import { travel } from '../src/ui/Details.js'

test('round trips double vacuum light time before selecting a display unit', () => {
  assert.equal(travel(299792.458, 0), '1 s')
  assert.equal(travel(AU, 0), '8.317 min')
  assert.equal(travel(2 * AU, 0), '16.63 min')
  assert.equal(travel(LY, 0), '1 yr')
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

test('all four shortcuts keep both endpoints visible on wide and narrow displays', () => {
  const db = catalog()
  for (const [first, second] of [
    ['earth', 'moon'],
    ['earth', 'mars'],
    ['sun', 'neptune'],
    ['sun', 'proxima-centauri'],
  ]) {
    for (const [w, h] of [
      [390, 844],
      [1280, 720],
      [1920, 1080],
    ]) {
      const scene = pairScene(db[first], db[second], w, h)
      for (const id of [first, second]) {
        const [x, y] = project(db[id].pos, scene.origin, h / scene.span, w / 2, h * (0.477 + 0.112))
        assert.ok(x > w * 0.15 && x < w * 0.85 && y > h * 0.38 && y < h * 0.8, id)
      }
    }
  }
})
