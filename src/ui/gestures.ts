import type { Journey } from '../atlas/journey.js'
import type { Point } from '../atlas/types.js'

// One finger follows the timeline. Two fingers change the visible span by
// the inverse of their separation, including across timeline stops.
export function mapGestures(journey: Pick<Journey, 'scrub' | 'pinch' | 'click'>) {
  const fingers = new Map<number, Point>()
  let moved = false
  let multi = false
  function separation() {
    const [a, b] = fingers.values()
    return Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1]))
  }
  function down(e: PointerEvent) {
    if (!fingers.size) moved = multi = false
    if (e.pointerType !== 'touch') return
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    if (fingers.size > 1) multi = moved = true
  }
  function move(e: PointerEvent) {
    const from = fingers.get(e.pointerId)
    if (!from) return
    const to: Point = [e.clientX, e.clientY]
    if (multi) {
      const before = fingers.size === 2 ? separation() : 0
      fingers.set(e.pointerId, to)
      if (before) {
        const ratio = before / separation()
        if (ratio !== 1) journey.pinch(ratio)
      }
      return
    }
    const dy = from[1] - to[1]
    if (!moved && Math.hypot(from[0] - to[0], dy) < 8) return
    moved = true
    fingers.set(e.pointerId, to)
    if (dy) journey.scrub(dy * 0.00022)
  }
  function up(e: PointerEvent) {
    if (!fingers.delete(e.pointerId)) return
    if (e.type !== 'pointerup') moved = true
  }
  function click(e: MouseEvent) {
    // Browsers may synthesize a click after a swipe or after the first
    // finger of a pinch lifts. A new pointerdown starts a fresh gesture.
    if (!moved && !fingers.size) journey.click(e.clientX, e.clientY)
  }
  return { down, move, up, click }
}
