import test from 'node:test'
import assert from 'node:assert/strict'
import { camera, progressAtSpan, stops } from '../src/atlas/camera.js'
import { mapGestures } from '../src/ui/gestures.js'

function setup() {
  const calls: (string | number)[] = []
  const gesture = mapGestures({
    scrub: (delta) => calls.push(delta),
    pinch: (ratio) => calls.push(ratio),
    click: () => calls.push('click'),
  })
  const event = (pointerId: number, clientY: number, type = 'pointerup', pointerType = 'touch') =>
    ({ pointerId, clientX: 100, clientY, type, pointerType }) as PointerEvent
  return { gesture, event, calls }
}

test('taps tolerate finger jitter and swipes suppress the follow-up click', () => {
  const { gesture: g, event: e, calls } = setup()
  g.down(e(1, 100))
  g.move(e(1, 96))
  g.up(e(1, 96))
  g.click(e(1, 96))
  g.down(e(2, 200))
  g.move(e(2, 100))
  g.move(e(2, 150))
  g.up(e(2, 150))
  g.click(e(2, 150))
  g.down(e(3, 120, 'pointerdown', 'mouse'))
  g.click(e(3, 120))
  assert.deepEqual(calls, ['click', 100 * 0.00022, -50 * 0.00022, 'click'])
})

test('pinching never turns into a swipe or tap when one finger lifts', () => {
  const { gesture: g, event: e, calls } = setup()
  g.down(e(1, 100))
  g.down(e(2, 200))
  g.move(e(2, 300))
  g.move(e(1, 200))
  g.up(e(2, 300))
  g.move(e(1, 400))
  g.up(e(1, 400))
  g.click(e(1, 400))
  assert.deepEqual(calls, [0.5, 2])
})

test('cancelled gestures release all contacts and coincident touches stay finite', () => {
  const { gesture: g, event: e, calls } = setup()
  g.down(e(1, 100))
  g.down(e(2, 200))
  g.move(e(1, 200))
  g.up(e(2, 200, 'pointercancel'))
  g.up(e(1, 200, 'lostpointercapture'))
  g.click(e(1, 200))
  g.down(e(3, 300))
  g.up(e(3, 300))
  g.click(e(3, 300))
  assert.deepEqual(calls, [100 / 12, 'click'])
})

test('timeline zoom inverts every segment and clamps at both ends', () => {
  for (const p of [...stops.map(([t]) => t), ...Array.from({ length: 100 }, (_, i) => i / 100)])
    assert.ok(Math.abs(progressAtSpan(camera(p).span) - p) < 1e-10)
  assert.equal(progressAtSpan(1), 0)
  assert.equal(progressAtSpan(1e100), 1)
})
