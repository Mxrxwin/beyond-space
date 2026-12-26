import { OrbitClock } from './OrbitClock.js'
import { useLayoutEffect, useRef, useState } from 'react'
import { types } from '../atlas/catalog.js'
import { stops, clamp } from '../atlas/camera.js'
import { mapGestures } from './gestures.js'
import { Search } from './Search.js'
import { Ruler } from './Ruler.js'
import type { Journey, Snapshot } from '../atlas/journey.js'
import { Details, length } from './Details.js'
import { Icon, type SymbolName } from './Icon.js'
import { About } from './About.js'

type Props = { state: Snapshot; journey: Journey }
function Button({
  id,
  symbol,
  label,
  pressed,
  action,
  text = false,
  tip = false,
}: {
  id: string
  symbol: SymbolName
  label: string
  pressed?: boolean
  action: () => void
  text?: boolean
  tip?: boolean
}) {
  return (
    <button
      id={id}
      aria-label={label}
      aria-pressed={pressed}
      title={tip ? undefined : label}
      data-tip={tip ? label : undefined}
      onClick={action}
    >
      <Icon name={symbol} />
      {text && label}
    </button>
  )
}

function Header({ state, journey }: Props) {
  const { lang, hyp, muted, measuring, focus } = state
  const tr = (a: string, b: string) => (lang ? b : a)
  return (
    <>
      <header>
        <button id="brand" onClick={journey.reset} aria-label="BEYOND°">
          BEY
          <svg viewBox="0 0 40 36" fill="none" stroke="currentColor">
            <circle cx="20" cy="18" r="13.5" strokeWidth="4.3" />
            <g transform="rotate(-23 20 18)">
              <path d="M7 15C-10 20 9 25 30 20Q46 16 33 15" strokeWidth="1.7" />
              <path d="M6 18Q12 23 32 18" strokeWidth="2.7" />
            </g>
          </svg>
          ND<sup>°</sup>
        </button>
        <nav>
          {!state.film && <OrbitClock state={state} journey={journey} />}
          <Search state={state} journey={journey} />
          <Button
            id="ruler"
            symbol="ruler"
            label={tr('Measure distance', 'Измерить расстояние')}
            action={() => journey.tool(!measuring)}
            pressed={measuring}
            tip
          />
          <Button
            id="hyp"
            symbol="hyp"
            label={
              hyp ? tr('Hide hypotheses', 'Скрыть гипотезы') : tr('Show hypotheses', 'Показать гипотезы')
            }
            action={journey.hypotheses}
            pressed={hyp}
            tip
          />
          <Button
            id="sound"
            symbol="sound"
            label={muted ? tr('Sound on', 'Включить музыку') : tr('Mute', 'Выключить музыку')}
            action={journey.sound}
            pressed={!muted}
            tip
          />
          <Button
            id="cinema"
            symbol="cinema"
            label={tr('Cinema mode · C', 'Кинорежим · C')}
            action={() => journey.cinematic(true)}
            tip
          />
          <i />
          <button id="lang" title={tr('Русский', 'English')} onClick={journey.language}>
            {tr('EN', 'RU')}
          </button>
          <Button
            id="about"
            symbol="about"
            label={tr('About the atlas', 'Об атласе')}
            action={journey.about}
            tip
          />
        </nav>
      </header>
      <div id="history" hidden={!focus || state.measuring}>
        <Button id="back" symbol="back" label={tr('Back', 'Назад')} action={journey.back} text />
        <Button
          id="home"
          symbol="home"
          label={tr('Main journey', 'К основному скроллу')}
          action={journey.home}
          text
        />
      </div>
    </>
  )
}
// Keep the button mounted so focus survives a title change. Only the text
// is replaced, so orbit updates cannot restart a transition.
function RevealedTitle({ state, journey }: Props) {
  const { id, lang, db } = state
  const title = db[id].names[lang]
  const [label, setLabel] = useState({ title, previous: '', reverse: false })
  if (label.title !== title)
    setLabel({ title, previous: label.title, reverse: !state.focus && state.scrollingBack })
  return (
    <button id="name" onClick={journey.title} aria-label={title}>
      <span
        key={title}
        className="title-mask"
        data-reveal={!!label.previous}
        data-reverse={label.reverse}
      >
        {label.previous && <span aria-hidden="true" className="title-out" data-name={label.previous} />}
        <span className="title-in">{title}</span>
      </span>
      <Icon name="arrow" />
    </button>
  )
}
function Timeline({ state, journey }: Props) {
  const { lang, db, id, step, playing, end, hint } = state
  const tr = (a: string, b: string) => (lang ? b : a)
  const o = db[id]
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <>
      <section id="end" hidden={!end || state.framed}>
        <div id="endLabel">
          {tr('Diameter of the observable universe', 'Диаметр наблюдаемой Вселенной')}
        </div>
        <strong id="billion">{tr('93,000,000,000', '93 000 000 000')}</strong>
        <div id="ly">{tr('Light years', 'Световых лет')}</div>
        <button id="learn" onClick={() => journey.visit('cmb', true)}>
          {tr('Learn more', 'Подробнее')}
          <Icon name="arrow" />
        </button>
      </section>
      <footer>
        <div id="meta" hidden={end || state.framed}>
          <div id="category" key={id + lang}>
            {id === 'earth'
              ? tr('Terrestrial planet', 'Планета земной группы')
              : id === 'solar' || (o.type === 'group' && o.archive)
                ? tr('Planetary system', 'Планетная система')
                : types[o.type][lang]}
          </div>
          <RevealedTitle state={state} journey={journey} />
        </div>
        <div id="hint" style={{ opacity: hint && !state.measuring ? 1 : 0 }}>
          <Icon name="mouse" />
          <span>{tr('Scroll to explore', 'Прокрути, чтобы начать')}</span>
          <span className="swipe-hint">{tr('↑ Swipe up to explore', '↑ Смахни вверх')}</span>
        </div>
        <div id="scale">
          <div id="units" />
          <div id="bar" />
        </div>
        <div id="player">
          <Button
            id="play"
            symbol={playing ? 'pause' : 'play'}
            label={playing ? tr('Pause', 'Пауза') : tr('Autoplay', 'Автопрокрутка')}
            action={() => journey.play(!playing)}
          />
          <div id="rail">
            <div id="ticks" />
            <div id="track" />
            <div id="markers">
              {stops.map(([v]) => (
                <b key={v} style={{ left: v * 100 + '%' }} />
              ))}
            </div>
            <input
              type="range"
              min="0"
              max="10000"
              defaultValue={0}
              id="seek"
              aria-label={tr('Scale', 'Масштаб')}
              onInput={(e) => journey.seek(e.currentTarget.valueAsNumber / 10000)}
            />
          </div>
          <output id="step">
            <span>{pad(step + 1)}</span> / {pad(stops.length)}
          </output>
        </div>
      </footer>
    </>
  )
}
function Drawer({ state, journey }: Props) {
  const { lang, panel, db, hyp } = state
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const drag = useRef<{ id: number; y: number } | null>(null)
  const skipClick = useRef(false)
  const drawer = useRef<HTMLElement>(null)
  const article = useRef<HTMLElement>(null)
  const tr = (a: string, b: string) => (lang ? b : a)
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href)
      setCopied(true)
    } catch {
      window.prompt(tr('Copy link', 'Ссылка'), location.href)
    }
  }
  useLayoutEffect(() => {
    drawer.current!.scrollTop = 0
    article.current!.scrollTop = 0
    setExpanded(panel === 'about')
    setCopied(false)
  }, [panel, lang])
  return (
    <aside id="drawer" ref={drawer} inert={!panel} data-expanded={expanded}>
      <div id="top">
        <Button
          id="url"
          symbol="url"
          label={copied ? tr('Copied', 'Скопировано') : tr('Copy link', 'Скопировать ссылку')}
          action={copy}
          text
        />
        <button
          id="sheet-grip"
          aria-controls="details"
          aria-expanded={expanded}
          aria-label={
            expanded
              ? tr('Collapse details', 'Свернуть описание')
              : tr('Expand details', 'Развернуть описание')
          }
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { id: e.pointerId, y: e.clientY }
            skipClick.current = false
          }}
          onPointerMove={(e) => {
            if (drag.current?.id !== e.pointerId) return
            const dy = e.clientY - drag.current.y
            if (Math.abs(dy) > 6) skipClick.current = true
            drawer.current!.style.setProperty('--pull', dy + 'px')
          }}
          onPointerUp={(e) => {
            if (drag.current?.id !== e.pointerId) return
            const dy = e.clientY - drag.current.y
            if (Math.abs(dy) > 6) skipClick.current = true
            if (dy < -30) setExpanded(true)
            if (dy > 30) {
              if (expanded) setExpanded(false)
              else journey.close()
            }
          }}
          onLostPointerCapture={(e) => {
            if (drag.current?.id !== e.pointerId) return
            drag.current = null
            drawer.current!.style.removeProperty('--pull')
          }}
          onClick={(e) => {
            if (!skipClick.current || e.detail === 0) setExpanded(!expanded)
          }}
        />
        <Button id="close" symbol="close" label={tr('Close', 'Закрыть')} action={journey.close} />
      </div>
      <article id="details" ref={article}>
        {panel === 'about' ? (
          <About lang={lang} />
        ) : (
          panel && <Details key={panel} o={db[panel]} db={db} l={lang} hyp={hyp} visit={journey.visit} />
        )}
      </article>
    </aside>
  )
}

