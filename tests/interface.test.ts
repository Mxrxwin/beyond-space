import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { catalog } from '../src/atlas/catalog.js'
import { createJourney } from '../src/atlas/journey.js'
import type { PaintState } from '../src/atlas/types.js'
import { App } from '../src/ui/App.js'

function setup(reduce = false) {
  Object.assign(globalThis, {
    location: { pathname: '/', search: '', hash: '' },
    history: { replaceState() {} },
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: reduce }),
  })
  const frames: PaintState[] = []
  const journey = createJourney(catalog(), {
    hit: () => undefined,
    paint: (frame) => frames.push(frame),
    useSurvey() {},
    dispose() {},
  })
  let now = performance.now()
  const tick = () => journey.draw((now += 40), 432, 900)!
  const markup = () => renderToStaticMarkup(createElement(App, { journey }))
  return { journey, tick, frames, markup }
}

test('flight frames update the map without repeatedly rebuilding the React drawer', () => {
  const { journey, tick, frames } = setup()
  assert.equal(tick().state?.id, 'earth')
  journey.visit('sgr')
  assert.equal(tick().state?.panel, 'sgr')
  for (let i = 0; i < 60; i++) assert.equal(tick().state, null)
  assert.ok(new Set(frames.map((frame) => frame.span)).size > 20)
  journey.close()
  assert.equal(tick().state?.panel, null)
  assert.equal(journey.snapshot().focus, 'sgr')
  journey.dispose()
})

test('React exposes both languages, navigation, ruler and controls for a selected object', () => {
  const { journey, markup } = setup()
  assert.match(markup(), /aria-label="Measure distance"/)
  journey.visit('jupiter')
  assert.match(markup(), /data-object="galilean"/)
  journey.language()
  assert.match(markup(), /Галилеевы спутники/)
  assert.match(markup(), /aria-label="Назад"/)
  journey.tool(true)
  journey.visit('io')
  journey.visit('europa')
  assert.match(markup(), /Ио ↔ Европа/)
  assert.match(markup(), /id="drawer" inert=""/)
  journey.dispose()
})

test('reduced motion jumps directly to the target and freezes shader time', () => {
  const { journey, tick, frames } = setup(true)
  journey.visit('sgr')
  tick()
  tick()
  assert.equal(frames[0].shift, 432)
  assert.deepEqual(frames[0].origin, journey.snapshot().db.sgr.pos)
  assert.ok(frames.every((frame) => frame.reduce && frame.time === 0))
  journey.dispose()
})

test('exoplanet visits preserve history and hide the scale only for unknown radii', () => {
  const { journey, tick, markup } = setup(true)
  journey.visit('exoplanets')
  journey.visit('proxima-system')
  assert.equal(tick().hidden, false)
  journey.visit('proxima-b')
  assert.equal(tick().hidden, true)
  assert.match(markup(), /Radius unknown/)
  journey.back()
  assert.equal(tick().hidden, false)
  assert.equal(journey.snapshot().focus, 'proxima-system')
  journey.back()
  assert.equal(journey.snapshot().focus, 'exoplanets')
  journey.visit('trappist-1-e')
  assert.equal(tick().hidden, false)
  journey.tool(true)
  journey.visit('trappist-1-e')
  journey.visit('trappist-1-f')
  assert.match(markup(), /TRAPPIST-1 e ↔ TRAPPIST-1 f .*model/)
  journey.dispose()
})

test('orbital playback respects rate, avoids React updates per frame and pauses on navigation', () => {
  const { journey, tick, frames, markup } = setup(true)
  journey.visit('earth-moon')
  tick()
  const { db } = journey.snapshot()
  const moon = db.moon.pos
  assert.match(markup(), /Play orbits/)
  journey.setRate(3)
  journey.orbitControl('play')
  tick()
  assert.match(markup(), /Pause orbits/)
  const t = journey.snapshot().orbitDays
  for (let i = 0; i < 25; i++) assert.equal(tick().state, null)
  assert.ok(Math.abs(journey.snapshot().orbitDays - t - 2) < 1e-9)
  assert.equal(frames.at(-1)!.time, 0)
  assert.deepEqual(frames.at(-1)!.origin, db.earth.pos)
  assert.notDeepEqual(db.moon.pos, moon)
  journey.visit('moon')
  const paused = journey.snapshot().orbitDays
  tick()
  assert.equal(journey.snapshot().orbitRunning, false)
  assert.equal(journey.snapshot().orbitDays, paused)
  assert.match(markup(), /time-offset/)
  journey.back()
  assert.equal(journey.snapshot().rateIndex, 3)
  journey.orbitControl('reset')
  assert.deepEqual(db.moon.pos, moon)
  journey.dispose()
})

test('orbit controls and travel autoplay never run together, with reversible manual steps', () => {
  const { journey, tick, markup } = setup(true)
  journey.visit('inner', true)
  journey.orbitControl('back')
  tick()
  assert.equal(journey.snapshot().focus, 'inner')
  assert.equal(journey.snapshot().orbitDays, -7)
  journey.orbitControl('forward')
  assert.equal(journey.snapshot().orbitDays, 0)
  journey.language()
  assert.match(markup(), /Время модели/)
  journey.orbitControl('play')
  tick()
  journey.close()
  assert.equal(journey.snapshot().orbitRunning, false)
  journey.title()
  journey.orbitControl('play')
  journey.tool(true)
  assert.equal(journey.snapshot().orbitRunning, false)
  journey.tool(false)
  journey.title()
  journey.orbitControl('play')
  journey.play(true)
  assert.equal(journey.snapshot().orbitRunning, false)
  assert.equal(journey.snapshot().playing, true)
  journey.reset()
  assert.equal(journey.snapshot().orbitDays, 0)
  journey.dispose()
})

test('returning to the same Solar System card pauses time before Earth tracking resumes', () => {
  const { journey, tick } = setup(true)
  journey.visit('solar', true)
  tick()
  journey.orbitControl('play')
  tick()
  const time = journey.snapshot().orbitDays
  assert.equal(journey.snapshot().focus, 'solar')
  journey.back()
  tick()
  assert.equal(journey.snapshot().focus, null)
  assert.equal(journey.snapshot().panel, 'solar')
  assert.equal(journey.snapshot().orbitRunning, false)
  assert.equal(journey.snapshot().orbitDays, time)
  journey.dispose()
})
