import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { AU, LY, distance } from '../src/atlas/orbits.js'
import { saturnRadius } from '../src/render/rings.js'
import { temperatures } from '../src/data/temperatures.js'
import { details } from './card.js'

const db = catalog(new Date('2000-01-01T12:00:00Z'))
const card = (id: string, lang: 0 | 1) => details(db[id], db, lang).replaceAll('\u00a0', ' ')

test('JPL mean radii and sidereal periods agree with the planet catalogue', () => {
  const reference = {
    mercury: [2439.4, 0.2408467],
    venus: [6051.8, 0.61519726],
    earth: [6371.0084, 1.0000174],
    mars: [3389.5, 1.8808476],
    jupiter: [69911, 11.862615],
    saturn: [58232, 29.447498],
    uranus: [25362, 84.016846],
    neptune: [24622, 164.79132],
  }
  for (const [id, [radius, years]] of Object.entries(reference)) {
    assert.equal(db[id].d, Math.round(2 * radius), id)
    assert.ok(Math.abs(db[id].period! - years * 365.25) < 0.005, id)
  }
  assert.equal(db.saturn.d, 2 * saturnRadius)
  assert.equal(db.ganymede.d, Math.round(2 * 2631.2))
  assert.equal(db.io.a, 421800)
  assert.equal(db.sun.d, 2 * 695700)
  assert.match(card('sun', 0), /1,391,400 km/)
  assert.match(card('earth', 1), /12 742 км/)
  assert.match(card('mercury', 1), /176 земных суток/)
})

test('orbital scales, periods and primary masses are consistent across the catalogue', () => {
  // JPL DE440 GM in km³/s². Allow 1.5% for rounded elements, mean orbits and perturbations.
  const gm: Record<string, number> = {
    sun: 1.32712440041e11,
    earth: 398600.436 + 4902.8,
    mars: 42828.376,
    jupiter: 126712764,
    saturn: 37940585,
    uranus: 5794556,
    neptune: 6836527,
    pluto: 975.5,
  }
  const bodies = Object.values(db).filter((o) => o.orbitAt)
  assert.equal(bodies.length, 48)
  for (const o of bodies) {
    const a = o.a!,
      period = o.period!,
      at = o.orbitAt!
    assert.ok(Number.isFinite(a) && a > 0 && Number.isFinite(period) && period > 0, o.id)
    assert.ok(distance(at(0), at(1)) < a * 1e-10, o.id)
    const radii = o.path!.map((p) => Math.hypot(...p))
    assert.ok(Math.abs((Math.min(...radii) + Math.max(...radii)) / (2 * a) - 1) < 1e-10, o.id)
    if (o.planetData) continue
    const inferred = ((2 * Math.PI) / (period * 86400)) ** 2 * a ** 3
    assert.ok(Math.abs(inferred / gm[o.parent!] - 1) < 0.015, o.id)
  }
})

test('temperatures distinguish atmospheric pressure, solid surfaces and stellar effective temperature', () => {
  assert.equal(Object.keys(temperatures).length, 9)
  for (const id of [
    ...Object.values(db)
      .filter((o) => o.type === 'planet')
      .map((o) => o.id),
    'pluto',
  ]) {
    const giant = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(id)
    assert.match(card(id, 0), giant ? /atmospheric temperature at ≈ 1 bar/ : /Mean surface temperature/)
    assert.match(card(id, 1), giant ? /атмосферы при ≈ 1 бар/ : /температура поверхности/)
    assert.match(card(id, 1), /resource\/solar-system-temperatures/)
  }
  assert.match(card('venus', 0), /464 °C/)
  assert.match(card('neptune', 1), /−200 °C/)
  assert.match(card('sun', 0), /Nominal effective temperature.*5,772 K/)
  assert.doesNotMatch(card('proxima-b', 1), /°C/)
})

test('ages, redshifts and cosmological epochs have distinct labels and localized numbers', () => {
  assert.match(card('earth', 1), /4,54 млрд лет/)
  assert.match(card('earth', 1), /23,44°/)
  assert.match(card('solar', 1), /4,6 млрд лет/)
  assert.match(card('sirius', 0), /astro-ph\/0507523/)
  assert.match(card('alpha-centauri-a', 1), /1806\.07567/)
  assert.match(card('cmb', 0), /Age at last scattering.*380,000 yr/)
  assert.match(card('cmb', 1), /Возраст Вселенной сегодня.*13,8 млрд лет.*2,725 K/)
  assert.match(card('ton', 1), /Сопутствующее расстояние.*z ≈ 2,22/)
  assert.doesNotMatch(card('ton', 0), /Light travel time/)
  assert.match(card('sgr', 1), /4,3 × 10⁶/)
})

test('Oort limits are uncertain and the displayed shell uses a separate set of radii', () => {
  assert.equal(db.oort.d, 2 * 100000 * AU)
  assert.match(card('oort', 0), /2,000–5,000 AU.*10,000–100,000 AU.*Model radii.*5,000–100,000 AU/)
  assert.match(card('oort', 1), /граница.*Радиусы от Солнца в модели/)
})

test('all core cards render in both languages with finite quantities and valid source URLs', () => {
  assert.equal(LY, (299792458 * 31557600) / 1000)
  for (const o of Object.values(db)) {
    assert.ok(Number.isFinite(o.d) && o.d >= 0 && o.pos.every(Number.isFinite), o.id)
    for (const l of [0, 1] as const) {
      const html = card(o.id, l)
      assert.doesNotMatch(html, /undefined|NaN|Infinity/, o.id)
      assert.match(html, l ? />Источники</ : />Sources</, o.id)
      const links = [...html.matchAll(/href="([^"]+)"/g)]
      assert.ok(links.length, o.id)
      for (const [, url] of links) assert.equal(new URL(url).protocol, 'https:', o.id)
    }
  }
})

test('distance cards omit duplicate travel time and offer accessible photo controls', () => {
  for (const id of ['moon', 'sgr', 'messier-16', 'sirius']) {
    assert.doesNotMatch(card(id, 0), /Light travel time/)
    assert.doesNotMatch(card(id, 1), /Свет в пути/)
    assert.match(card(id, 0), /From Earth|Distance range/)
  }
  for (const id of ['jupiter', 'sgr', 'messier-16', 'cmb']) {
    assert.match(card(id, 0), /aria-haspopup="dialog" aria-label="Enlarge photo/)
    assert.match(card(id, 1), /aria-label="Закрыть фото"/)
    assert.match(card(id, 0), /<dialog id="photo-view"/)
  }
})
