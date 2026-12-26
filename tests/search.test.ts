import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/atlas/catalog.js'
import { createSurvey } from '../src/atlas/survey.js'
import { createSearch } from '../src/atlas/search.js'
import * as sky from '../src/data/sky-data.js'

const db = catalog()
const survey = createSurvey(sky)
const search = createSearch(db, survey)
test('both catalogue names and stable IDs rank the requested object first', () => {
  for (const o of Object.values(db)) {
    for (const query of [o.id, ...o.names]) assert.equal(search(query)[0]?.id, o.id, query)
  }
})
test('common aliases, mixed alphabets and designations resolve across languages', () => {
  for (const [id, ...queries] of [
    ['andromeda', 'андромеда', 'Мессье 31', 'MESSIER31', 'm 31', 'М31'],
    ['orion', 'M42', 'Орион'],
    ['sgr', 'Стрелец А*', 'sgr a*', 'Sagittarius A', 'стрелец a'],
    ['trappist-1-e', 'TRAPPIST 1 E', 'trappist–1e', ' #trappist-1-e '],
    ['near', 'ближайшие звезды', 'Stellar neighborhood'],
    ['messier-57', 'м 57', 'Messier 57', 'Кольцо'],
    ['m87star', 'M87*'],
    ['m87', 'M87'],
    ['crab', 'M1'],
    ['barnard-s-star', "Barnard's Star"],
    ['proxima-b', 'Проксима б', 'Proxima b'],
    ['cmb', 'реликтовое излучение'],
    ['ton', 'TON-618'],
  ])
    for (const q of queries) assert.equal(search(q)[0]?.id, id, q)
  assert.ok(search('черная дыра').some((o) => o.id === 'sgr'))
})
test('HIP searches return limited cards, support prefixes, and never populate the core catalogue', () => {
  const size = Object.keys(db).length
  for (const q of ['Канопус', 'canopus', 'HIP 30438', 'hip-30438', '30438']) {
    assert.equal(search(q)[0]?.id, 'hip-30438')
  }
  for (const [hip] of sky.starRows.filter((_, i) => i % 80 === 0))
    assert.equal(search(String(hip))[0]?.hip, hip)
  const rows = search('HIP 3')
  assert.equal(rows.length, 10)
  assert.ok(rows.every((o) => String(o.hip).startsWith('3')))
  assert.equal(new Set(rows.map((o) => o.id)).size, rows.length)
  assert.equal(Object.keys(db).length, size)
})
test('suggestions, exclusions and disabled hypotheses work even when the survey is unavailable', () => {
  const offline = createSearch(db, null)
  assert.deepEqual(offline('HIP 30438'), [])
  assert.deepEqual(offline('30438'), [])
  assert.equal(offline('сириус')[0].id, 'sirius')
  assert.equal(offline('oort')[0].id, 'oort')
  assert.deepEqual(offline('oort', false), [])
  assert.ok(offline(' ').length)
  assert.ok(!offline('', true, 'moon').some((o) => o.id === 'moon'))
  assert.ok(!search('hip30438', true, 'hip-30438').some((o) => o.hip === 30438))
  assert.deepEqual(offline('   #..  '), [])
  assert.deepEqual(search('never_a_real_candidate'), [])
})
