import { OrbitClock } from './OrbitClock.js'
import { useLayoutEffect, useRef, useState } from 'react'
import { destinationLink, pageTitle } from '../atlas/links.js'
import { types } from '../atlas/catalog.js'
import { stops, clamp } from '../atlas/camera.js'
import { controlKey } from './keyboard.js'
import { mapGestures } from './gestures.js'
import { Search } from './Search.js'
import { Ruler } from './Ruler.js'
import type { Journey, Snapshot } from '../atlas/journey.js'
import { Details, length } from './Details.js'
import { Icon, type SymbolName } from './Icon.js'
import { startProfile } from './profile.js'
import { About } from './About.js'

type Props = { state: Snapshot; journey: Journey }
function Button({
  id,
  symbol,
  label,
  pressed,
  controls,
  expanded,
  action,
  text = false,
  tip = false,
}: {
  id: string
  symbol: SymbolName
  label: string
  pressed?: boolean
  controls?: string
  expanded?: boolean
  action: () => void
  text?: boolean
  tip?: boolean
}) {
  return (
    <button
      id={id}
      aria-label={label}
      aria-pressed={pressed}
      aria-controls={controls}
      aria-expanded={expanded}
      title={tip ? undefined : label}
      data-tip={tip ? label : undefined}
      onClick={action}
    >
      <Icon name={symbol} />
      {text && label}
    </button>
  )
}

function Header({
  state,
  journey,
  search,
  searching,
}: Props & { search: () => void; searching: boolean }) {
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
          <button
            id="search"
            aria-label={tr('Search objects', 'Поиск объектов')}
            data-tip={tr('Search objects · /', 'Поиск объектов · /')}
            aria-haspopup="dialog"
            aria-expanded={searching}
            onClick={search}
          >
            <Icon name="search" />
          </button>
          <Button
            id="ruler"
            symbol="ruler"
            label={tr('Measure distance', 'Измерить расстояние')}
            action={() => journey.tool(!measuring)}
            pressed={measuring}
            controls={measuring ? 'measure' : undefined}
            expanded={measuring}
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
          <button
            id="lang"
            aria-label={tr('Switch to Russian', 'Переключить на английский')}
            title={tr('Русский', 'English')}
            onClick={journey.language}
          >
            {tr('EN', 'RU')}
          </button>
          <Button
            id="about"
            symbol="about"
            label={tr('About the atlas', 'Об атласе')}
            action={journey.about}
            controls="drawer"
            expanded={state.panel === 'about'}
            tip
          />
        </nav>
      </header>
      <div id="history" hidden={!focus || state.measuring}>
        <Button id="back" symbol="back" label={tr('Back', 'Назад')} action={journey.back} text />
        <Button
          id="home"
          symbol="home"
          label={tr('Main journey', 'К путешествию')}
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
    <button
      id="name"
      onClick={journey.title}
      aria-label={title}
      title={title}
      aria-controls="drawer"
      aria-expanded={state.panel === id}
      data-long={title.length > 16}
    >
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
        <div id="hint" aria-hidden={!hint || state.measuring || !!state.panel || end}>
          <span className="scroll-hint">
            <Icon name="mouse" />
            {tr('Scroll to zoom out', 'Прокрути вниз, чтобы отдалиться')}
          </span>
          <span className="swipe-hint">
            <Icon name="swipe" />
            {tr('Swipe up to zoom out', 'Смахни вверх, чтобы отдалиться')}
          </span>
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
              aria-valuetext={
                pad(step + 1) +
                ' / ' +
                pad(stops.length) +
                (state.focus ? '' : ' · ' + db[id].names[lang])
              }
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
    if (!panel) return
    const link = destinationLink(
      location.href,
      panel,
      lang,
      !!document.querySelector('meta[property="og:url"]'),
    )
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      window.prompt(tr('Copy link', 'Ссылка'), link)
    }
  }
  useLayoutEffect(() => {
    article.current!.scrollTop = 0
    setExpanded(panel === 'about')
  }, [panel])
  useLayoutEffect(() => setCopied(false), [panel, lang])
  return (
    <aside
      id="drawer"
      ref={drawer}
      inert={!panel}
      aria-label={
        panel === 'about' ? tr('About the atlas', 'Об атласе') : tr('Object details', 'Об объекте')
      }
      data-expanded={expanded}
    >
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
      <article id="details" ref={article} tabIndex={0} aria-labelledby={panel ? 'card-title' : undefined}>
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
  const profile = startProfile()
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
      if (e.target === world) journey.move(e.clientX, e.clientY)
      else journey.move(-1, -1)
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
      if (
        document.querySelector('#atlas-search, #photo-view[open]') ||
        e.isComposing ||
        e.defaultPrevented
      )
        return
      if (e.repeat && (e.key === 'Escape' || e.code === 'KeyC')) return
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
      const target = e.target
      if (
        target instanceof HTMLElement &&
        controlKey(e.key, {
          button: !!target.closest('button'),
          panel: !!target.closest('#drawer, #measure'),
          clock: !!target.closest('#orbit-clock'),
        })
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
    profile?.reset()
    journey.suspendOrbits(document.hidden)
    if (!document.hidden) frame = requestAnimationFrame(draw)
  }
  document.addEventListener('visibilitychange', visibility, { signal })
  window.addEventListener('hashchange', journey.deepLink, { signal })
  if (location.hash) void journey.deepLink()
  let ready = false
  let progress = -1,
    barWidth = -1,
    distance = -1,
    language = -1
  function draw(now: number) {
    frame = requestAnimationFrame(draw)
    const started = profile ? performance.now() : 0
    const rulerHeight = innerWidth <= 680 ? document.getElementById('measure')?.offsetHeight : undefined
    const result = journey.draw(now, drawer.offsetWidth, innerHeight, innerWidth, rulerHeight)
    profile?.sample(now, started, result?.lang)
    if (!result) return
    if (!ready) {
      ready = true
      if (!location.hash) world.setAttribute('data-ready', '')
    }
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
    profile?.dispose()
    journey.dispose()
  }
}

