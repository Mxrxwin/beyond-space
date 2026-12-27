import { project } from '../src/atlas/camera.js'
import { orbitalRates, defaultRateIndex } from '../src/atlas/clock.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { catalog } from '../src/atlas/catalog.js'
import { createJourney } from '../src/atlas/journey.js'
import type { PaintState } from '../src/atlas/types.js'
import { App } from '../src/ui/App.js'

function setup(reduce = false, hit: (x: number, y: number) => string | undefined = () => undefined) {
  Object.assign(globalThis, {
    location: { pathname: '/', search: '', hash: '' },
    history: { replaceState() {} },
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: reduce }),
  })
  const frames: PaintState[] = []
  const journey = createJourney(catalog(), {
    hit,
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
  journey.seek(0.68)
  for (let i = 0; i < 60; i++) tick()
  frames.length = 0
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

test('ruler presets track the pair, preserve the focal object and restore navigation without starting the clock', () => {
  const { journey, tick, frames, markup } = setup(true)
  journey.visit('jupiter')
  journey.visit('europa')
  journey.toggleOrbits()
  journey.tool(true)
  tick()
  const original = frames.at(-1)!
  assert.equal(markup().match(/data-pair=/g)?.length, 2)
  assert.match(markup(), /data-pair="moon"/)
  assert.match(markup(), /data-pair="sun"/)
  journey.measurePair('earth', 'moon')
  tick()
  const { db, framed } = journey.snapshot()
  assert.equal(framed, true)
  assert.equal(journey.snapshot().focus, 'europa')
  assert.equal(frames.at(-1)!.focus, null)
  assert.ok(frames.at(-1)!.shift > 0)
  assert.deepEqual(
    frames.at(-1)!.origin,
    db.earth.pos.map((x, i) => (x + db.moon.pos[i]) / 2),
  )
  assert.match(markup(), /Earth ↔ Moon/)
  assert.match(markup(), /Light time/)
  assert.doesNotMatch(markup(), /Round trip/)
  assert.match(markup(), /On map · 2D/)
  assert.match(markup(), /3D distance/)
  assert.match(markup(), /Diameters/)
  assert.match(markup(), /3[.]667/)
  journey.framePair(false)
  tick()
  assert.equal(frames.at(-1)!.span, original.span)
  assert.equal(frames.at(-1)!.verticalOffset, 0)
  assert.deepEqual(frames.at(-1)!.origin, original.origin)
  assert.deepEqual(journey.snapshot().measure, ['earth', 'moon'])
  journey.framePair(true)
  journey.tool(false)
  tick()
  assert.equal(journey.snapshot().orbitRunning, false)
  assert.equal(journey.snapshot().framed, false)
  assert.deepEqual(journey.snapshot().measure, [])
  journey.back()
  assert.equal(journey.snapshot().focus, 'jupiter')
  journey.dispose()
})

test('ruler updates live, covers both languages and skips light time at unmodelled scales', () => {
  const { journey, tick, markup, frames } = setup(true)
  journey.tool(true)
  journey.measurePair('earth', 'mars')
  const initial = tick()
  const start = frames.at(-1)!.origin
  assert.equal(initial.hidden, false)
  for (let n = 0; n < 6; n++) tick()
  assert.notDeepEqual(frames.at(-1)!.origin, start)
  journey.language()
  assert.match(markup(), /Земля ↔ Марс/)
  assert.match(markup(), /Свет в пути/)
  assert.doesNotMatch(markup(), /Туда и обратно/)
  assert.match(markup(), /Диаметры/)
  assert.match(markup(), /На карте · 2D/)
  journey.scrub(0.1)
  assert.equal(journey.snapshot().framed, false)
  journey.tool(true)
  journey.visit('sun')
  journey.visit('solar')
  assert.equal(journey.snapshot().framed, false)
  assert.match(markup(), /Общий центр/)
  assert.doesNotMatch(markup(), /Свет в пути/)
  journey.visit('earth')
  journey.visit('ton')
  assert.doesNotMatch(markup(), /Свет в пути/)
  journey.tool(true)
  journey.measurePair('sun', 'proxima-centauri')
  tick()
  assert.equal(journey.snapshot().framed, true)
  journey.tool(true)
  assert.equal(journey.snapshot().framed, false)
  assert.equal(journey.snapshot().measuring, true)
  journey.dispose()
})

test('the ruler separates projected and spatial distance and handles stars without fake group diameters', () => {
  const { journey, markup } = setup(true)
  journey.tool(true)
  journey.measurePair('solar', 'sirius')
  assert.match(markup(), /8\.6 ly/)
  assert.match(markup(), /3\.537 ly/)
  assert.match(markup(), /225–250 million yr/)
  assert.doesNotMatch(markup(), /diameter-track/)
  journey.measurePair('sirius', 'alpha-centauri-a')
  assert.match(markup(), /5\.3 ± 0\.3 billion yr/)
  assert.equal(markup().match(/diameter-track/g)?.length, 2)
  journey.dispose()
})

test('both presets fit beside the desktop ruler or above the phone sheet', () => {
  const { journey, frames } = setup(true)
  let now = performance.now()
  journey.tool(true)
  for (const id of ['moon', 'sun']) {
    journey.measurePair('earth', id)
    for (const [width, height] of [
      [390, 844],
      [1280, 720],
      [1920, 1080],
    ]) {
      journey.draw((now += 80), 360, height, width)
      const frame = frames.at(-1)!
      const { db } = journey.snapshot()
      const center = (width - frame.shift) / 2
      for (const name of ['earth', id]) {
        const [x, y] = project(
          db[name].pos,
          frame.origin,
          height / frame.span,
          center,
          height * 0.477 + frame.verticalOffset!,
        )
        assert.ok(x > 0 && x < width - frame.shift)
        assert.ok(y > 100 && y < (width < 680 ? height - 320 : height - 88))
      }
    }
  }
  journey.dispose()
})

test('the second distinct map click fits the pair once and respects Return until a new pair is complete', () => {
  const targets = ['solar', 'sirius', 'earth', 'moon']
  const { journey, tick, frames, markup } = setup(true, (x) => targets[x])
  journey.tool(true)
  tick()
  const previous = frames.at(-1)!
  const pick = (index: number) => {
    journey.click(index, 0)
    tick()
    return journey.snapshot()
  }
  assert.equal(pick(0).framed, false)
  assert.deepEqual(pick(0).measure, ['solar'])
  assert.equal(frames.at(-1)!.span, previous.span)
  const pair = pick(1)
  assert.equal(pair.framed, true)
  assert.deepEqual(pair.measure, ['solar', 'sirius'])
  assert.deepEqual(
    frames.at(-1)!.origin,
    pair.db.sirius.pos.map((v) => v / 2),
  )
  assert.match(markup(), /id="measure-fit" aria-pressed="true"/)
  journey.framePair(false)
  for (let i = 0; i < 10; i++) tick()
  assert.equal(journey.snapshot().framed, false)
  assert.deepEqual(journey.snapshot().measure, pair.measure)
  assert.equal(frames.at(-1)!.span, previous.span)
  assert.equal(pick(2).framed, false)
  assert.equal(pick(3).framed, true)
  assert.deepEqual(journey.snapshot().measure, ['earth', 'moon'])
  assert.equal(journey.snapshot().orbitRunning, true)
  journey.tool(false)
  tick()
  assert.equal(frames.at(-1)!.span, previous.span)
  journey.dispose()
})

test('search destinations use focus history, keep orbital pause and support HIP ruler endpoints', async () => {
  const { journey, tick, frames, markup } = setup(true)
  assert.match(markup(), /id="search".*Search objects/)
  journey.toggleOrbits()
  journey.visit('jupiter')
  const survey = await journey.loadSurvey()
  assert.ok(survey)
  assert.equal(journey.snapshot().db['hip-30438'], undefined)
  journey.visit('hip-30438')
  tick()
  assert.equal(journey.snapshot().focus, 'hip-30438')
  assert.match(markup(), /Canopus/)
  journey.visit('cmb')
  assert.equal(tick().hidden, true)
  assert.equal(frames.at(-1)?.p, 1)
  assert.equal(journey.snapshot().end, true)
  journey.back()
  assert.equal(journey.snapshot().focus, 'hip-30438')
  journey.back()
  assert.equal(journey.snapshot().focus, 'jupiter')
  journey.tool(true)
  journey.visit('earth')
  journey.visit('hip-30438')
  tick()
  assert.deepEqual(journey.snapshot().measure, ['earth', 'hip-30438'])
  assert.equal(journey.snapshot().framed, true)
  assert.equal(journey.snapshot().orbitRunning, false)
  journey.dispose()
})

test('pinching scales the main journey and a focused globe while preserving history and orbital pause', () => {
  const { journey, frames, tick } = setup(true)
  journey.toggleOrbits()
  journey.seek(0.21)
  tick()
  const initial = frames.at(-1)!.span
  journey.pinch(2)
  const saved = tick().p
  assert.ok(Math.abs(frames.at(-1)!.span / initial - 2) < 1e-8)
  journey.visit('saturn')
  tick()
  const local = frames.at(-1)!.span
  journey.pinch(1.6)
  journey.pinch(NaN)
  tick()
  assert.ok(Math.abs(frames.at(-1)!.span / local - 1.6) < 1e-8)
  assert.equal(journey.snapshot().panel, 'saturn')
  journey.back()
  assert.equal(tick().p, saved)
  assert.ok(Math.abs(frames.at(-1)!.span / initial - 2) < 1e-8)
  assert.equal(journey.snapshot().orbitRunning, false)
  journey.dispose()
})

test('portrait globes fit above the resting sheet and the scale follows the camera after rotation', () => {
  const { journey, frames, markup } = setup(true)
  let now = performance.now()
  const { db } = journey.snapshot()
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [600, 800],
  ]) {
    journey.home()
    journey.draw((now += 50), w, h, w)
    assert.ok((db.earth.d * h) / frames.at(-1)!.span < w)
    journey.visit('jupiter')
    const result = journey.draw((now += 50), w, h, w)!
    const frame = frames.at(-1)!
    const y = h * 0.477 + frame.verticalOffset!
    const r = (db.jupiter.d * h) / (2 * frame.span)
    assert.equal(frame.shift, 0)
    assert.ok(r * 2 < w && y - r > 140 && y + r < h * 0.56)
    assert.ok(Math.abs((result.width * frame.span) / h - result.value) < 1e-5)
    assert.match(markup(), /id="sheet-grip".*aria-expanded="false"/)
    journey.draw((now += 50), 360, 768, 1024)
    assert.equal(frames.at(-1)!.verticalOffset, 0)
    assert.equal(frames.at(-1)!.shift, 360)
  }
  journey.dispose()
})

