import { useState, useRef, useLayoutEffect } from 'react'
import { orbitalRates } from '../atlas/clock.js'
import type { Journey, Snapshot } from '../atlas/journey.js'
import type { Language } from '../atlas/types.js'
import { Icon } from './Icon.js'

export function rateText(days: number, lang: Language, full = false) {
  const amount = days < 1 ? days * 24 : days
  if (!full) return amount + (days < 1 ? (lang ? 'ч/с' : 'h/s') : lang ? 'д/с' : 'd/s')
  if (days < 1) return amount + (lang ? (amount === 3 ? ' часа' : ' часов') : ' hours')
  if (days === 1) return lang ? '1 день' : '1 day'
  return amount + (lang ? ' дней' : ' days')
}

const rowHeight = 44
const limit = (position: number) => Math.max(0, Math.min(orbitalRates.length - 1, position))
type Drag = {
  id: number
  start: number
  y: number
  time: number
  velocity: number
  origin: number
  tap?: string
  moved: boolean
}

type Props = { state: Snapshot; journey: Journey }

function SpeedWheel({ state, journey, open, close }: Props & { open: boolean; close: () => void }) {
  const { rateIndex, lang } = state
  const list = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const wheel = useRef({ time: -Infinity, delta: 0 })
  const [position, setPosition] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (open) list.current?.focus({ preventScroll: true })
    else {
      drag.current = null
      wheel.current = { time: -Infinity, delta: 0 }
      setPosition(null)
    }
  }, [open])

  function cancelDrag() {
    drag.current = null
    setPosition(null)
  }

  function select(value: number, touch = false) {
    const index = Math.round(limit(value))
    if (index === journey.rateIndex) return
    journey.setRate(index)
    if (touch) window.navigator.vibrate?.(8)
  }

  return (
    <div
      id="orbit-menu"
      inert={!open}
      aria-hidden={!open}
      onWheel={(e) => {
        if (!open || drag.current || e.ctrlKey || !e.deltaY) return
        const input = wheel.current
        if (e.timeStamp - input.time > 150 || input.delta * e.deltaY < 0) input.delta = 0
        input.time = e.timeStamp
        input.delta += e.deltaY * (e.deltaMode === 0 ? 1 : rowHeight)
        if (Math.abs(input.delta) >= rowHeight / 2) {
          select(journey.rateIndex + Math.sign(input.delta))
          input.delta = 0
        }
      }}
    >
      <div className="orbit-heading" aria-hidden="true">
        {lang ? 'За секунду' : 'Per second'}
      </div>
      <div className="orbit-dial">
        <div
          id="orbit-wheel"
          ref={list}
          role="listbox"
          tabIndex={0}
          aria-label={lang ? 'Модельное время за секунду' : 'Model time per second'}
          aria-activedescendant={'rate-' + rateIndex}
          data-dragging={position !== null}
          onKeyDown={(e) => {
            const i = journey.rateIndex
            const keys: Record<string, number> = {
              ArrowUp: i - 1,
              ArrowDown: i + 1,
              ArrowLeft: i - 1,
              ArrowRight: i + 1,
              Home: 0,
              End: orbitalRates.length - 1,
            }
            if (Object.hasOwn(keys, e.key)) {
              e.preventDefault()
              select(keys[e.key])
            } else if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              close()
            }
          }}
          onPointerDown={(e) => {
            if (e.button !== 0 || drag.current) return
            const y = e.clientY
            const tap = (e.target as HTMLElement).closest<HTMLElement>('[data-rate]')?.dataset.rate
            drag.current = {
              id: e.pointerId,
              start: y,
              y,
              time: e.timeStamp,
              velocity: 0,
              origin: journey.rateIndex,
              tap,
              moved: false,
            }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d || d.id !== e.pointerId) return
            if (!d.moved && Math.abs(d.start - e.clientY) < 5) return
            d.moved = true
            const dt = Math.max(8, e.timeStamp - d.time)
            d.velocity = (d.y - e.clientY) / dt
            d.y = e.clientY
            d.time = e.timeStamp
            const value = limit(d.origin + (d.start - d.y) / rowHeight)
            setPosition(value)
            select(value, e.pointerType === 'touch')
          }}
          onPointerUp={(e) => {
            const d = drag.current
            if (!d || d.id !== e.pointerId) return
            drag.current = null
            if (d.moved) {
              // A short flick carries the wheel at most one extra detent.
              const coast =
                e.pointerType === 'touch' &&
                e.timeStamp - d.time < 65 &&
                Math.abs(d.velocity) > 0.45 &&
                !matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? Math.max(-1, Math.min(1, d.velocity * 0.8))
                  : 0
              select(d.origin + (d.start - d.y) / rowHeight + coast, e.pointerType === 'touch')
            } else if (d.tap !== undefined) select(Number(d.tap), e.pointerType === 'touch')
            setPosition(null)
          }}
          onPointerCancel={cancelDrag}
          onLostPointerCapture={(e) => {
            if (drag.current?.id === e.pointerId) cancelDrag()
          }}
        >
          {orbitalRates.map((rate, i) => {
            const offset = i - (position ?? rateIndex)
            const distance = Math.min(2, Math.abs(offset))
            const angle = Math.max(-65, Math.min(65, -offset * 27))
            const scale = 1 - distance * 0.09
            return (
              <div
                key={rate}
                id={'rate-' + i}
                role="option"
                aria-selected={rateIndex === i}
                data-rate={i}
                onClick={(e) => {
                  if (!e.detail) select(i)
                }}
                style={{
                  height: rowHeight,
                  transform: `translateY(${offset * rowHeight}px) rotateX(${angle}deg) scale(${scale})`,
                  opacity: 1 - distance * 0.41,
                }}
              >
                {rateText(rate, lang, true)}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function OrbitClock({ state, journey }: Props) {
  const { rateIndex, orbitRunning, lang } = state
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const expand = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  function show(from: EventTarget | null) {
    opener.current =
      from instanceof Node && expand.current?.contains(from) ? expand.current : trigger.current
    setOpen(true)
  }
  const hold = useRef<number | undefined>(undefined)
  const held = useRef(false)
  const tr = (en: string, ru: string) => (lang ? ru : en)
  const speed = rateText(orbitalRates[rateIndex], lang)
  const action = orbitRunning
    ? tr('Pause orbits', 'Остановить движение')
    : tr('Resume orbits', 'Продолжить движение')
  const tip = action + tr(' · Right-click for speed', ' · ПКМ для выбора скорости')
  function close() {
    setOpen(false)
    opener.current?.focus({ preventScroll: true })
  }
  function cancelHold() {
    window.clearTimeout(hold.current)
    hold.current = undefined
  }
  useLayoutEffect(() => cancelHold, [])
  useLayoutEffect(() => {
    if (!open) return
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
  const popup = {
    'aria-haspopup': 'listbox',
    'aria-expanded': open,
    'aria-controls': 'orbit-wheel',
  } as const
  return (
    <div
      id="orbit-clock"
      ref={root}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          if (!e.repeat) close()
        } else if (
          !open &&
          (e.key === 'ArrowDown' || (e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu')
        ) {
          e.preventDefault()
          show(e.target)
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        if (hold.current !== undefined) held.current = true
        show(e.target)
      }}
    >
      <button
        id="orbit-play"
        ref={trigger}
        type="button"
        aria-label={tip + ' · ' + speed}
        aria-pressed={orbitRunning}
        {...popup}
        data-tip={open ? undefined : tip}
        onPointerDown={(e) => {
          held.current = false
          if (e.pointerType !== 'touch') return
          cancelHold()
          hold.current = window.setTimeout(() => {
            held.current = true
            show(e.target)
          }, 450)
        }}
        onPointerUp={cancelHold}
        onPointerCancel={cancelHold}
        onPointerLeave={cancelHold}
        onClick={(e) => {
          if (held.current && e.detail !== 0) return
          setOpen(false)
          journey.toggleOrbits()
        }}
      >
        <Icon name={orbitRunning ? 'clock' : 'clockPaused'} />
        <span>{speed}</span>
      </button>
      <button
        id="orbit-expand"
        ref={expand}
        type="button"
        {...popup}
        aria-label={tr('Choose orbital speed', 'Выбрать скорость движения')}
        onClick={() => (open ? close() : show(expand.current))}
      >
        <Icon name="chevron" />
      </button>
      <SpeedWheel state={state} journey={journey} open={open} close={close} />
    </div>
  )
}
