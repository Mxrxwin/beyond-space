import { createOrbitClock } from '../src/atlas/clock.js'
import type { Point, Vec3, Body } from '../src/atlas/types.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { focusSpan, camera, project } from '../src/atlas/camera.js'
import { renderer } from '../src/render/render.js'
import { AU, add } from '../src/atlas/orbits.js'

const db = catalog(new Date('2026-12-19T00:00:00Z'))
function instrument(gl: object | null = null, width = 1440, height = 900, lang: 0 | 1 = 0) {
  const stats = {
    labels: new Map<string, Point>(),
    lines: 0,
    ellipses: 0,
    max: 0,
    images: [] as { image: HTMLCanvasElement; x: number; y: number; width: number; height: number }[],
    points: [] as Point[],
  }
  const noop = () => {}
  const brush = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      fillText: (s: string, x: number, y: number) => stats.labels.set(s, [x, y]),
      measureText: (s: string) => ({ width: s.length * 7 }),
      ellipse() {
        stats.ellipses++
      },
      lineTo(x: number, y: number) {
        stats.lines++
        stats.max = Math.max(stats.max, Math.abs(x), Math.abs(y))
        stats.points.push([x, y])
      },
      drawImage(image: HTMLCanvasElement, x: number, y: number, width: number, height: number) {
        stats.images.push({ image, x, y, width, height })
      },
    },
    { get: (o, k) => Reflect.get(o, k) ?? noop },
  )
  const node = () => ({
    style: { transform: '' },
    addEventListener: noop,
    getContext: (k: string) => (k === '2d' ? brush : gl),
  })
  const sky = node()
  Object.assign(globalThis, {
    innerWidth: width,
    innerHeight: height,
    devicePixelRatio: 2,
    Image: class {},
    window: { addEventListener: noop },
    document: { querySelector: (id: string) => (id === '#sky' ? sky : node()), createElement: node },
  })
  const view = renderer(db)
  function draw(
    o: Body,
    time: number,
    span = focusSpan(o, db),
    origin = o.pos,
    reduce = false,
    orbitDays?: number,
  ) {
    view.paint({
      span,
      origin,
      focus: o.id,
      shift: 432,
      time,
      orbitDays,
      lang,
      p: 0.69,
      mouse: [0, 0],
      film: false,
      measure: [],
      hyp: true,
      reduce,
    })
  }
  return { view, draw, stats, sky }
}

test('Sagittarius A* stays clickable without drawing distant Solar System orbits', () => {
  const { view, draw, stats } = instrument()
  draw(db.sgr, 0)
  assert.equal(view.hit(504, 429), 'sgr')
  assert.equal(stats.lines, 0, JSON.stringify(stats))
  assert.equal(stats.images.length, 1)
  assert.ok(stats.images[0].image.width > 0)
  assert.ok(Math.abs(stats.images[0].width - 900) < 1e-6)
})

test('the disk fallback never redraws hundreds of arcs per frame', () => {
  const { draw, stats } = instrument()
  draw(db.sgr, 0)
  const initial = stats.ellipses
  for (let i = 1; i <= 20; i++) draw(db.sgr, i / 30)
  assert.equal(stats.ellipses, initial)
  assert.equal(stats.images.length, 21)
  const disk = stats.images[0].image
  assert.ok(stats.images.every(({ image }) => image === disk))
  draw(db.m87star, 1)
  assert.equal(stats.images.at(-1)!.image, disk)
  draw(db.ton, 2)
  const quasar = stats.images.at(-1)!.image
  assert.notEqual(quasar, disk)
  draw(db.sgr, 3, focusSpan(db.sgr, db) * 2)
  assert.equal(stats.images.at(-1)!.image, disk)
  assert.ok(Math.abs(stats.images.at(-1)!.width - 450) < 1e-6)
  assert.equal(stats.lines, 0)
})

test('the Milky Way centre opens Sagittarius A* at the default galaxy zoom', () => {
  const { view, draw } = instrument()
  draw(db.milky, 0)
  assert.equal(view.hit(504, 429), 'sgr')
})

test('changing sky depth leaves the target centred and respects reduced motion', () => {
  const { draw, view, sky } = instrument()
  draw(db.sgr, 0)
  const start = sky.style.transform
  draw(db.sgr, 1, 10 * AU)
  assert.notEqual(sky.style.transform, start)
  assert.equal(view.hit(504, 429), 'sgr')
  draw(db.sgr, 0, 10 * AU, db.sgr.pos, true)
  assert.equal(sky.style.transform, 'none')
  assert.equal(view.hit(504, 429), 'sgr')
})

test('repeated disk visits share a WebGL surface and upload the lens only once', () => {
  let uploads = 0
  let frames = 0
  const gl = new Proxy(
    {
      createProgram: () => ({}),
      createShader: () => ({}),
      getShaderParameter: () => true,
      getProgramParameter: () => true,
      isContextLost: () => false,
      texImage2D: () => uploads++,
      drawArrays: () => frames++,
    },
    { get: (o, key) => Reflect.get(o, key) ?? (() => {}) },
  )
  const { draw, view, stats } = instrument(gl)
  const ids = ['sgr', 'm87star', 'ton', 'sgr']
  for (const [time, id] of ids.entries()) {
    draw(db[id], time)
    assert.equal(view.hit(504, 429), id)
    assert.equal(stats.images.at(-1)!.image.width, 896)
  }
  assert.equal(frames, ids.length)
  assert.equal(uploads, 2) // Noise and lens
  assert.equal(new Set(stats.images.map(({ image }) => image)).size, 1)
  assert.equal(stats.ellipses, 0)
  assert.equal(stats.lines, 0)
})