test('mobile Fit both keeps both moving endpoints between the toolbar and the ruler sheet', () => {
  const { journey, frames } = setup(true)
  journey.setRate(4)
  journey.tool(true)
  journey.measurePair('earth', 'moon')
  const { db } = journey.snapshot()
  let now = performance.now()
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [600, 800],
  ]) {
    for (const sheet of [height / 2, 64]) {
      for (let i = 0; i < 32; i++) {
        journey.draw((now += 50), width, height, width, sheet)
        const frame = frames.at(-1)!
        for (const body of [db.earth, db.moon]) {
          const [x, y] = project(
            body.pos,
            frame.origin,
            height / frame.span,
            width / 2,
            height * 0.477 + frame.verticalOffset!,
          )
          assert.ok(x > 12 && x < width - 12)
          assert.ok(y > 112 && y < height - sheet - 12)
        }
      }
    }
  }
  journey.dispose()
})

test('a redirected flight keeps the source scene, and the CMB fades at the end of the actual zoom', () => {
  const { journey, tick, frames } = setup()
  journey.toggleOrbits()
  tick()
  journey.visit('sgr')
  for (let i = 0; i < 68; i++) tick()
  assert.equal(frames.at(-1)!.focus, 'sgr')
  journey.visit('sirius')
  for (let i = 0; i < 9; i++) tick()
  const interrupted = frames.at(-1)!
  assert.equal(interrupted.focus, 'sgr')
  journey.visit('cmb')
  tick()
  const first = frames.at(-1)!
  assert.deepEqual(first.origin, interrupted.origin)
  assert.equal(first.span, interrupted.span)
  assert.equal(first.focus, interrupted.focus)
  assert.equal(journey.snapshot().end, false)
  const start = frames.length
  for (let i = 0; i < 68; i++) tick()
  const blend = (f: PaintState) => f.focus === null && f.p > 0.94 && f.p < 0.996
  assert.ok(frames.slice(start).some(blend))
  assert.equal(journey.snapshot().end, true)
  assert.equal(frames.at(-1)!.p, 1)
  const turn = frames.length
  journey.back()
  for (let i = 0; i < 68; i++) tick()
  assert.ok(frames.slice(turn).some(blend))
  assert.equal(frames.at(-1)!.focus, 'sirius')
  assert.equal(journey.snapshot().end, false)
  journey.dispose()
})

