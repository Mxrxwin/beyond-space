import test from 'node:test'
import assert from 'node:assert/strict'
import { frameStats, startProfile } from '../src/ui/profile.js'

test('frame profiling separates callback intervals from processed steps and excludes background gaps', () => {
  const stats = frameStats()
  for (let i = 0; i < 100; i++)
    assert.equal(stats.record(i * 10, i % 2 === 0 ? i / 2 : undefined), undefined)
  const report = stats.record(1000)!
  assert.equal(report.updates, 50)
  assert.equal(report.interval, 10)
  assert.equal(report.cpu, 47)
  stats.record(1200, 200)
  stats.reset()
  for (let i = 0; i < 50; i++) assert.equal(stats.record(20000 + i * 20, 3), undefined)
  const next = stats.record(21000)!
  assert.equal(next.interval, 20)
  assert.equal(next.cpu, 3)
  assert.equal(next.first, report.first)
})

test('profiling is off by default and the optional display reports only the viewport pixel buffers', () => {
  const panel = {
    textContent: '',
    setAttribute() {},
    remove() {
      this.textContent = ''
    },
  }
  Object.assign(globalThis, { location: { search: '' } })
  assert.equal(startProfile(), undefined)
  Object.assign(globalThis, {
    location: { search: '?profile=1' },
    document: {
      body: { append() {} },
      createElement: () => panel,
      querySelectorAll: () => [
        { width: 1024, height: 512 },
        { width: 1024, height: 256 },
      ],
    },
  })
  const profile = startProfile()!
  profile.sample(0, performance.now(), 0)
  profile.sample(1000, performance.now(), 0)
  assert.match(panel.textContent, /3[.]0 MiB/)
  profile.sample(2000, performance.now(), 1)
  assert.match(panel.textContent, /3,0 МиБ/)
  profile.dispose()
  assert.equal(panel.textContent, '')
})
