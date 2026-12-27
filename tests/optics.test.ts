import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { appearance, createEffects } from '../src/render/effects.js'
import { focusSpan } from '../src/atlas/camera.js'
import {
  shadowRatio,
  lensTable,
  lensExtent,
  lensWidth,
  lensHeight,
  noiseTable,
} from '../src/render/optics.js'
import { details } from './card.js'

const db = catalog()
test('the lens captures subcritical rays and recovers the outer turning radius', () => {
  const lut = lensTable()
  const stride = lensHeight - 1
  assert.equal(lut.length, lensWidth * lensHeight * 4)
  function path(b: number) {
    const x = Math.round((b * (lensWidth - 1)) / lensExtent)
    const values = []
    for (let j = 0; j < lensHeight * 2; j++) {
      const k = 4 * ((j % lensHeight) * lensWidth + x) + (j >= lensHeight ? 2 : 0)
      values.push((lut[k] * 256 + lut[k + 1]) / 65535)
    }
    assert.equal(values[stride], values[stride + 1])
    return values
  }
  assert.equal(path(shadowRatio - 0.05).at(-1), 1)
  assert.equal(path(shadowRatio + 0.2).at(-1), 0)
  for (const b of [3, 4, 6, 9, 14]) {
    const u = Math.max(...path(b))
    // The radial velocity vanishes at 1/b² = u²(1-u).
    assert.ok(Math.abs(1 / (u * Math.sqrt(1 - u)) - b) < 0.012)
  }
})
test('the atmospheric texture is deterministic and its slices meet continuously', () => {
  const t = noiseTable()
  assert.deepEqual(t, noiseTable())
  for (let i = 0; i < 65536; i += 149) {
    const next = ((Math.floor(i / 256) + 79) % 256) * 256 + ((i + 37) % 256)
    assert.equal(t[4 * i + 1], t[4 * next])
  }
})
test('black hole cards and camera use the same physical scale as the shader', () => {
  for (const id of ['sgr', 'm87star']) {
    assert.equal(focusSpan(db[id], db), db[id].d * lensExtent)
    const card = details(db[id], db, 0)
    assert.match(card, /Shadow Ø/)
    assert.match(card, /EHT Collaboration/)
    assert.match(card, id === 'sgr' ? /eso2208-eht-mwa.jpg/ : /eso1907a.jpg/)
    assert.match(details(db[id], db, 1), /Ø тени/)
  }
})
test('galaxy, nebula and stellar presets preserve catalogue distinctions', () => {
  for (const o of Object.values(db)) {
    const view = appearance(o)
    if (!view) continue
    assert.deepEqual(view, appearance(o))
    for (const [key, param] of Object.entries(view)) {
      if (key === 'mode') continue
      for (const value of [param].flat()) assert.ok(Number.isFinite(value), o.id)
    }
  }
  assert.notDeepEqual(appearance(db.sun)!.tint, appearance(db.sirius)!.tint)
  assert.notEqual(appearance(db.milky)!.shape, appearance(db.m87)!.shape)
  assert.notEqual(appearance(db.orion)!.shape, appearance(db['messier-57'])!.shape)
  assert.equal(appearance(db.ton)!.quasar, 1)
  assert.equal(appearance(db.sgr)!.quasar, 0)
})
test('effects initialise on demand, reuse stills, throttle live frames and recover after context loss', () => {
  let contexts = 0,
    frames = 0,
    uploads = 0
  const events: Record<string, (event?: { preventDefault: () => void }) => void> = {}
  const gl = new Proxy(
    {
      createProgram: () => ({}),
      createShader: () => ({}),
      getShaderParameter: () => true,
      getProgramParameter: () => true,
      isContextLost: () => false,
      drawArrays: () => frames++,
      texImage2D: () => uploads++,
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  )
  Object.assign(globalThis, {
    document: {
      createElement: () => ({
        addEventListener: (k: string, f: () => void) => {
          events[k] = f
        },
        getContext: (mode: string) => {
          if (mode === 'webgl') {
            contexts++
            return gl
          }
          return { drawImage: () => {} }
        },
      }),
    },
  })
  const effects = createEffects()
  assert.equal(contexts, 0)
  const first = effects(db.orion, 450, 0)
  assert.equal(first, effects(db.orion, 1000, 12))
  assert.equal(frames, 1)
  assert.equal(uploads, 1)
  effects(db.sgr, 600, 0)
  effects(db.sgr, 600, 0.01)
  assert.equal(frames, 2)
  effects(db.sgr, 600, 0.08)
  assert.equal(frames, 3)
  assert.equal(uploads, 2)
  events.webglcontextlost({ preventDefault() {} })
  assert.equal(effects(db.sun, 800, 3), undefined)
  events.webglcontextrestored()
  assert.ok(effects(db.sun, 800, 3))
  assert.equal(contexts, 2)
  const count = frames
  effects(db.orion, 450, 0, true)
  effects(db.orion, 450, 0.04, true)
  assert.equal(frames, count + 1)
  effects(db.orion, 450, 0.12, true)
  assert.equal(frames, count + 2)
  assert.equal(first, effects(db.orion, 450, 1))
})

test('each nebula has an individual palette and the Eagle uses warm gold and blue-green gas', () => {
  const clouds = Object.values(db)
    .filter((o) => o.type === 'nebula')
    .map((o) => appearance(o)!)
  assert.equal(new Set(clouds.map((o) => JSON.stringify([o.tint, o.diffuse]))).size, clouds.length)
  const eagle = appearance(db['messier-16'])!
  const [r, g, b] = eagle.tint!
  assert.ok(r > g && g > 0.6 && b < 0.25)
  assert.ok(eagle.diffuse![2] > eagle.diffuse![0])
  assert.notEqual(eagle.shape, appearance(db['messier-20'])!.shape)
})