test('the first-use hint follows the journey and stays hidden while a panel is active', () => {
  const { journey, markup, tick } = setup(true)
  const hint = (visible: boolean) =>
    assert.ok(markup().includes('id="hint" aria-hidden="' + !visible + '"'))
  hint(true)
  assert.match(markup(), /Scroll to zoom out.*Swipe up to zoom out/)
  journey.language()
  assert.match(markup(), /Прокрути вниз.*Смахни вверх/)
  journey.about()
  hint(false)
  assert.match(markup(), /aria-labelledby="card-title".*id="card-title".*Навигация.*<kbd>Пробел<\/kbd>/)
  journey.close()
  hint(true)
  journey.play(true)
  hint(false)
  journey.seek(0.1)
  tick()
  hint(false)
  journey.dispose()
})

test('the ruler offers a localized search action for each missing endpoint only', () => {
  const { journey, markup } = setup(true)
  journey.tool(true)
  assert.match(markup(), /class="measure-search" aria-haspopup="dialog".*Find first object/)
  journey.visit('earth')
  assert.match(markup(), /Find second object/)
  journey.language()
  assert.match(markup(), /Найти второй объект/)
  journey.visit('moon')
  assert.doesNotMatch(markup(), /class="measure-search"/)
  assert.match(markup(), /Земля ↔ Луна/)
  journey.tool(true)
  assert.match(markup(), /Найти первый объект/)
  journey.dispose()
})

