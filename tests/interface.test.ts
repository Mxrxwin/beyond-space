import { orbitalRates, defaultRateIndex } from '../src/atlas/clock.js'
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

test('the global clock runs at 6h/s on launch without a card or per-frame React updates', () => {
  const { journey, tick, frames, markup } = setup(true)
  assert.equal(journey.snapshot().orbitRunning, true)
  assert.equal(journey.snapshot().rateIndex, defaultRateIndex)
  assert.match(markup(), /<nav>.*id="orbit-play".*6h\/s/)
  tick()
  const t = journey.snapshot().orbitDays
  for (let i = 0; i < 25; i++) assert.equal(tick().state, null)
  assert.ok(Math.abs(journey.snapshot().orbitDays - t - 0.25) < 1e-9)
  assert.equal(frames.at(-1)!.time, 0)
  assert.deepEqual(frames.at(-1)!.origin, journey.snapshot().db.earth.pos)
  journey.dispose()
})

test('one speed survives every navigation mode, and no card contains playback controls', () => {
  const { journey, tick, markup } = setup(true)
  const index = orbitalRates.indexOf(7)
  journey.setRate(index)
  tick() // Establish the first frame timestamp.
  for (const id of [
    'solar',
    'inner',
    'earth-moon',
    'neptune-moons',
    'trappist-1-system',
    'proxima-b',
    'sgr',
  ]) {
    journey.visit(id)
    const t = journey.snapshot().orbitDays
    tick()
    assert.ok(Math.abs(journey.snapshot().orbitDays - t - 0.28) < 1e-8)
    assert.equal(journey.snapshot().rateIndex, index)
    const html = markup()
    assert.equal(html.match(/id="orbit-clock"/g)?.length, 1)
    assert.doesNotMatch(
      html.slice(html.indexOf('<article')),
      /orbit-clock|orbit-play|orbit-rate|Model time/,
    )
  }
  journey.back()
  journey.home()
  journey.tool(true)
  journey.play(true)
  assert.equal(journey.snapshot().orbitRunning, true)
  assert.equal(journey.snapshot().rateIndex, index)
  journey.dispose()
})

test('pause freezes positions, removes trails immediately, and persists when changing speed or view', () => {
  const { journey, tick, frames, markup } = setup(true)
  journey.visit('galilean')
  tick()
  tick()
  const { orbitDays, db } = journey.snapshot()
  const initial = db.europa.pos
  assert.ok(orbitDays > 0)
  journey.toggleOrbits()
  tick()
  assert.equal(frames.at(-1)!.orbitDays, undefined)
  assert.match(markup(), /Resume orbits/)
  journey.close()
  journey.setRate(orbitalRates.indexOf(1))
  journey.visit('europa')
  journey.back()
  journey.home()
  tick()
  assert.equal(db.europa.pos, initial)
  assert.equal(journey.snapshot().orbitDays, orbitDays)
  assert.equal(frames.at(-1)!.orbitDays, undefined)
  journey.toggleOrbits()
  tick()
  assert.ok(Math.abs(frames.at(-1)!.orbitDays! - orbitDays - 0.04) < 1e-9)
  assert.notDeepEqual(db.europa.pos, initial)
  journey.dispose()
})

test('the speed picker has no elapsed time or step controls, and the clock suspends in background tabs', () => {
  const { journey, tick, markup } = setup(true)
  const html = markup()
  assert.doesNotMatch(html, /orbit-(elapsed|back|forward|reset)/)
  assert.equal(html.match(/role="option"/g)?.length, 5)
  assert.match(html, /id="orbit-expand".*aria-controls="orbit-wheel"/)
  assert.match(html, /role="listbox".*aria-activedescendant="rate-1"/)
  assert.equal(html.match(/aria-selected="true"/g)?.length, 1)
  journey.setRate(999)
  assert.equal(journey.snapshot().rateIndex, defaultRateIndex)
  journey.language()
  assert.match(markup(), /ПКМ для выбора скорости/)
  journey.suspendOrbits(true)
  tick()
  tick()
  assert.equal(journey.snapshot().orbitDays, 0)
  journey.suspendOrbits(false)
  tick()
  assert.ok(journey.snapshot().orbitDays > 0)
  journey.toggleOrbits()
  journey.reset()
  tick()
  assert.equal(journey.snapshot().orbitDays, 0)
  assert.equal(journey.snapshot().orbitRunning, false)
  journey.dispose()
})