// Only discrete changes enter React. The animation clock drives the canvas,
// scale bar and slider directly so camera motion never rebuilds the drawer.
function connect(journey: Journey, update: (state: Snapshot) => void) {
  const el = (id: string) => document.getElementById(id)!
  const world = el('world'),
    drawer = el('drawer'),
    seek = el('seek') as HTMLInputElement
  const rail = el('rail'),
    scale = el('scale'),
    bar = el('bar'),
    units = el('units')
  const events = new AbortController()
  const { signal } = events
  let fade: number | undefined,
    frame = 0
  const gestures = mapGestures(journey)
  world.addEventListener('pointerdown', gestures.down, { signal })
  world.addEventListener('pointermove', gestures.move, { signal })
  world.addEventListener('pointerup', gestures.up, { signal })
  world.addEventListener('pointercancel', gestures.up, { signal })
  world.addEventListener('lostpointercapture', gestures.up, { signal })
  world.addEventListener('click', gestures.click, { signal })
  world.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) return
      e.preventDefault()
      journey.scrub(clamp(e.deltaY * (e.deltaMode ? 17 : 1) * 0.00015, -0.075, 0.075))
    },
    { passive: false, signal },
  )
  document.addEventListener(
    'pointermove',
    (e) => {
      journey.move(e.clientX, e.clientY)
      if (document.body.classList.contains('film')) {
        document.body.classList.add('active')
        clearTimeout(fade)
        fade = window.setTimeout(() => document.body.classList.remove('active'), 1800)
      }
    },
    { signal },
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (document.getElementById('atlas-search') || e.isComposing || e.defaultPrevented) return
      if (e.target === el('sheet-grip') && e.key === ' ') return
      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === '/' || (e.code === 'Slash' && !e.shiftKey))
      ) {
        e.preventDefault()
        if (!e.repeat) el('search').click()
        return
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('#orbit-clock') &&
        (e.key === ' ' || e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End')
      )
        return
      journey.keydown(e, e.target === seek)
    },
    { signal },
  )
  // Suspend the entire animation loop while hidden, including autoplay and
  // flights. Some browsers still issue occasional background frame callbacks.
  function visibility() {
    cancelAnimationFrame(frame)
    journey.suspendOrbits(document.hidden)
    if (!document.hidden) frame = requestAnimationFrame(draw)
  }
  document.addEventListener('visibilitychange', visibility, { signal })
  window.addEventListener('hashchange', journey.deepLink, { signal })
  if (location.hash) void journey.deepLink()
  let progress = -1,
    barWidth = -1,
    distance = -1,
    language = -1
  function draw(now: number) {
    frame = requestAnimationFrame(draw)
    const rulerHeight = innerWidth <= 680 ? document.getElementById('measure')?.offsetHeight : undefined
    const result = journey.draw(now, drawer.offsetWidth, innerHeight, innerWidth, rulerHeight)
    if (!result) return
    if (result.state) update(result.state)
    const { p, hidden, value, lang, width } = result
    if (p !== progress) {
      progress = p
      rail.style.setProperty('--pos', p * 100 + '%')
    }
    const slider = Math.round(p * 10000)
    if (seek.valueAsNumber !== slider) seek.valueAsNumber = slider
    if (scale.hidden !== hidden) scale.hidden = hidden
    if (value !== distance || lang !== language) {
      units.textContent = length(value, lang)
      distance = value
      language = lang
    }
    if (width !== barWidth) {
      bar.style.width = width + 'px'
      barWidth = width
    }
  }
  if (document.hidden) journey.suspendOrbits(true)
  else frame = requestAnimationFrame(draw)
  return () => {
    events.abort()
    cancelAnimationFrame(frame)
    clearTimeout(fade)
    journey.dispose()
  }
}

export function App({ journey }: { journey: Journey }) {
  const [state, setState] = useState(journey.snapshot)
  useLayoutEffect(() => connect(journey, setState), [journey])
  useLayoutEffect(() => {
    document.documentElement.lang = state.lang ? 'ru' : 'en'
    document.body.classList.toggle('open', !!state.panel)
    document.body.classList.toggle('film', state.film)
  }, [state.lang, state.panel, state.film])
  return (
    <>
      <div id="ui">
        <Header state={state} journey={journey} />
        {state.measuring && <Ruler state={state} journey={journey} />}
        <Timeline state={state} journey={journey} />
      </div>
      <button
        id="exit"
        hidden={!state.film}
        aria-label={state.lang ? 'Выйти · Esc' : 'Exit · Esc'}
        onClick={() => journey.cinematic(false)}
      >
        <Icon name="close" />
      </button>
      <Drawer state={state} journey={journey} />
    </>
  )
}
