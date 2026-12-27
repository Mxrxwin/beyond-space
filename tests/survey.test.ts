import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { createSurvey } from '../src/atlas/survey.js'
import * as data from '../src/data/sky-data.js'
import { focusSpan, project } from '../src/atlas/camera.js'
import { LY, distance } from '../src/atlas/orbits.js'
import { details } from './card.js'
import { surveyImage } from '../src/ui/Details.js'

const db = catalog()
const core = Object.values(db).filter((o) => o.type === 'star')
const survey = createSurvey(data, core)
const stars = data.starRows.map(([hip]) => survey.card('hip-' + hip)!)
test('HIP identifiers, locations, sources and apparent brightness order', () => {
  assert.equal(survey.count, 9481)
  assert.equal(new Set(stars.map((s) => s.hip)).size, stars.length)
  assert.equal(new Set(stars.map((s) => s.constellation)).size, 86)
  let last = -Infinity
  for (const s of stars) {
    assert.ok(s.mag >= last && Number.isFinite(s.mag), s.id)
    last = s.mag
    assert.ok(s.constellation && s.color && s.ra >= 0 && s.ra < 360 && Math.abs(s.dec) <= 90, s.id)
    assert.ok(s.ly >= 17 && Math.abs(Math.hypot(...s.pos) / LY - s.ly) < 1e-7, s.id)
  }
  assert.equal(survey.card('hip-0'), undefined)
})
test('nearest stars agree with a full 3D distance sort including the original catalogue', () => {
  for (const o of [db.sirius, stars[0], stars[2650]]) {
    const expected = [...core, ...stars]
      .map((s) => [s.id, distance(s.pos, o.pos)] as const)
      .filter(([, d]) => d > 0)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 4)
      .map(([id]) => id)
    assert.deepEqual(survey.nearest(o.pos), expected)
  }
})
test('the survey respects its drawing budget and uses the same projection as the ruler', () => {
  for (const ly of [1, 300, 2200, 1e5]) {
    const markers = new Set()
    const origin = stars[0].pos
    survey.visible(ly * LY, origin, 1440, 900, 720, 430, (star, x, y, intensity) => {
      const [a, b] = project(star.pos, origin, 900 / (ly * LY), 720, 430)
      assert.ok(Math.hypot(x - a, y - b) < 1e-7)
      assert.ok(intensity > 0 && intensity <= 1 && x >= 0 && x <= 1440 && y >= 0 && y <= 900)
      const cell = Math.floor(x / 14) + ',' + Math.floor(y / 14)
      assert.ok(!markers.has(cell))
      markers.add(cell)
    })
    if (ly === 1 || ly === 1e5) assert.equal(markers.size, 0)
    else assert.ok(markers.size > 100 && markers.size <= 1500)
  }
})
test('Messier estimates use the reported range, and DSS2 links target the selected coordinates', () => {
  const extended = Object.values(db).filter((o) => o.number)
  assert.equal(extended.length, 99)
  for (const o of extended) {
    assert.ok(o.high != null && o.low != null)
    assert.ok(o.high >= o.low && o.low > 0 && o.d > 0, o.id)
    assert.ok(Math.abs(Math.hypot(...o.pos) / LY - (o.low + o.high) / 2) < 1e-6)
    const url = new URL(surveyImage(o)!)
    assert.equal(Number(url.searchParams.get('ra')), o.ra)
    assert.equal(Number(url.searchParams.get('dec')), o.dec)
    assert.equal(url.searchParams.get('hips'), 'CDS/P/DSS2/color')
    const large = new URL(surveyImage(o, true)!)
    assert.equal(large.searchParams.get('width'), '1600')
    assert.equal(large.searchParams.get('height'), '1000')
    for (const key of ['ra', 'dec', 'fov', 'hips'])
      assert.equal(large.searchParams.get(key), url.searchParams.get(key))
  }
  assert.match(details(db['messier-7'], db, 0), /Distance range/)
  assert.match(details(stars[0], db, 1), /SIMBAD · HIP 30438/)
  assert.ok(Number(new URL(surveyImage(stars[0])!).searchParams.get('fov')) > 3)
})
test('cluster members fit beside the drawer at desktop resolutions', () => {
  for (const id of ['virgo', 'pleiades', 'andromeda', 'bode', 'galilean', 'alpha']) {
    const o = db[id]
    for (const [width, h] of [
      [1280, 720],
      [1440, 900],
      [1920, 1080],
    ]) {
      const w = width - Math.max(384, width * 0.3)
      for (const child of o.children!) {
        const [x, y] = project(db[child].pos, o.pos, h / focusSpan(o, db), w / 2, h * 0.477)
        assert.ok(x > 12 && x < w - 12 && y > h * 0.117 && y < h - 110, child)
      }
    }
  }
})

test('the HIP grid resets between projections and resizes without dropping the brightest markers', () => {
  const collect = (w: number, h: number) => {
    const hits: number[] = []
    survey.visible(730 * LY, [0, 0, 0], w, h, w / 2, h / 2, (s) => hits.push(s.hip))
    return hits
  }
  const mobile = collect(390, 844),
    desktop = collect(1920, 1080)
  assert.ok(mobile.length > 100 && desktop.length > mobile.length)
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(collect(390, 844), mobile)
    assert.deepEqual(collect(1920, 1080), desktop)
  }
  assert.deepEqual(collect(0, 0), [])
})