test('the lunar, planetary and Galilean orbits remain visible at their own scales', () => {
  for (const [o, span, count] of [
    [db.earth, camera(0.1).span, 1],
    [db.inner, 5.6 * AU, 8],
    [db.solar, camera(0.32).span, 8],
    [db.galilean, focusSpan(db.galilean, db), 4],
  ] as const) {
    const { draw, stats } = instrument()
    draw(o, 0, span)
    assert.equal(stats.lines, count * 161, o.id)
    assert.ok(stats.max < 5000)
  }
})

test('an arc survives when its parent is outside the viewport', () => {
  const { draw, stats } = instrument()
  const span = AU
  const origin = add(db.sun.pos, db.earth.path![0])
  const pos = (v: Vec3) => project(v, origin, 900 / span, 504, 429.3)
  assert.ok(pos(db.sun.pos)[1] > 900 || pos(db.sun.pos)[1] < 0 || pos(db.sun.pos)[0] < 0)
  draw(db.earth, 0, span, origin)
  assert.ok(stats.points.some(([x, y]) => Math.hypot(x - 504, y - 429.3) < 1e-6))
})

test('Saturn, the hidden moon count and the rings have independent hit areas', () => {
  const { view, draw, stats } = instrument()
  draw(db.solar, 0, camera(0.32).span)
  const [x, y] = stats.labels.get('Saturn')!
  assert.equal(view.hit(x + 2, y - 3), 'saturn')
  const [u, v] = stats.labels.get('+7')!
  assert.equal(view.hit(u + 2, v - 3), 'saturn-moons')
  draw(db.saturn, 0)
  const r = (900 * db.saturn.d) / (2 * focusSpan(db.saturn, db))
  assert.equal(view.hit(504 + Math.cos(0.28) * 1.8 * r, 429.3 - Math.sin(0.28) * 1.8 * r), 'saturn')
  assert.notEqual(view.hit(504, 429.3 - 1.8 * r), 'saturn')
})

test('stellar count labels open the right planetary system and leave each star clickable', () => {
  const { view, draw, stats } = instrument()
  draw(db.exoplanets, 0)
  assert.equal(stats.lines, 0)
  for (const key of db.exoplanets.children!) {
    const system = db[key],
      star = db[system.parent!]
    const [x, y] = stats.labels.get('+' + system.children!.length)!
    assert.equal(view.hit(x + 2, y - 3), key)
    const [u, v] = project(star.pos, db.exoplanets.pos, 900 / focusSpan(db.exoplanets, db), 504, 429.3)
    assert.equal(view.hit(u, v), star.id)
  }
})
test('each system fits all orbital markers and labels beside the drawer', () => {
  for (const key of db.exoplanets.children!) {
    const { view, draw, stats } = instrument(),
      group = db[key]
    draw(group, 0)
    assert.equal(stats.lines, group.children!.length * 161)
    assert.equal(view.hit(504, 429.3), group.parent)
    for (const id of group.children!) {
      const [x, y] = project(db[id].pos, group.pos, 900 / focusSpan(group, db), 504, 429.3)
      assert.equal(view.hit(x, y), id)
      const name = db[id].names[0]
      assert.ok(stats.labels.has(name), name)
      const [u, v] = stats.labels.get(name)!
      assert.equal(view.hit(u + 2, v - 3), id)
    }
  }
})

test('Russian labels and markers stay clickable at 1280 × 720', () => {
  for (const id of ['exoplanets', ...db.exoplanets.children!]) {
    const { view, stats, draw } = instrument(null, 1280, 720, 1)
    const group = db[id]
    draw(group, 0)
    const ids =
      id === 'exoplanets'
        ? group.children!.map((k) => db[k].parent!)
        : [group.parent!, ...group.children!]
    for (const key of ids) {
      const label = db[key].names[1]
      const xy = stats.labels.get(label)
      assert.ok(xy, label)
      assert.equal(view.hit(xy[0] + 1, xy[1] - 5), key)
      const pt = project(db[key].pos, group.pos, 720 / focusSpan(group, db), 424, 720 * 0.477)
      assert.equal(view.hit(...pt), key)
    }
  }
})

test('moving markers track the ends of their orbital trails and remain clickable', () => {
  const clock = createOrbitClock(db)
  try {
    clock.move(2.75)
    const { view, draw, stats } = instrument()
    const group = db['neptune-moons'],
      span = focusSpan(group, db)
    draw(group, 0, span, group.pos, false, clock.days)
    assert.equal(stats.lines, 2 * (161 + 16))
    for (const id of group.children!) {
      const [x, y] = project(db[id].pos, group.pos, 900 / span, 504, 429.3)
      assert.equal(view.hit(x, y), id)
      assert.ok([stats.points[176], stats.points[353]].some(([u, v]) => Math.hypot(x - u, y - v) < 1e-5))
    }
  } finally {
    clock.move(0)
  }
})
