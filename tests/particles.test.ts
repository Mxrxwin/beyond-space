import assert from 'node:assert/strict'
import test from 'node:test'
import { drawReservoir } from '../src/render/art.js'

test('the dust uses stable, subpixel radii and culls offscreen grains at the reported zoom', () => {
  function sample(radius: number, id: 'oort' | 'kuiper') {
    const dots: number[][] = []
    const g = {
      beginPath() {},
      moveTo() {},
      fill() {},
      arc(x: number, y: number, r: number) {
        assert.ok(r > 0 && r < 1)
        assert.ok(x >= -1 && x <= 2049 && y >= -1 && y <= 1045)
        dots.push([x, y, r])
      },
    } as unknown as CanvasRenderingContext2D
    drawReservoir(g, id, 1024, 492, radius, 2048, 1044)
    return dots
  }
  const large = sample(4400, 'oort')
  assert.ok(large.length > 100 && large.length < 4000)
  const wide = sample(360, 'oort')
  assert.ok(wide.length > large.length)
  assert.equal(sample(4400, 'kuiper').length, 0)
  assert.deepEqual(sample(4400, 'oort'), large)
})
