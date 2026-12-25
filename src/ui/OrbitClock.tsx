import type { Journey, Snapshot } from '../atlas/journey.js'
import type { Language } from '../atlas/types.js'
import { Icon } from './Icon.js'

export function elapsedTime(days: number, l: Language) {
  const minutes = Math.round(Math.abs(days) * 1440)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    (minutes === 0 ? '' : days < 0 ? '−' : '+') +
    Math.floor(minutes / 1440) +
    (l ? ' д ' : ' d ') +
    pad(Math.floor(minutes / 60) % 24) +
    ':' +
    pad(minutes % 60)
  )
}

function rateText(days: number, l: Language) {
  const scale = days >= 1 ? 1 : days * 24 >= 1 ? 24 : 1440
  const unit = scale === 1 ? (l ? 'сут' : 'd') : scale === 24 ? (l ? 'ч' : 'h') : l ? 'мин' : 'min'
  return Math.round(days * scale) + ' ' + unit + (l ? '/с' : '/s')
}
export function OrbitClock({ state, journey }: { state: Snapshot; journey: Journey }) {
  const { rates, rateIndex, orbitDays, orbitRunning, lang } = state
  if (!rates) return null
  const tr = (en: string, ru: string) => (lang ? ru : en)
  const run = orbitRunning
    ? tr('Pause orbits', 'Остановить движение')
    : tr('Play orbits', 'Запустить движение')
  const label = tr('Model time', 'Время модели')
  const step = rateText(rates[rateIndex], lang).split('/')[0]
  return (
    <section id="orbit-clock" aria-label={label}>
      <div className="clock-head">
        <span>{label}</span>
        <output id="orbit-elapsed" aria-live="off">
          {elapsedTime(orbitDays, lang)}
        </output>
      </div>
      <div className="clock-controls">
        <button
          id="orbit-back"
          aria-label={tr('Back by ', 'Назад на ') + step}
          title={'−' + step}
          onClick={() => journey.orbitControl('back')}
        >
          <Icon name="rewind" />
        </button>
        <button id="orbit-play" title={run} aria-label={run} onClick={() => journey.orbitControl('play')}>
          <Icon name={orbitRunning ? 'pause' : 'play'} />
        </button>
        <button
          id="orbit-forward"
          aria-label={tr('Forward by ', 'Вперёд на ') + step}
          title={'+' + step}
          onClick={() => journey.orbitControl('forward')}
        >
          <Icon name="advance" />
        </button>
        <select
          id="orbit-rate"
          aria-label={tr('Orbital playback speed', 'Скорость движения')}
          value={rateIndex}
          onChange={(e) => journey.setRate(Number(e.currentTarget.value))}
        >
          {rates.map((rate, i) => (
            <option value={i} key={rate}>
              {rateText(rate, lang)}
            </option>
          ))}
        </select>
        <button
          id="orbit-reset"
          title={tr('Reset model time', 'Сбросить время модели')}
          aria-label={tr('Reset model time', 'Сбросить время модели')}
          onClick={() => journey.orbitControl('reset')}
        >
          <Icon name="restore" />
        </button>
      </div>
    </section>
  )
}
