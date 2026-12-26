import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { distance, sub, AU } from '../src/atlas/orbits.js'
import { project, focusSpan } from '../src/atlas/camera.js'
import { solarDetail } from '../src/render/systems.js'
import { surfacePixels } from '../src/render/surfaces.js'
import { lighting, createSphere, images } from '../src/render/sphere.js'
import { opacity, ringExtent, ringProfile, profileWidth, saturnRadius } from '../src/render/rings.js'
import { details } from './card.js'
import type { Vec3 } from '../src/atlas/types.js'

const date = new Date('2026-12-26T00:00:00Z')
const db = catalog(date)
test('dwarf positions advance on ellipses with the Sun at a focus', () => {
  const later = catalog(new Date(+date + 86400000))
  assert.deepEqual(db.dwarfs.children, ['ceres', 'pluto', 'haumea', 'makemake', 'eris'])
  assert.ok(db.solar.children!.includes('dwarfs') && db.kuiper.children!.includes('pluto'))
  for (const id of db.dwarfs.children!) {
    const o = db[id],
      d = Math.hypot(...o.pos)
    assert.equal(o.type, 'dwarf')
    assert.ok(d >= Math.hypot(...o.path![0]) && d <= Math.hypot(...o.path![80]))
    assert.ok(distance(o.pos, later[id].pos) > 10000)
    assert.ok(focusSpan(db.dwarfs, db) > d * 3)
    assert.match(details(o, db, 1), /Карликовая планета/)
  }
})
test('all selected satellites belong to the right system and Triton moves retrograde', () => {
  assert.equal(Object.values(db).filter((o) => o.type === 'moon').length, 22)
  for (const [id, count] of Object.entries({
    mars: 2,
    jupiter: 4,
    saturn: 7,
    uranus: 5,
    neptune: 2,
    pluto: 1,
  })) {
    const host = db[id],
      group = db[host.satelliteGroup!] ?? host
    assert.equal(group.children!.length, count)
    for (const key of group.children!) {
      const moon = db[key]
      assert.equal(moon.parent, id)
      assert.ok(Math.abs(distance(moon.pos, host.pos) - moon.a!) < 0.001)
      assert.ok(host.children!.includes(key))
      assert.ok(details(moon, db, 0).includes(id + '/moons/'))
      if (group !== host) assert.ok(focusSpan(group, db) > moon.a! * 3)
    }
  }
  const later = catalog(new Date(+date + 1800000))
  for (const id of ['proteus', 'triton']) {
    const a = sub(db[id].pos, db.neptune.pos),
      b = sub(later[id].pos, later.neptune.pos)
    assert.equal(Math.sign(a[0] * b[1] - b[0] * a[1]), id === 'triton' ? -1 : 1)
  }
})
test('moon groups collapse by screen separation and retain an explicit selection', () => {
  const group = db['saturn-moons']
  function visible(id: string, span: number) {
    const show = new Set(['saturn']),
      scale = 900 / span
    const counts = solarDetail(db, show, db[id], span, scale, (v) =>
      project(v, db.saturn.pos, scale, 0, 0),
    )
    return { show, hidden: counts.get('saturn') ?? 0 }
  }
  assert.equal(visible('solar', 102 * AU).hidden, 7)
  const close = visible(group.id, focusSpan(group, db))
  assert.equal(close.hidden, 0)
  for (const id of group.children!) assert.ok(close.show.has(id))
  assert.ok(visible('titan', 102 * AU).show.has('titan'))
  assert.ok(!visible('solar', 102 * AU).show.has('titan'))
})
test('ring gaps and outer boundary survive radial sampling', () => {
  const profile = ringProfile()
  const alpha = (r: number) =>
    profile[4 * Math.floor((r / (saturnRadius * ringExtent)) * profileWidth) + 3]
  assert.ok(alpha(110000) > alpha(120000) && alpha(125000) > alpha(120000))
  assert.equal(alpha(133600), 0)
  assert.equal(opacity(136500), 0)
  assert.ok(alpha(140100) > 0)
  assert.equal(alpha(141000), 0)
})
test('procedural maps are stable and lighting points toward the projected Sun', () => {
  const map = surfacePixels('io', db.io.color)
  assert.deepEqual(map, surfacePixels('io', db.io.color))
  assert.notDeepEqual(map, surfacePixels('europa', db.europa.color))
  assert.ok(lighting([0, 5])[1] < 0)
  assert.ok(lighting([-1, 0])[0] < 0)
  assert.ok(lighting([0, 0]).every(Number.isFinite))
})
test('GPU reuses still frames and evicts old maps, with a separate ring texture', () => {
  let uploads = 0,
    deleted = 0,
    draws = 0
  const gl = new Proxy(
    {
      createProgram: () => ({}),
      createShader: () => ({}),
      createTexture: () => ({}),
      getShaderParameter: () => true,
      getProgramParameter: () => true,
      getParameter: () => 4096,
      texImage2D: () => uploads++,
      deleteTexture: () => deleted++,
      drawArrays: () => draws++,
    },
    { get: (o, k) => Reflect.get(o, k) ?? (() => {}) },
  )
  Object.assign(globalThis, {
    window: {},
    Image: class {
      complete = true
      naturalWidth = 512
    },
    document: { createElement: () => ({ getContext: () => gl, addEventListener() {} }) },
  })
  const draw = createSphere(),
    light: Vec3 = [0, 1, 0.34]
  for (let n = 0; n < 3; n++) assert.equal(draw('saturn', 400, 0, light)?.extent, ringExtent)
  assert.equal(draws, 1)
  assert.equal(uploads, 2)
  for (const id of ['earth', 'mars', 'mercury', 'neptune', 'venus', 'saturn']) draw(id, 400, 0.5, light)
  assert.equal(draws, 7)
  assert.equal(uploads, 10)
  assert.equal(deleted, 3)
  assert.equal(images.size, 6)
})

