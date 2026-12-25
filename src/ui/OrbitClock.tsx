import { useState, useRef, useLayoutEffect } from 'react'
import { orbitalRates } from '../atlas/clock.js'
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

export function rateText(days: number, lang: Language) {
  const [scale, en, ru] =
    days >= 365
      ? [1 / 365, 'y', 'г']
      : days >= 1
        ? [1, 'd', 'д']
        : days * 24 >= 1
          ? [24, 'h', 'ч']
          : [1440, 'min', 'мин']
  return Math.round(days * scale) + (lang ? ru + '/с' : en + '/s')
}

export function OrbitClock({ state, journey }: { state: Snapshot; journey: Journey }) {
  const { rateIndex, orbitRunning, lang } = state
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const tr = (en: string, ru: string) => (lang ? ru : en)
  const speed = rateText(orbitalRates[rateIndex], lang)
  const action = orbitRunning
    ? tr('Pause orbits', 'Остановить движение')
    : tr('Resume orbits', 'Продолжить движение')
  const title = tr('Orbital speed', 'Скорость движения')
  const tip = action + tr(' · Right-click for speed', ' · ПКМ для выбора скорости')
  function close() {
    setOpen(false)
    trigger.current?.focus()
  }
  useLayoutEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus()
    function dismiss(e: Event) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('focusin', dismiss, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('focusin', dismiss, true)
    }
  }, [open])
  return (
    <div
      id="orbit-clock"
      ref={root}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
      }}
    >
      <button
        id="orbit-play"
        ref={trigger}
        type="button"
        aria-label={tip + ' · ' + speed}
        aria-pressed={orbitRunning}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? 'orbit-menu' : undefined}
        data-tip={open ? undefined : tip}
        onClick={() => {
          setOpen(false)
          journey.orbitControl('play')
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          setOpen((v) => !v)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || (e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu') {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        <Icon name={orbitRunning ? 'clock' : 'clockPaused'} />
        <span>{speed}</span>
      </button>
      {open && (
        <div
          id="orbit-menu"
          role="menu"
          aria-label={title}
          ref={menu}
          onKeyDown={(e) => {
            const buttons = Array.from(menu.current!.querySelectorAll('button'))
            const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
            const step: Record<string, number> = {
              ArrowDown: 3,
              ArrowUp: -3,
              ArrowLeft: -1,
              ArrowRight: 1,
              Home: -i,
              End: buttons.length - i - 1,
            }
            if (Object.hasOwn(step, e.key)) {
              e.preventDefault()
              buttons[(i + step[e.key] + buttons.length) % buttons.length].focus()
            }
          }}
        >
          <div className="orbit-heading">{title}</div>
          <div className="orbit-speeds" role="group" aria-label={title}>
            {orbitalRates.map((rate, i) => (
              <button
                key={rate}
                role="menuitemradio"
                aria-checked={i === rateIndex}
                onClick={() => {
                  journey.setRate(i)
                  close()
                }}
              >
                {i === rateIndex && <Icon name="check" />}
                {rateText(rate, lang)}
              </button>
            ))}
          </div>
          <div className="orbit-footer">
            <output id="orbit-elapsed" aria-live="off" aria-label={tr('Model time', 'Время модели')}>
              {elapsedTime(state.orbitDays, lang)}
            </output>
            {(['back', 'forward', 'reset'] as const).map((key, i) => {
              const label = [
                tr('Step back', 'Шаг назад'),
                tr('Step forward', 'Шаг вперёд'),
                tr('Reset model time', 'Сбросить время модели'),
              ][i]
              return (
                <button
                  key={key}
                  role="menuitem"
                  id={'orbit-' + key}
                  title={label}
                  aria-label={label}
                  onClick={() => journey.orbitControl(key)}
                >
                  <Icon name={(['rewind', 'advance', 'restore'] as const)[i]} />
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