test('remote searches fade between close-ups without a wide detour or a blank middle pan', () => {
  const { journey, tick, frames } = setup()
  journey.toggleOrbits()
  tick()
  const db = journey.snapshot().db
  journey.visit('sgr')
  for (let i = 0; i < 32; i++) tick()
  assert.equal(frames.at(-1)!.focus, 'sgr')
  assert.equal(frames.at(-1)!.opacity, 1)
  assert.ok(frames.some((f) => f.opacity! < 0.02))
  assert.equal(new Set(frames.map((f) => f.span)).size, 2)
  for (const frame of frames) assert.ok(frame.origin === db.earth.pos || frame.origin === db.sgr.pos)
  journey.back()
  for (let i = 0; i < 7; i++) tick()
  const last = frames.at(-1)!
  journey.visit('sirius')
  tick()
  assert.deepEqual(frames.at(-1)!.origin, last.origin)
  assert.equal(frames.at(-1)!.opacity, last.opacity)
  journey.dispose()
})

test('opening the drawer keeps the projected target on a straight path to its final position', () => {
  const { journey, tick, frames } = setup()
  journey.toggleOrbits()
  journey.seek(0.53)
  for (let i = 0; i < 60; i++) tick()
  const star = journey.snapshot().db.sirius
  frames.length = 0
  journey.visit('sirius')
  for (let i = 0; i < 60; i++) tick()
  let last = Infinity
  for (const f of frames) {
    const [x, y] = project(star.pos, f.origin, 900 / f.span, (1440 - f.shift) / 2, 900 * 0.477)
    const delta = Math.hypot(x - 504, y - 900 * 0.477)
    assert.ok(delta <= last + 0.0001)
    assert.equal(f.opacity, 1)
    last = delta
  }
  assert.equal(last, 0)
  journey.dispose()
})

