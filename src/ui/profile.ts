import type { Language } from '../atlas/types.js'

// Only installed with ?profile=1. Measure browser callbacks independently
// from the atlas clock, which deliberately skips some callbacks at rest.
export function frameStats() {
  const intervals: number[] = []
  const work: number[] = []
  let previous: number | undefined,
    start = 0,
    first: number | undefined
  function reset() {
    intervals.length = work.length = 0
    previous = undefined
  }
  function p95(samples: number[]) {
    if (!samples.length) return 0
    samples.sort((a, b) => a - b)
    return samples[Math.ceil(samples.length * 0.95) - 1]
  }
  function record(now: number, duration?: number) {
    if (duration !== undefined) {
      first ??= performance.now()
      work.push(duration)
    }
    if (previous === undefined) start = now
    else intervals.push(now - previous)
    previous = now
    if (now - start < 1000) return
    const result = {
      first,
      interval: p95(intervals),
      cpu: p95(work),
      updates: (work.length * 1000) / (now - start),
    }
    intervals.length = work.length = 0
    start = now
    return result
  }
  return { reset, record }
}

export function startProfile() {
  if (new URLSearchParams(location.search).get('profile') !== '1') return
  const stats = frameStats()
  const layers = document.querySelectorAll<HTMLCanvasElement>('#sky, #world, #stardust')
  const panel = document.createElement('div')
  panel.id = 'profile'
  panel.setAttribute('aria-hidden', 'true')
  document.body.append(panel)
  let language: Language = 0
  function sample(now: number, start: number, lang?: Language) {
    const report = stats.record(now, lang === undefined ? undefined : performance.now() - start)
    if (lang !== undefined) language = lang
    if (!report) return
    const ru = language === 1
    panel.lang = ru ? 'ru' : 'en'
    const n = (v: number) => v.toFixed(1).replace('.', ru ? ',' : '.')
    let pixels = 0
    layers.forEach((c) => {
      pixels += c.width * c.height
    })
    const ms = ru ? 'мс' : 'ms'
    panel.textContent = [
      'rAF p95   ' + n(report.interval) + ' ' + ms,
      'JS p95    ' + n(report.cpu) + ' ' + ms,
      (ru ? 'Шаги/с    ' : 'Steps/s   ') + n(report.updates),
      'Canvas    ' + n((pixels * 4) / 2 ** 20) + (ru ? ' МиБ' : ' MiB'),
      (ru ? 'Старт     ' : 'Start     ') + Math.round(report.first ?? 0) + ' ' + ms,
    ].join('\n')
  }
  return { sample, reset: stats.reset, dispose: () => panel.remove() }
}
