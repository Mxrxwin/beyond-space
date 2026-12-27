import { createOrbitClock, orbitalRates, defaultRateIndex } from './clock.js'
import { createSurvey, type Survey } from './survey.js'
import {
  camera,
  progressAtSpan,
  stops,
  focusSpan,
  pairScene,
  clamp,
  distantJump,
  flightEase,
  flightDuration,
  flightScene,
} from './camera.js'
import { LY, AU, distance, canMeasure } from './orbits.js'
import type { Catalog, Language, Scene, Point, Measurement } from './types.js'
import type { renderer } from '../render/render.js'

type Entry = { focus: string | null; panel: string | null; zoom: number }
export type Journey = ReturnType<typeof createJourney>
export type Snapshot = ReturnType<Journey['snapshot']>

function preferredLanguage(): Language {
  try {
    return localStorage.getItem('language') === 'ru' ? 1 : 0
  } catch {
    return 0
  }
}

export function createJourney(db: Catalog, view: ReturnType<typeof renderer>) {
  let dirty = true,
    disposed = false
  function invalidateUI() {
    dirty = true
  }
  let lang = preferredLanguage(),
    hyp = true,
    film = false,
    playing = false,
    audio: AudioContext | undefined,
    muted = true
  let p = 0,
    scrollingBack = false,
    goal = 0,
    focus: string | null = null,
    panel: string | null = null,
    stack: Entry[] = [],
    mouse: Point = [-1, -1],
    measure: Measurement = [],
    framed = false,
    saved = 0,
    zoom = 1,
    zoomTarget = 1
  let lastPaintTime = performance.now()
  let previous = performance.now(),
    renderedFocus: string | null = null,
    renderedProgress = 0,
    flight: {
      from: Scene
      source: string | null
      sourceProgress: number
      anchor?: string
      elapsed: number
      duration?: number
      distant?: boolean
      shift: number
      offset: number
      opacity: number
      panel?: boolean
    } | null = null,
    opacity = 1,
    shift = 0,
    verticalOffset = 0,
    sheetFraction = 0,
    clock = 0,
    lastLabel = '',
    lastFrame = 0
  let scene = { span: camera(0).span, origin: db.earth.pos }
  const orbits = createOrbitClock(db)
  let orbitRunning = true,
    rateIndex = defaultRateIndex,
    suspended = false
  let lastDataUpdate = 0
  function setRate(index: number) {
    if (!Number.isInteger(index) || !orbitalRates[index]) return
    rateIndex = index
    invalidateUI()
  }
  function toggleOrbits() {
    orbitRunning = !orbitRunning
    invalidateUI()
  }
  function suspendOrbits(hidden: boolean) {
    suspended = hidden
    if (!hidden) {
      previous = lastPaintTime = lastFrame = performance.now()
      invalidateUI()
    }
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let survey: Survey | undefined, pendingSurvey: Promise<Survey | null> | undefined
  function loadSurvey() {
    if (!pendingSurvey)
      pendingSurvey = import('../data/sky-data.js')
        .then((data) => {
          if (disposed) return null
          survey = createSurvey(
            data,
            Object.values(db).filter((o) => o.type === 'star'),
          )
          view.useSurvey(survey)
          if (panel && db[panel]?.type === 'star' && panel !== 'sun') show(panel)
          return survey
        })
        .catch((error) => {
          console.warn('Additional stars unavailable', error)
          return null
        })
    return pendingSurvey
  }
  function resolveObject(id: string) {
    if (!db[id] && survey && id.startsWith('hip-')) {
      const star = survey.card(id)
      if (star) db[id] = star
    }
    return db[id]
  }
  function route() {
    const id = panel || focus
    history.replaceState(
      null,
      '',
      location.protocol === 'file:'
        ? '#' + (id || '')
        : location.pathname + location.search + (id ? '#' + id : ''),
    )
  }
  function show(id: string | null) {
    panel = id

    if (id) {
      const current = resolveObject(id)
      if (current?.type === 'star' && id !== 'sun') {
        if (!survey) loadSurvey()
        else if (!current.neighbours) {
          current.neighbours = survey.nearest(current.pos)
          current.neighbours.forEach(resolveObject)
        }
      }
    }
    route()
    invalidateUI()
  }
  function transition() {
    // Follow both endpoints as their orbits advance. Interrupted flights
    // start at the actual intermediate camera position.
    const previousTarget = renderedFocus ?? 'earth'
    const anchor = scene.origin === db[previousTarget].pos ? previousTarget : undefined
    flight = reduce
      ? null
      : {
          from: scene,
          source: renderedFocus,
          sourceProgress: renderedProgress,
          elapsed: 0,
          anchor,
          shift,
          offset: verticalOffset,
          opacity,
        }
  }
  function play(on: boolean) {
    if (on) {
      if (focus) home()
      show(null)
      tool(false)
      if (p > 0.999) p = goal = 0
    }
    playing = on
    invalidateUI()
  }
  function framePair(on: boolean) {
    if (framed === on || (on && measure.length !== 2)) return
    transition()
    framed = on
    invalidateUI()
  }
  function measurePair(first: string, second: string) {
    if (!measure.active || first === second || !canMeasure(first) || !canMeasure(second)) return
    if (!hyp && (first === 'oort' || second === 'oort')) return
    const a = resolveObject(first)
    const b = resolveObject(second)
    if (!a || !b) return
    measure.splice(0, measure.length, first, second)
    // A group and its central body may share a position. Keep the view in
    // that case, just as the ruler omits its framing control.
    framePair(distance(a.pos, b.pos) > 0)
    invalidateUI()
  }
  function tool(on: boolean) {
    framePair(false)
    measure = []
    measure.active = on
    if (on) {
      playing = false
      show(null)
    }

    invalidateUI()
  }
  function visit(id: string, infoOnly = false) {
    if (measure.active && !canMeasure(id)) return
    if (measure.active && measure.length === 1) return measurePair(measure[0], id)
    const o = resolveObject(id)
    if (!o || (!hyp && id === 'oort')) return
    if (measure.active) {
      framePair(false)
      measure.splice(0, measure.length, id)
      invalidateUI()
      return
    }
    play(false)
    // The opening journey is already centred on Earth. Inspecting it
    // must not create a second, bounded zoom track or a redundant Back.
    if (id === 'earth' && !focus && p < 0.025) {
      goal = p
      show(id)
      return
    }
    if (id === 'solar' && focus && infoOnly) {
      show(id)
      return
    }
    if (!infoOnly && id === focus && o.type === 'group' && o.parent) zoomTarget = 1
    if (!infoOnly && id !== focus) {
      transition()
      if (!focus) {
        saved = p
        goal = p
      }
      stack.push({ focus, panel, zoom })
      focus = id
      zoom = zoomTarget = 1
    }
    show(id)
  }
  function back() {
    if (measure.active) return tool(false)
    if (!focus) {
      show(null)
      return
    }
    const prev = stack.pop()
    transition()
    focus = prev?.focus || null
    zoom = zoomTarget = prev?.zoom || 1
    if (!focus) p = goal = saved
    show(prev?.panel || null)
  }
  function home() {
    framePair(false)
    if (focus) {
      transition()
      p = goal = saved
    }
    focus = null
    zoom = zoomTarget = 1
    stack = []
    show(null)
  }
  function cinematic(v: boolean) {
    film = v
    invalidateUI()
    if (v) {
      show(null)
      tool(false)
    }
  }
  function pinch(ratio: number) {
    if (ratio > 0 && Number.isFinite(ratio) && ratio !== 1) scrub(0, ratio)
  }
  function scrub(delta: number, ratio?: number) {
    framePair(false)
    if (playing) play(false)
    // The CMB search result is the final timeline view, not a zoomable body.
    if (focus === 'cmb') {
      home()
      p = goal = 1
    }
    if (!focus && panel) show(null)
    if (focus) {
      const o = db[focus],
        native = focusSpan(o, db)
      const min =
        o.type === 'group' && o.parent
          ? 0.06
          : o.d && ['sun', 'jupiter', 'earth'].includes(focus)
            ? (o.d * 1.42) / native
            : 0.7
      const stellar = o.type === 'star' && focus !== 'sun'
      const max = stellar
        ? Math.max(1000 * LY, Math.hypot(...o.pos) * 0.8) / native
        : focus === 'sun'
          ? 440
          : focus === 'earth'
            ? 80
            : 32
      const next = zoomTarget * (ratio ?? Math.exp(delta * (stellar ? 54 : 27)))
      if (focus === 'earth' && next > max) {
        // A return to Earth from another object keeps its history until
        // zooming past the Moon. Carry the current scale and any overshoot.
        const current = progressAtSpan(native * zoom)
        home()
        flight = null
        p = current
        goal = progressAtSpan(native * next)
        return
      }
      zoomTarget = clamp(next, min, max)
    } else goal = ratio ? progressAtSpan(camera(goal).span * ratio) : clamp(goal + delta)
  }

  function click(x: number, y: number) {
    if (film) {
      cinematic(false)
      return
    }
    const id = view.hit(x, y)
    if (id) visit(id, id === 'solar' && p < 0.47)
    else if (panel) show(null)
  }

  function language() {
    lang = lang ? 0 : 1
    try {
      localStorage.setItem('language', lang ? 'ru' : 'en')
    } catch {
      /* Storage can be disabled for local files. */
    }
    invalidateUI()
    if (panel) show(panel)
  }
  function hypotheses() {
    hyp = !hyp
    if (!hyp && (focus === 'oort' || panel === 'oort')) home()
    if (!hyp && measure.includes('oort')) tool(false)
    invalidateUI()
  }

  function reset() {
    orbits.move(0)
    home()
    play(false)
    goal = 0
    tool(false)
  }

  function about() {
    play(false)
    tool(false)
    show('about')
  }

  function seek(v: number) {
    framePair(false)
    if (focus) home()
    if (panel) show(null)
    play(false)
    goal = v
  }

  async function sound() {
    if (!audio) {
      audio = new AudioContext()
      const mix = audio.createGain()
      mix.gain.value = 0.045
      mix.connect(audio.destination)
      for (const [i, f] of [73.42, 110, 146.83, 220.4, 277.18, 329.63].entries()) {
        const osc = audio.createOscillator(),
          amp = audio.createGain(),
          lfo = audio.createOscillator(),
          mod = audio.createGain()
        osc.frequency.value = f
        amp.gain.value = 0.21
        mod.gain.value = 0.19
        lfo.frequency.value = 0.025 + i * 0.009
        lfo.connect(mod).connect(amp.gain)
        osc.connect(amp).connect(mix)
        lfo.start()
        osc.start()
      }
    }
    if (muted) await audio.resume()
    else await audio.suspend()
    muted = !muted
    invalidateUI()
  }

  function keydown(
    e: Pick<
      KeyboardEvent,
      'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'repeat' | 'preventDefault'
    >,
    onSlider = false,
  ) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      if (film) cinematic(false)
      else if (measure.active) tool(false)
      else if (panel) show(null)
      else back()
    } else if (['Backspace', 'Delete'].includes(e.key)) {
      e.preventDefault()
      back()
    } else if (e.key === 'Home') {
      e.preventDefault()
      home()
    } else if (e.key === ' ') {
      e.preventDefault()
      if (!e.repeat) play(!playing)
    } else if (e.code === 'KeyC') cinematic(!film)
    else if (e.key.startsWith('Arrow') && !onSlider) {
      e.preventDefault()
      scrub(['ArrowDown', 'ArrowRight'].includes(e.key) ? 0.018 : -0.018)
    }
  }
  async function deepLink() {
    const id = location.hash.slice(1)
    if (/^hip-\d+$/.test(id)) {
      await loadSurvey()
      if (disposed || location.hash.slice(1) !== id) return
      resolveObject(id)
    }
    if (!id) return home()
    if ((!Object.hasOwn(db, id) && id !== 'about') || (id === 'oort' && !hyp)) return
    if (measure.active) tool(false)
    if (film) cinematic(false)
    if (playing) play(false)
    if (id === 'about') return show(id)
    if (
      id === 'cmb' ||
      id === 'solar' ||
      id === 'oort' ||
      id === 'near' ||
      id === 'web' ||
      id === 'local' ||
      id === 'inner'
    ) {
      if (focus) home()
      p = goal = stops.find((t) => t[2] === id)![0]
      show(id)
    } else visit(id)
  }

  function snapshot() {
    const cam = camera(p, hyp)
    return {
      db,
      lang,
      hyp,
      film,
      playing,
      muted,
      focus,
      panel,
      measure: [...measure],
      measuring: !!measure.active,
      framed,
      orbitDays: orbits.days,
      orbitRunning,
      rateIndex,
      id: focus || cam.id,
      step: cam.n,
      scrollingBack,
      end: (focus || cam.id) === 'cmb' && (!flight || renderedProgress >= 0.986),
      hint: p < 0.025 && !focus && !playing,
    }
  }
  function draw(
    now: number,
    drawerWidth: number,
    height: number,
    width = height,
    rulerHeight = Math.min(height / 2, 420),
  ) {
    const dt = clamp((now - previous) / 1000, 0, 0.08)
    previous = now
    if (playing) {
      goal = Math.min(1, goal + dt / 105)
      if (goal === 1) play(false)
    }
    const mix = reduce ? 1 : 1 - Math.exp(-dt * 9)
    if (!pendingSurvey && (p > 0.305 || goal > 0.4)) loadSurvey()
    zoom *= Math.exp(Math.log(zoomTarget / zoom) * mix)
    if (Math.abs(zoomTarget - zoom) < 0.0001) zoom = zoomTarget
    if (p !== goal) scrollingBack = goal < p
    p += (goal - p) * mix
    if (Math.abs(goal - p) < 0.000025) p = goal
    // Leave the default ruler position clear without moving objects when the panel is dragged.
    const side = framed && width > 680 ? Math.min(width * 0.46, 388) : 0
    const compact = width <= 680
    const sheet = compact && panel
    const on = panel && !compact ? drawerWidth : side
    // The resting sheet covers the lower 44% of the screen. Expanding it
    // temporarily overlays the scene without starting another camera move.
    const top = Math.min(focus ? 152 : 104, height * 0.27)
    const bottom = height * 0.56
    // Fit the pair in the space between the toolbar and the live sheet,
    // including the fold animation. The desktop ruler still sits on the right.
    const rulerTop = 100
    const pairHeight = framed && compact ? Math.max(1, height - rulerHeight - rulerTop) : height
    const offset = sheet
      ? (top + bottom) / 2 - height * 0.477
      : framed && compact
        ? rulerTop + pairHeight / 2 - height * 0.477
        : 0
    const openFraction = sheet ? 1 : 0
    sheetFraction += (openFraction - sheetFraction) * mix
    if (Math.abs(openFraction - sheetFraction) < 0.001) sheetFraction = openFraction
    verticalOffset += (offset - verticalOffset) * mix
    if (Math.abs(offset - verticalOffset) < 0.2) verticalOffset = offset
    shift += (on - shift) * mix
    if (Math.abs(on - shift) < 0.2) shift = on
    const cam = camera(p, hyp),
      id = focus || cam.id,
      o = db[id]
    if (
      !dirty &&
      now - lastFrame < 31 &&
      !playing &&
      zoom === zoomTarget &&
      p === goal &&
      shift === on &&
      verticalOffset === offset &&
      !flight
    )
      return
    if (orbitRunning && !suspended && lastFrame) {
      orbits.move(orbits.days + orbitalRates[rateIndex] * clamp((now - lastFrame) / 1000, 0, 0.08))
    }
    lastFrame = now
    const span = focus ? focusSpan(o, db) * zoom : cam.span,
      origin = focus ? o.pos : db.earth.pos
    if (!reduce) clock += clamp((now - lastPaintTime) / 1000, 0, 0.08)
    lastPaintTime = now
    // Fit the globe on narrow screens. The rendered span also drives the
    // scale bar and hit testing. Pair framing already accounts for width.
    const available = height * 0.65
    // A flight already interpolates its full span. Use the final sheet
    // size there so a second easing curve cannot reverse the last frames.
    const sheetMix = flight ? openFraction : sheetFraction
    const area = available + ((bottom - top) * 1.15 - available) * sheetMix
    const viewport = compact ? Math.min(width * 1.18, area) : height
    const destination = framed
      ? pairScene(db[measure[0]], db[measure[1]], width - side, height, pairHeight)
      : { span: span * (height / Math.max(1, viewport)), origin }
    renderedFocus = framed || focus === 'cmb' ? null : focus
    renderedProgress = framed ? 0 : focus === 'cmb' ? 1 : p
    opacity = 1
    if (flight) {
      const from = flight.anchor ? { span: flight.from.span, origin: db[flight.anchor].pos } : flight.from
      flight.distant ??= distantJump(from, destination, width / height)
      flight.duration ??= flight.distant ? 0.74 : flightDuration(from, destination)
      const progress = flight.elapsed / flight.duration
      const t = flightEase(progress)
      // Match the drawer offset to the pan so a point left of centre
      // never moves away first when the card opens on the right.
      flight.panel ??= !!panel
      if (flight.panel === !!panel) {
        shift = flight.shift + (on - flight.shift) * t
        verticalOffset = flight.offset + (offset - flight.offset) * t
      }
      if (flight.distant) {
        // Keep both close-ups at their native scales. The sky stays
        // visible across the cut and no empty space has to be traversed.
        const leaving = progress < 0.5
        scene = leaving ? from : destination
        opacity = flightEase(Math.abs(2 * progress - 1)) * (leaving ? flight.opacity : 1)
      } else {
        scene = flightScene(from, destination, progress)
        opacity = flight.opacity + (1 - flight.opacity) * t
      }
      if (progress >= 1) flight = null
      else {
        // Keep the departure object's rendering rules while it is nearer.
        const timelineLimit = Math.max(
          flight.source ? 0 : flight.sourceProgress,
          renderedFocus ? 0 : renderedProgress,
        )
        const nearStart = distance(scene.origin, from.origin)
        const nearEnd = distance(scene.origin, destination.origin)
        const leaving = nearStart === nearEnd ? progress < 0.5 : nearStart < nearEnd
        if (leaving) {
          renderedFocus = flight.source
          renderedProgress = flight.sourceProgress
        }
        // The oldest light belongs at the far end of the scale. Drive its
        // blend by the actual view on both the outbound and return legs.
        if (timelineLimit > 0.83 && scene.span > 6e7 * LY) {
          renderedFocus = null
          renderedProgress = Math.min(timelineLimit, progressAtSpan((scene.span * viewport) / height))
        }
        flight.elapsed += dt
      }
    } else scene = destination
    view.paint({
      ...scene,
      opacity,
      lang,
      focus: renderedFocus,
      hyp,
      p: renderedProgress,
      shift,
      verticalOffset,
      time: clock,
      orbitDays: orbitRunning ? orbits.days : undefined,
      film,
      mouse,
      measure,
      reduce,
    })

    const label = [id, cam.n, renderedProgress >= 0.986, p < 0.025].join('/')
    // The ruler and Solar System distances change as the bodies move.
    // Keep other React views independent of the animation loop.
    const movingCard = panel && (panel === 'sun' || ['moon', 'planet', 'dwarf'].includes(db[panel]?.type))
    if (orbitRunning && (measure.length === 2 || movingCard) && now - lastDataUpdate >= 200) {
      dirty = true
      lastDataUpdate = now
    }
    const state = dirty || label !== lastLabel ? snapshot() : null
    dirty = false
    lastLabel = label
    const hidden =
      !framed &&
      (id === 'cmb' ||
        !!(
          focus &&
          !o.d &&
          (o.type === 'quasar' || o.type === 'exoplanet' || (o.type === 'star' && scene.span < LY * 0.01))
        ))
    const km = (scene.span * (compact ? 74 : 125)) / height,
      unit = km >= LY * 0.1 ? LY : km >= AU * 0.1 ? AU : 1
    const base = unit * 10 ** Math.floor(Math.log10(km / unit))
    const value = base * (km / base >= 5 ? 5 : km / base >= 2 ? 2 : 1)

    return { state, p, value, width: (value / scene.span) * height, hidden, lang }
  }
  function dispose() {
    disposed = true
    view.dispose()
    void audio?.close()
  }
  return {
    snapshot,
    // Input can cross several wheel positions between two rendered frames.
    get rateIndex() {
      return rateIndex
    },
    setRate,
    toggleOrbits,
    suspendOrbits,
    draw,
    deepLink,
    loadSurvey,
    keydown,
    visit,
    back,
    home,
    cinematic,
    scrub,
    pinch,
    click,
    language,
    hypotheses,
    play,
    reset,
    tool,
    framePair,
    measurePair,
    about,
    seek,
    sound,
    dispose,
    close: () => show(null),
    move: (x: number, y: number) => {
      mouse = [x, y]
    },
    title: () => visit(focus || camera(p, hyp).id, true),
  }
}
