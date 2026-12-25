// Simulate input and the animation clock without a browser or GPU.
// This exercises state transitions, not the appearance of the canvas.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('scroll, focus stack, ruler, language, shortcuts and final panel', async () => {
  const elements = new Map(),
    noop = () => {}
  let frame,
    now = performance.now(),
    url = ''
  const labels = new Set()
  const brush = new Proxy(
    {
      clearRect: () => labels.clear(),
      fillText: (name) => labels.add(name),
      createRadialGradient: () => ({ addColorStop: noop }),
      measureText: (s) => ({ width: s.length * 7 }),
    },
    { get: (obj, k) => obj[k] || noop },
  )
  const node = () => ({
    style: { setProperty: noop },
    classList: { toggle: noop, add: noop, remove: noop },
    closest: noop,
    offsetWidth: 370,
    setAttribute(k, v) {
      this[k] = v
    },
    getContext: (type) => (type === '2d' ? brush : null),
    addEventListener(k, f) {
      this[k] = f
    },
    querySelector: (k) => elements.get(k),
  })
  for (const match of readFileSync('index.html', 'utf8').matchAll(/id="([^"]+)"/g))
    elements.set(match[1], node())
  for (const name of ['article', 'span']) elements.set(name, node())
  const el = (k) => elements.get(k)
  Object.assign(globalThis, {
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 1,
    Image: class {},
    window: { addEventListener: noop },
    document: {
      querySelector: (s) => el(s.slice(1)),
      body: node(),
      createElement: node,
      documentElement: node(),
      getElementById: el,
    },
    history: {
      replaceState: (_a, _b, value) => {
        url = value
      },
    },
    location: { hash: '', pathname: '/', search: '' },
    localStorage: { getItem: noop, setItem: noop },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (fn) => {
      frame = fn
    },
  })
  await import('../src/main.js')
  const run = (n = 24) => {
    while (n--) frame((now += 70))
  }
  const key = (key) => window.onkeydown({ key, preventDefault: noop })
  const visit = (id) => el('drawer').onclick({ target: { closest: () => ({ dataset: { object: id } }) } })
  run()
  assert.match(el('name').innerHTML, /Earth/)
  el('world').wheel({ preventDefault: noop, deltaY: 200, deltaMode: 0 })
  run()
  assert.equal(el('seek').value, 300)
  el('seek').oninput({ target: { value: 3200 } })
  run()
  assert.match(el('name').innerHTML, /The Solar System/)
  el('name').onclick()
  run()
  assert.match(el('article').innerHTML, /data-object="jupiter"/)
  visit('jupiter')
  run()
  assert.match(el('article').innerHTML, /data-object="galilean"/)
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
  el('home').onclick()
  run()
  assert.equal(url, '/')
  assert.equal(el('seek').value, 3200)
  el('ruler').onclick()
  el('name').onclick()
  el('ruler').onclick()
  el('seek').oninput({ target: { value: 5900 } })
  run()
  location.hash = '#hip-30438'
  await window.onhashchange()
  run()
  assert.equal(url, '/#hip-30438')
  assert.match(el('article').innerHTML, /Canopus/)
  assert.match(el('article').innerHTML, /Nearby in this catalogue/)
  visit('hip-30932')
  run()
  assert.equal(url, '/#hip-30932')
  key('Delete')
  run()
  assert.equal(url, '/#hip-30438')
  location.hash = '#messier-57'
  await window.onhashchange()
  run()
  assert.match(el('article').innerHTML, /M57/)
  assert.match(el('article').innerHTML, /DSS2/)
  visit('virgo')
  run()
  assert.equal([...labels].filter((name) => /^M(essier )?\d+$/.test(name)).length, 16)
  assert.equal(url, '/#virgo')
  visit('m87')
  run()
  visit('m87star')
  run()
  assert.match(el('article').innerHTML, /Shadow Ø/)
  key('Backspace')
  run()
  assert.equal(url, '/#m87')
  visit('ton')
  run()
  assert.equal(el('scale').hidden, true)
  visit('milky')
  run(40)
  assert.match(el('article').innerHTML, /data-object="sgr"/)
  const centre = () => el('world').onclick({ clientX: 535, clientY: 429 })
  centre()
  run(4)
  assert.equal(url, '/#sgr')
  assert.match(el('article').innerHTML, /Sagittarius A\*/)
  key('Backspace')
  run(40)
  assert.equal(url, '/#milky')
  centre()
  run(40)
  const normalScale = el('units').textContent
  el('world').wheel({ preventDefault: noop, deltaY: 400, deltaMode: 0 })
  run()
  assert.notEqual(el('units').textContent, normalScale)
  el('close').onclick()
  run()
  assert.equal(url, '/#sgr')
  assert.equal(el('drawer').inert, true)
  const zoomedScale = el('units').textContent
  visit('m87star')
  run(5)
  key('Delete')
  run(40)
  assert.equal(url, '/#sgr')
  assert.equal(el('drawer').inert, true)
  assert.equal(el('units').textContent, zoomedScale)
  el('back').onclick()
  run(40)
  assert.equal(url, '/#milky')
  visit('sgr')
  run(6)
  key('Home')
  run(40)
  assert.equal(url, '/')
  assert.equal(el('seek').value, 5900)
  location.hash = '#sgr'
  await window.onhashchange()
  run(40)
  assert.equal(url, '/#sgr')
  assert.equal(el('units').textContent, normalScale)
  assert.match(el('article').innerHTML, /EHT Collaboration/)
  visit('sun')
  run()
  assert.equal(el('scale').hidden, false)
  el('home').onclick()
  run()
  assert.equal(el('seek').value, 5900)
  el('seek').oninput({ target: { value: 3200 } })
  run()
  el('lang').onclick()
  el('hyp').onclick()
  run()
  assert.match(el('name').innerHTML, /Солнечная система/)
  el('seek').oninput({ target: { value: 10000 } })
  run()
  assert.equal(el('end').hidden, false)
  el('learn').onclick()
  run()
  assert.match(el('article').innerHTML, /Реликтовое/)
  key('Escape')
  assert.equal(el('drawer').inert, true)
  el('play').onclick()
  run()
  assert.ok(el('seek').value < 1000)
})
