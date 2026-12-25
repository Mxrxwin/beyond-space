import type { Point } from '../atlas/types.js'
import { clamp } from '../atlas/camera.js'

// A ruler can span light years even after zooming into a single planet.
// Clip before drawing dashes so canvas never tessellates an astronomical path.
export function visibleLine(a: Point, b: Point, width: number, height: number): [Point, Point] | null {
  // Start near the display to avoid subtracting almost equal fractions
  // when one endpoint is many orders of magnitude farther away.
  if (Math.hypot(...a) > Math.hypot(...b)) {
    const reversed = visibleLine(b, a, width, height)
    return reversed && [reversed[1], reversed[0]]
  }
  let start = 0,
    end = 1
  const bounds = [width, height]
  for (let i = 0; i < 2; i++) {
    const delta = b[i] - a[i]
    if (delta === 0) {
      if (a[i] < 0 || a[i] > bounds[i]) return null
      continue
    }
    const low = -a[i] / delta,
      high = (bounds[i] - a[i]) / delta
    start = Math.max(start, Math.min(low, high))
    end = Math.min(end, Math.max(low, high))
    if (start > end) return null
  }
  // Interpolate from the closer endpoint to preserve small screen coordinates.
  const at = (t: number): Point => {
    const coord = (i: number) =>
      clamp(t < 0.5 ? a[i] + (b[i] - a[i]) * t : b[i] + (a[i] - b[i]) * (1 - t), 0, bounds[i])
    return [coord(0), coord(1)]
  }
  return [at(start), at(end)]
}

export function drawRuler(
  g: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  width: number,
  height: number,
  complete: boolean,
) {
  const line = visibleLine(a, b, width, height)
  if (!line) return
  g.save()
  g.strokeStyle = '#c6edff'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(...line[0])
  g.lineTo(...line[1])
  g.setLineDash([4, 5])
  g.stroke()
  g.setLineDash([])
  for (const [x, y] of complete ? [a, b] : [a]) {
    if (x < 0 || y < 0 || x > width || y > height) continue
    g.beginPath()
    g.arc(x, y, 8, 0, Math.PI * 2)
    g.stroke()
  }
  g.restore()
}
