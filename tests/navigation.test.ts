import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { renderer } from '../src/render/render.js'
import { createJourney } from '../src/atlas/journey.js'
import { details } from './card.js'

test('scroll, focus stack, ruler, language, shortcuts and final panel', async () => {
  let url = ''
  const noop = () => {}
  const labels = new Set<string>()
  const brush = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
      }),
      clearRect: () => labels.clear(),
      fillText: (name: string) => labels.add(name),
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      measureText: (s: string) => ({ width: s.length * 7 }),
    },
    { get: (obj, k) => Reflect.get(obj, k) ?? noop },
  )
  const node = () => ({
    style: {},
    addEventListener: noop,
    getContext: (mode: string) => (mode === '2d' ? brush : null),
  })
  Object.assign(globalThis, {
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 1,
    Image: class {},
    window: { addEventListener: noop, removeEventListener: noop },
    document: { querySelector: node, createElement: node },
    history: {
      replaceState: (_a: null, _b: string, value: string) => {
        url = value
      },
    },
    location: { hash: '', pathname: '/', search: '' },
    localStorage: { getItem: noop, setItem: noop },
    matchMedia: () => ({ matches: false }),
  })
  const db = catalog(),
    journey = createJourney(db, renderer(db))
  const state = journey.snapshot,
    visit = journey.visit
  let now = performance.now()
  let frame = journey.draw(now, 370, 900)!
  const run = (n = 24) => {
    while (n--) frame = journey.draw((now += 70), 370, 900)!
  }
  const slider = () => Math.round(frame.p * 10000)
  const name = () => db[state().id].names[state().lang]
  const article = () => details(db[state().panel!], db, state().lang)
  const key = (key: string) =>
    journey.keydown({
      key,
      code: key,
      metaKey: false,
      altKey: false,
      ctrlKey: false,
      repeat: false,
      preventDefault: noop,
    })
  run()
  assert.match(name(), /Earth/)
  journey.scrub(0.03)
  run()
  assert.equal(slider(), 300)
  journey.seek(3200 / 10000)
  run()
  assert.match(name(), /The Solar System/)
  journey.title()
  run()
  assert.match(article(), /data-object="jupiter"/)
  visit('jupiter')
  run()
  assert.match(article(), /data-object="galilean"/)
  visit('galilean')
  run()
  visit('europa')
  run()
  assert.equal(url, '/#europa')
  key('Backspace')
  run()
  assert.equal(url, '/#galilean')
  key('Delete')
  run()
  assert.equal(url, '/#jupiter')
  journey.home()
  run()
  assert.equal(url, '/')
  assert.equal(slider(), 3200)
  journey.tool(!state().measuring)
  journey.title()
  journey.tool(!state().measuring)
  journey.seek(5900 / 10000)
  run()
  location.hash = '#hip-30438'
  await journey.deepLink()
  run()
  assert.equal(url, '/#hip-30438')
  assert.match(article(), /Canopus/)
  assert.match(article(), /Nearby in this catalogue/)
  visit('hip-30932')
  run()
  assert.equal(url, '/#hip-30932')
  key('Delete')
  run()
  assert.equal(url, '/#hip-30438')
  location.hash = '#messier-57'
  await journey.deepLink()
  run()
  assert.match(article(), /M57/)
  assert.match(article(), /DSS2/)
  visit('virgo')
  run()
  assert.equal([...labels].filter((name) => /^M(essier )?\d+$/.test(name)).length, 16)
  assert.equal(url, '/#virgo')
  visit('m87')
  run()
  visit('m87star')
  run()
  assert.match(article(), /Shadow Ø/)
  key('Backspace')
  run()
  assert.equal(url, '/#m87')
  visit('ton')
  run()
  assert.equal(frame.hidden, true)
  visit('milky')
  run(40)
  assert.match(article(), /data-object="sgr"/)
  const centre = () => journey.click(535, 429)
  centre()
  run(4)
  assert.equal(url, '/#sgr')
  assert.match(article(), /Sagittarius A\*/)
  key('Backspace')
  run(40)
  assert.equal(url, '/#milky')
  centre()
  run(40)
  const normalScale = frame.value
  journey.scrub(0.06)
  run()
  assert.notEqual(frame.value, normalScale)
  journey.close()
  run()
  assert.equal(url, '/#sgr')
  assert.equal(!state().panel, true)
  const zoomedScale = frame.value
  visit('m87star')
  run(5)
  key('Delete')
  run(40)
  assert.equal(url, '/#sgr')
  assert.equal(!state().panel, true)
  assert.equal(frame.value, zoomedScale)
  journey.back()
  run(40)
  assert.equal(url, '/#milky')
  visit('sgr')
  run(6)
  key('Home')
  run(40)
  assert.equal(url, '/')
  assert.equal(slider(), 5900)
  location.hash = '#sgr'
  await journey.deepLink()
  run(40)
  assert.equal(url, '/#sgr')
  assert.equal(frame.value, normalScale)
  assert.match(article(), /EHT Collaboration/)
  visit('sun')
  run()
  assert.equal(frame.hidden, false)
  journey.home()
  run()
  assert.equal(slider(), 5900)
  journey.seek(3200 / 10000)
  run()
  journey.language()
  journey.hypotheses()
  run()
  assert.match(name(), /Солнечная система/)
  journey.seek(10000 / 10000)
  run()
  assert.equal(!state().end, false)
  journey.visit('cmb', true)
  run()
  assert.match(article(), /Реликтовое/)
  key('Escape')
  assert.equal(!state().panel, true)
  journey.play(true)
  run()
  assert.ok(slider() < 1000)
  journey.dispose()
})