test('ruler compares temperatures with their levels and skips comparisons without data', () => {
  const { journey, markup } = setup(true)
  journey.tool(true)
  journey.measurePair('earth', 'mars')
  assert.match(markup(), /Earth ↔ Mars · model/)
  assert.match(markup(), /Mean temperature.*Δ ≈ 80 °C.*15 °C.*−65 °C/)
  assert.match(markup(), /12,742 km/)
  journey.language()
  journey.measurePair('neptune', 'earth')
  assert.match(markup(), /Средняя температура.*атмосфера, ≈ 1 бар.*−200 °C.*поверхность/)
  journey.measurePair('sun', 'earth')
  assert.doesNotMatch(markup(), /Средняя температура/)
  journey.dispose()
})

test('all-sky views cannot be measured as points at the Sun', () => {
  const { journey } = setup(true)
  journey.tool(true)
  journey.visit('cmb')
  journey.measurePair('web', 'earth')
  assert.deepEqual(journey.snapshot().measure, [])
  journey.visit('earth')
  journey.visit('web')
  assert.deepEqual(journey.snapshot().measure, ['earth'])
  journey.tool(false)
  journey.visit('cmb')
  assert.equal(journey.snapshot().focus, 'cmb')
  journey.dispose()
})

test('opening Earth stays on the journey and scrolls beyond the Moon with no history reset', () => {
  const { journey, tick, frames, markup } = setup(true, () => 'earth')
  tick()
  journey.click(720, 430)
  tick()
  assert.equal(journey.snapshot().panel, 'earth')
  assert.equal(journey.snapshot().focus, null)
  assert.match(markup(), /id="history" hidden/)
  journey.scrub(0.105)
  assert.equal(tick().p, 0.105)
  assert.equal(journey.snapshot().panel, null)
  journey.pinch(400)
  const position = tick().p
  assert.ok(frames.at(-1)!.span > 3e8)
  journey.home()
  assert.equal(tick().p, position)
  journey.dispose()
})

test('Earth is still a zoom destination when viewed from the lunar orbit', () => {
  const { journey, tick, frames } = setup(true)
  journey.seek(0.1)
  tick()
  const wide = frames.at(-1)!.span
  journey.visit('earth')
  tick()
  assert.ok(frames.at(-1)!.span < wide / 30)
  journey.back()
  assert.equal(tick().p, 0.1)
  journey.dispose()
})

test('nested Earth preserves Back and hands long zooms to the timeline at the same scale', () => {
  const { journey, tick, frames } = setup(true)
  journey.visit('jupiter')
  journey.visit('earth')
  tick()
  journey.back()
  assert.equal(journey.snapshot().focus, 'jupiter')
  journey.visit('earth')
  tick()
  const scale = frames.at(-1)!.span
  journey.pinch(88)
  tick()
  assert.equal(journey.snapshot().focus, null)
  assert.ok(Math.abs(frames.at(-1)!.span / scale - 88) < 1e-7)
  journey.dispose()
})