test('software rendering updates sunlight without replacing a moving planet’s canvas or pixel buffer', () => {
  const frames: Uint8ClampedArray[] = []
  const ctx = {
    drawImage() {},
    getImageData: () => ({ data: new Uint8ClampedArray([160, 160, 160, 255]) }),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (image: ImageData) => frames.push(image.data),
  }
  images.clear()
  Object.assign(globalThis, {
    window: {},
    Image: class {
      complete = true
      naturalWidth = 1
      width = 1
      height = 1
    },
    document: {
      createElement: () => ({
        addEventListener() {},
        getContext: (type: string) => (type === '2d' ? ctx : null),
      }),
    },
  })
  const draw = createSphere()
  const first = draw('mars', 48, 0, [0, 0, 1])!
  const center = 4 * (24 * 48 + 24)
  const day = frames[0][center]
  const second = draw('mars', 48, 0, [0, 0, -1])!
  assert.equal(first.canvas, second.canvas)
  assert.equal(frames[0], frames[1])
  assert.ok(frames[1][center] < day)
  draw('mars', 48, 0, [0, 0, -1])
  assert.equal(frames.length, 2)
  draw('mars', 96, 0, [0, 0, -1])
  assert.equal(frames[2].length, 96 * 96 * 4)
  // The uniform test texture makes the exact pre-interpolation response
  // easy to evaluate, including lighting close to the terminator.
  draw('mars', 96, 0, [1, 0, 0])
  for (let i = 0; i < 96; i++) {
    const x = (2 * i + 1) / 96 - 1,
      y = 1 - 97 / 96
    const z = Math.sqrt(1 - x * x - y * y)
    const diffuse = 0.055 + Math.pow(Math.max(0, x), 0.56) * 1.08
    const haze = Math.pow(1 - z, 3) * Math.max(0.05, Math.min(1, x + 0.42)) + 0.04 * Math.max(0, x)
    const expected = Math.min(255, Math.round(160 * diffuse + haze * 0.46 * 300))
    assert.ok(Math.abs(frames[3][4 * (48 * 96 + i)] - expected) <= 1)
  }
  images.clear()
})

test('globe creates WebGL lazily, switches to software on loss and restores the same view', () => {
  const canvas = new EventTarget()
  let programs = 0,
    draws = 0,
    uploads = 0,
    software = 0
  const gl = new Proxy(
    {
      createProgram() {
        programs++
        return {}
      },
      createShader: () => ({}),
      createTexture: () => ({}),
      getShaderParameter: () => true,
      getProgramParameter: () => true,
      getParameter: () => 4096,
      texImage2D() {
        uploads++
      },
      drawArrays() {
        draws++
      },
    },
    { get: (o, key) => Reflect.get(o, key) ?? (() => {}) },
  )
  const ctx = {
    drawImage() {},
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {
      software++
    },
  }
  let first = true
  Object.assign(globalThis, {
    window: {},
    Image: class {
      complete = true
      naturalWidth = 1
      width = 1
      height = 1
    },
    document: {
      createElement: () => {
        const node = first ? canvas : new EventTarget()
        first = false
        return Object.assign(node, { getContext: (k: string) => (k === '2d' ? ctx : gl) })
      },
    },
  })
  images.clear()
  const sphere = createSphere()
  const draw = () => sphere('earth', 48, 0, [0, 0, 1])
  assert.equal(programs, 0)
  draw()
  draw()
  assert.deepEqual([programs, draws, uploads], [1, 1, 3])
  const loss = new Event('webglcontextlost', { cancelable: true })
  canvas.dispatchEvent(loss)
  assert.ok(loss.defaultPrevented)
  assert.ok(draw())
  assert.deepEqual([software, draws], [1, 1])
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  assert.ok(draw())
  assert.deepEqual([programs, draws, uploads], [2, 2, 6])
  images.clear()
})
