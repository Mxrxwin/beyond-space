import { catalog } from '../src/atlas/catalog.js'
import { createOrbitClock } from '../src/atlas/clock.js'
import { createSurvey } from '../src/atlas/survey.js'
import * as stars from '../src/data/sky-data.js'
import { lensTable } from '../src/render/optics.js'
import { surfacePixels } from '../src/render/surfaces.js'

// Timings cover CPU work only. Keep them out of the pass/fail test suite.
const rows: { operation: string; samples: number; medianMs: number; p95Ms: number }[] = []
function measure(operation: string, samples: number, run: (i: number) => void) {
  for (let i = 0; i < 4; i++) run(i)
  const times: number[] = []
  for (let i = 0; i < samples; i++) {
    const start = performance.now()
    run(i)
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  const quantile = (q: number) => Number(times[Math.ceil(samples * q) - 1].toFixed(3))
  rows.push({ operation, samples, medianMs: quantile(0.5), p95Ms: quantile(0.95) })
}

const date = new Date('2000-01-01T12:00:00Z')
const db = catalog(date)
const clock = createOrbitClock(db)
measure('Core catalogue', 50, () => catalog(date))
measure('HIP survey', 30, () => createSurvey(stars))
measure('Orbital update', 3000, (i) => clock.move(i / 120))
measure('Lens table', 24, lensTable)
for (const id of ['europa', 'trappist-1-e', 'io', 'callisto', 'titan']) {
  measure('Map ' + id, 24, () => surfacePixels(id, db[id].color))
}
console.log('CPU timings in milliseconds', process.version, process.platform, process.arch)
console.table(rows)
