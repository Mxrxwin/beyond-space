import { createOrbitClock } from '../src/atlas/clock.js'
import type { Point, Vec3, Body, PaintState } from '../src/atlas/types.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { focusSpan, camera, project } from '../src/atlas/camera.js'
import { renderer } from '../src/render/render.js'
import { createSurvey } from '../src/atlas/survey.js'
import * as skyData from '../src/data/sky-data.js'
import { images } from '../src/render/sphere.js'
import { AU, LY, add } from '../src/atlas/orbits.js'

const db = catalog(new Date('2026-12-19T00:00:00Z'))
function instrument(gl: object | null = null, width = 1440, height = 900, lang: 0 | 1 = 0) {
  const stats = {
    labels: new Map<string, Point>(),
    alpha: new Map<string, number>(),
    lines: 0,
    clears: 0,
    rescalings: 0,
    widths: 0,
    ellipses: 0,
    max: 0,
    images: [] as {
      opacity: number
      image: HTMLCanvasElement
      x: number
      y: number
      width: number
      height: number
    }[],
    points: [] as Point[],
  }
  const noop = () => {}
  const brush = new Proxy(
    {
      globalAlpha: 1,
      scale() {
        stats.rescalings++
      },
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      fillText: (s: string, x: number, y: number) => {
        stats.labels.set(s, [x, y])
        stats.alpha.set(s, brush.globalAlpha)
      },
      clearRect() {
        stats.clears++
      },
      measureText(s: string) {
        stats.widths++
        return { width: s.length * 7 }
      },
      ellipse() {
        stats.ellipses++
      },
      lineTo(x: number, y: number) {
        stats.lines++
        stats.max = Math.max(stats.max, Math.abs(x), Math.abs(y))
        stats.points.push([x, y])
      },
      drawImage(image: HTMLCanvasElement, x: number, y: number, width: number, height: number) {
        stats.images.push({ opacity: brush.globalAlpha, image, x, y, width, height })
      },
    },
    { get: (o, k) => Reflect.get(o, k) ?? noop },
  )
  const node = () => ({
    style: { transform: '' },
    width: 0,
    height: 0,
    addEventListener: noop,
    getContext: (k: string) => (k === '2d' ? brush : gl),
  })
  const sky = node(),
    dust = node(),
    world = node()
  let resize: () => void = noop
  Object.assign(globalThis, {
    innerWidth: width,
    innerHeight: height,
    devicePixelRatio: 2,
    Image: class {},
    window: {
      addEventListener(key: string, fn: () => void) {
        if (key === 'resize') resize = fn
      },
    },
    document: {
      querySelector: (id: string) => (id === '#sky' ? sky : id === '#stardust' ? dust : world),
      createElement: node,
    },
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
  return { view, draw, stats, sky, dust, world, resize }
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
  const { draw, view, sky, dust } = instrument()
  draw(db.sgr, 0)
  const start = sky.style.transform,
    foreground = dust.style.transform
  assert.notEqual(start, foreground)
  draw(db.sgr, 1, 10 * AU)
  assert.notEqual(sky.style.transform, start)
  assert.notEqual(dust.style.transform, foreground)
  assert.equal(view.hit(504, 429), 'sgr')
  draw(db.sgr, 0, 10 * AU, db.sgr.pos, true)
  assert.equal(sky.style.transform, 'none')
  assert.equal(dust.style.transform, 'none')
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

function wideMap(): PaintState {
  return {
    span: 36 * LY,
    origin: [0, 0, 0],
    lang: 0,
    focus: null,
    hyp: true,
    p: 0.53,
    shift: 0,
    verticalOffset: 0,
    time: 0,
    film: false,
    mouse: [-1, -1],
    measure: [],
    reduce: false,
  }
}

test('an idle stellar chart keeps rendered markers and labels until an interaction or resize', () => {
  const { view, stats, resize } = instrument()
  const frame = wideMap()
  view.paint(frame)
  const [x, y] = stats.labels.get('Sirius')!
  const widths = stats.widths
  for (let i = 1; i <= 180; i++) {
    frame.time = i / 30
    frame.orbitDays = i / 120
    frame.origin = [(i * AU) / 180, 0, 0]
    view.paint(frame)
  }
  assert.equal(stats.clears, 1)
  assert.equal(view.hit(x + 1, y - 4), 'sirius')
  frame.mouse = [x + 1, y - 4]
  view.paint(frame)
  assert.equal(stats.clears, 2)
  assert.equal(stats.widths, widths)
  frame.lang = 1
  view.paint(frame)
  assert.ok(stats.labels.has('Сириус'))
  const translated = stats.widths
  resize()
  view.paint(frame)
  assert.equal(stats.clears, 4)
  assert.ok(stats.widths > translated)
  frame.measure.active = true
  frame.measure.push('sirius')
  view.paint(frame)
  view.paint(frame)
  assert.equal(stats.clears, 6)
})

test('tiny camera steps accumulate, and new survey data and moving views invalidate the canvas', () => {
  const { view, stats } = instrument()
  const frame = wideMap()
  view.paint(frame)
  frame.origin[0] = (frame.span / 900) * 0.01
  view.paint(frame)
  assert.equal(stats.clears, 1)
  frame.origin[0] *= 2
  view.paint(frame)
  assert.equal(stats.clears, 2)
  view.useSurvey(createSurvey(skyData))
  view.paint(frame)
  assert.equal(stats.clears, 3)
  for (let i = 0; i < 10; i++) {
    frame.span *= 1.05
    view.paint(frame)
  }
  assert.equal(stats.clears, 13)
  frame.film = true
  view.paint(frame)
  assert.equal(stats.clears, 14)
})

test('the final view repaints while the background image loads and rests after the first complete frame', () => {
  const { view, stats } = instrument()
  const frame = wideMap()
  frame.p = 1
  frame.span = camera(1).span
  images.clear()
  view.paint(frame)
  view.paint(frame)
  assert.equal(stats.clears, 2)
  Object.assign(images.get('cmb')!, { complete: true, naturalWidth: 1024 })
  view.paint(frame)
  view.paint(frame)
  assert.equal(stats.clears, 3)
  assert.equal(stats.images.at(-1)?.image, images.get('cmb'))
  images.clear()
})

test('the Milky Way fades in continuously over the HIP field and fades back along the same curve', () => {
  const { view, stats } = instrument()
  const frame = wideMap()
  function light(ly: number) {
    frame.span = ly * LY
    stats.images.length = 0
    view.paint(frame)
    const size = (db.milky.d * 900) / frame.span
    return stats.images.find((im) => Math.abs(im.width - size) < 0.01)?.opacity ?? 0
  }
  const levels = [19000, 20000, 20100, 25000, 35000, 50000, 65000, 90000, 110000, 120000, 130000]
  const alpha = levels.map(light)
  assert.equal(alpha[0], 0)
  assert.ok(alpha[2] > 0 && alpha[2] < 0.001)
  assert.ok(alpha[5] > 0.4 && alpha[5] < 0.7)
  assert.equal(alpha.at(-1), 1)
  for (let i = 1; i < levels.length; i++)
    assert.ok(alpha[i] >= alpha[i - 1] && alpha[i] - alpha[i - 1] < 0.32)
  light(150000)
  assert.deepEqual([...levels].reverse().map(light), alpha.reverse())
})

test('the Oort cloud and Kuiper belt never stretch a raster over the viewport', () => {
  const { view, stats } = instrument(null, 2048, 1044)
  const frame = wideMap()
  for (const au of [23700, 200000, 40, 100]) {
    stats.images.length = 0
    frame.span = au * AU
    view.paint(frame)
    assert.ok(stats.images.every((im) => im.width < 1044))
  }
})

test('the still Oort field is reused until the hypothesis setting changes', () => {
  const { view, stats } = instrument()
  const frame = { ...wideMap(), span: 23700 * AU, p: 0.393 }
  view.paint(frame)
  view.paint({ ...frame, time: 1, origin: [0.1 * AU, 0, 0] })
  assert.equal(stats.clears, 1)
  view.paint({ ...frame, hyp: false })
  assert.equal(stats.clears, 2)
})

test('resize bursts rebuild the three layers once, preserving CSS hit coordinates on high-DPI displays', () => {
  const { view, stats, sky, dust, world, resize } = instrument(null, 390, 844)
  const state = wideMap()
  view.paint(state)
  assert.deepEqual([world.width, world.height], [780, 1688])
  const started = stats.rescalings
  for (let i = 0; i < 20; i++) {
    Object.assign(globalThis, { innerWidth: 3840 - i, innerHeight: 2160 })
    resize()
  }
  Object.assign(globalThis, { innerWidth: 3840 })
  resize()
  assert.equal(stats.rescalings, started)
  view.paint(state)
  assert.equal(stats.rescalings, started + 3)
  for (const [canvas, limit] of [
    [world, 9e6],
    [sky, 6e6],
    [dust, 2e6],
  ] as const) {
    const pixels = canvas.width * canvas.height
    assert.ok(pixels <= limit && pixels >= limit * 0.998)
  }
  const [x, y] = stats.labels.get('Sirius')!
  assert.equal(view.hit(x + 1, y - 4), 'sirius')
  view.paint(state)
  assert.equal(stats.rescalings, started + 3)
})

test('the inner planets and the local galaxies remain separate across the former cutoffs', () => {
  const { view, stats } = instrument(null, 2048, 1044)
  const frame = { ...wideMap(), origin: db.earth.pos }
  function chart(span: number) {
    stats.labels.clear()
    frame.span = span
    view.paint(frame)
    return new Set(stats.labels.keys())
  }
  for (const au of [11.9, 12, 12.1, 20]) {
    const names = chart(au * AU)
    for (const name of ['Sun', 'Earth', 'Mercury', 'Venus', 'Mars']) assert.ok(names.has(name), name)
    assert.ok(!names.has('Inner planets'))
  }
  assert.ok(chart(100 * AU).has('Inner planets'))
  assert.ok(chart(390 * AU).has('Neptune'))
  const neptune = project(db.neptune.pos, frame.origin, 1044 / frame.span, 1024, 1044 * 0.477)
  assert.equal(view.hit(...neptune), 'neptune')
  assert.ok(chart(2400 * AU).has('The Solar System'))
  const gap = Math.hypot(...project(db.andromeda.pos, db.milky.pos, 1044, 0, 0))
  for (const separation of [200, 140, 90]) {
    const labels = chart(gap / separation)
    assert.ok(labels.has(db.andromeda.names[0]))
    assert.ok(labels.has(db.milky.names[0]))
    assert.ok(!labels.has(db.local.names[0]))
  }
  const far = chart(gap / 24)
  assert.ok(far.has(db.local.names[0]))
  assert.ok(!far.has(db.andromeda.names[0]))
  assert.ok(!far.has(db.milky.names[0]))
})

test('Uranus and Pluto only change sides while faded on a slow zoom', () => {
  const { view, stats } = instrument(null, 2048, 1044)
  const frame = { ...wideMap(), origin: db.earth.pos }
  const previous = new Map<string, Point>()
  for (let i = 0; i < 350; i++) {
    frame.span = AU * 34 * 1.008 ** i
    frame.time = i / 60
    stats.labels.clear()
    view.paint(frame)
    for (const id of ['uranus', 'pluto']) {
      const name = db[id].names[0]
      const label = stats.labels.get(name)
      if (!label) {
        previous.delete(id)
        continue
      }
      const [x, y] = project(db[id].pos, frame.origin, 1044 / frame.span, 1024, 1044 * 0.477)
      const delta: Point = [label[0] - x, label[1] - y]
      const old = previous.get(id)
      if (old && Math.hypot(delta[0] - old[0], delta[1] - old[1]) > 4)
        assert.equal(stats.alpha.get(name), 0, id)
      previous.set(id, delta)
    }
  }
  assert.ok(stats.alpha.has('Uranus') && stats.alpha.has('Pluto'))
})

test('close nebulae and star clusters animate only with motion enabled', () => {
  for (const id of ['messier-16', 'messier-13']) {
    const { draw, stats } = instrument()
    draw(db[id], 0)
    draw(db[id], 1)
    assert.equal(stats.clears, 2)
    draw(db[id], 2, undefined, undefined, true)
    draw(db[id], 3, undefined, undefined, true)
    assert.equal(stats.clears, 3)
  }
})
