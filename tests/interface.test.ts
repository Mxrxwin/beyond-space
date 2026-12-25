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