// The drawer and ruler are non-modal. Keep the toolbar reachable and
// restore the opener only if focus hasn't already moved somewhere else.
function usePanelFocus({ panel, measuring, film }: Snapshot) {
  const opener = useRef<HTMLElement | null>(null)
  const previous = useRef<string | null>(null)
  useLayoutEffect(() => {
    const active = document.activeElement
    const layer = film ? 'exit' : measuring ? 'measure' : panel ? 'drawer' : null
    const last = previous.current
    previous.current = layer
    if (layer) {
      if (last !== layer) {
        let id = 'name'
        if (film) id = 'cinema'
        else if (measuring) id = 'ruler'
        else if (panel === 'about') id = 'about'
        else if (active?.matches('#search, #learn')) id = active.id
        opener.current = document.getElementById(id)
      }
      const selector = film ? '#exit' : measuring ? '.measure-grip' : '#details'
      document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
    } else if (last) {
      if (!active || active === document.body || active.closest('#' + last)) {
        const target = opener.current
        if (target?.closest('[hidden]')) document.getElementById('search')?.focus({ preventScroll: true })
        else target?.focus({ preventScroll: true })
      }
      opener.current = null
    }
  }, [panel, measuring, film])
}

export function App({ journey }: { journey: Journey }) {
  const [state, setState] = useState(journey.snapshot)
  const [searching, setSearching] = useState(false)
  const search = () => setSearching(true)
  useLayoutEffect(() => connect(journey, setState), [journey])
  useLayoutEffect(() => {
    document.documentElement.lang = state.lang ? 'ru' : 'en'
    document.body.classList.toggle('open', !!state.panel)
    document.body.classList.toggle('film', state.film)
  }, [state.lang, state.panel, state.film])
  useLayoutEffect(() => {
    const { panel, focus, lang, db } = state
    document.title =
      panel === 'about'
        ? (lang ? 'Об атласе' : 'About the atlas') + ' · BEYOND°'
        : pageTitle(lang, db[panel || focus || ''])
  }, [state.lang, state.panel, state.focus, state.db])
  usePanelFocus(state)
  return (
    <>
      <div id="ui">
        <Header state={state} journey={journey} search={search} searching={searching} />
        {state.measuring && <Ruler state={state} journey={journey} search={search} />}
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
      {searching && <Search state={state} journey={journey} close={() => setSearching(false)} />}
    </>
  )
}
