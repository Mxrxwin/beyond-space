import { createSurvey } from './survey.js'
import { catalog, types } from './catalog.js'
import { camera, stops, focusSpan, clamp } from './camera.js'
import { distance, LY, AU } from './orbits.js'
import { renderer } from './render.js'
import { details, length } from './details.js'

const $ = (id) => document.getElementById(id),
  db = catalog(),
  view = renderer(db)
const paths = {
  play: '<path fill="currentColor" d="M6 3L21 12L6 21Z"/>',
  pause: '<path stroke-width="4" d="M8 4V20M16 4V20"/>',
  ruler: '<path d="M3 15L15 3L21 9L9 21Z M6 12L8 14M9 9L12 12M12 6L14 8"/>',
  hyp: '<ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-40 12 12)"/><circle cx="12" cy="12" r="7.5" stroke-dasharray="19 5"/>',
  sound:
    '<path d="M9 17V5L20 3V15 M9 9L20 7"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="17" cy="15.5" rx="3" ry="2.5"/>',
  cinema: '<path d="M3 9V4H9M15 4H21V9M21 15V20H15M9 20H3V15"/>',
  about: '<circle cx="12" cy="12" r="9"/><path d="M12 11V16M12 7.5V8"/>',
  arrow: '<path d="M5 19L19 5M6 5H19V18"/>',
  close: '<path d="M5 5L19 19M5 19L19 5"/>',
  back: '<path d="M20 12H4L11 5M4 12L11 19"/>',
  home: '<circle cx="12" cy="12" r="7"/><path d="M12 1V6M12 18V23M1 12H6M18 12H23"/>',
  url: '<path d="M10 13A5 5 0 0 0 17 13L21 9A5 5 0 0 0 14 2L11 5 M14 11A5 5 0 0 0 7 11L3 15A5 5 0 0 0 10 22L13 19"/>',
  mouse: '<rect x="5" y="1" width="14" height="22" rx="7"/><path class="wheel" d="M12 6V9"/>',
}
const icon = (id) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  paths[id] +
  '</svg>'
function preferredLanguage() {
  try {
    return +(localStorage.getItem('language') === 'ru')
  } catch {
    return 0
  }
}
let lang = preferredLanguage(),
  hyp = true,
  film = false,
  playing = false,
  audio,
  muted = true
let p = 0,
  goal = 0,
  focus = null,
  panel = null,
  stack = [],
  mouse = [-1, -1],
  measure = [],
  saved = 0,
  zoom = 1,
  zoomTarget = 1
let lastPaintTime = performance.now()
let previous = performance.now(),
  motion = 0,
  shift = 0,
  from = null,
  clock = 0,
  lastLabel = '',
  lastFrame = 0
let scene = { span: camera(0).span, origin: db.earth.pos }
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const tr = (a, b) => (lang ? b : a)
let survey, pendingSurvey
function loadSurvey() {
  if (!pendingSurvey)
    pendingSurvey = import('./sky-data.js')
      .then((data) => {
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
function resolveObject(id) {
  if (!db[id] && survey && id.startsWith('hip-')) {
    const star = survey.card(id)
    if (star) db[id] = star
  }
  return db[id]
}
const pad = (n) => String(n).padStart(2, '0')
function button(id, a, b, symbol = id, text = false) {
  const el = $(id),
    label = tr(a, b)
  el.innerHTML = icon(symbol) + (text ? label : '')
  el.setAttribute('aria-label', label)
  if (!text && el.closest('nav')) el.dataset.tip = label
  else el.title = label
}
function controls() {
  document.documentElement.lang = lang ? 'ru' : 'en'
  button(
    'play',
    playing ? 'Pause' : 'Autoplay',
    playing ? 'Пауза' : 'Автопрокрутка',
    playing ? 'pause' : 'play',
  )
  button('ruler', 'Measure distance', 'Измерить расстояние')
  button(
    'hyp',
    hyp ? 'Hide hypotheses' : 'Show hypotheses',
    hyp ? 'Скрыть гипотезы' : 'Показать гипотезы',
  )
  button('sound', muted ? 'Sound on' : 'Mute', muted ? 'Включить музыку' : 'Выключить музыку')
  button('cinema', 'Cinema mode · C', 'Кинорежим · C')
  button('exit', 'Exit · Esc', 'Выйти · Esc', 'close')
  button('about', 'About the atlas', 'Об атласе')
  button('url', 'Copy link', 'Скопировать ссылку', 'url', true)
  button('close', 'Close', 'Закрыть')
  button('home', 'Main journey', 'К основному скроллу', 'home', true)
  button('back', 'Back', 'Назад', 'back', true)
  $('lang').textContent = lang ? 'RU' : 'EN'
  $('lang').title = tr('Русский', 'English')
  $('hyp').setAttribute('aria-pressed', hyp)
  $('sound').setAttribute('aria-pressed', !muted)
  $('ruler').setAttribute('aria-pressed', !!measure.active)
  $('hint').innerHTML = icon('mouse') + tr('Scroll to explore', 'Прокрути, чтобы начать')
  $('endLabel').textContent = tr('Diameter of the observable universe', 'Диаметр наблюдаемой Вселенной')
  $('billion').textContent = tr('93,000,000,000', '93 000 000 000')
  $('ly').textContent = tr('Light years', 'Световых лет')
  $('learn').innerHTML = tr('Learn more', 'Подробнее') + icon('arrow')
  $('seek').setAttribute('aria-label', tr('Scale', 'Масштаб'))
  $('history').hidden = !focus
  lastLabel = ''
}
function route() {
  let id = panel || focus
  history.replaceState(
    null,
    '',
    location.protocol === 'file:'
      ? '#' + (id || '')
      : location.pathname + location.search + (id ? '#' + id : ''),
  )
}
function show(id) {
  panel = id
  document.body.classList.toggle('open', !!id)
  const drawer = $('drawer'),
    article = drawer.querySelector('article')
  drawer.inert = !id
  if (id) {
    const current = resolveObject(id)
    if (current?.type === 'star' && id !== 'sun') {
      if (!survey) loadSurvey()
      else if (!current.neighbours) {
        current.neighbours = survey.nearest(current.pos)
        current.neighbours.forEach(resolveObject)
      }
    }
    article.innerHTML = id === 'about' ? about() : details(db[id], db, lang, icon, hyp)
    const img = article.querySelector('img')
    if (img) img.onerror = () => img.parentElement.remove()
    drawer.scrollTop = 0
    button('url', 'Copy link', 'Скопировать ссылку', 'url', true)
  }
  route()
}
function about() {
  return (
    '<div class="eyebrow">Beyond Space · 03</div><h1>BEYOND°</h1><p>' +
    tr(
      'Scroll from Earth to the oldest light we can see. Click a body to visit it. Click the current title for its details.',
      'Прокручивай от Земли к древнейшему доступному свету. Клик по объекту переносит к нему, по названию внизу открывает описание.',
    ) +
    '</p><p>' +
    tr(
      'Backspace / Delete steps back. Home returns to your journey. Space toggles autoplay. C hides the controls. Esc closes a panel or leaves cinema mode.',
      'Backspace / Delete возвращает на шаг. Home — к путешествию. Пробел запускает автопрокрутку. C скрывает управление. Esc закрывает панель или выводит из кинорежима.',
    ) +
    '</p><h3>' +
    tr('Map data', 'Данные карты') +
    '</h3><p>' +
    tr(
      'Distances use 3D positions. The screen is an orthographic projection. Small dots are markers. Planet positions are calculated on load. Moon orbits are approximate.',
      'Расстояния рассчитаны в трёх измерениях. Вид на экране — ортографическая проекция. Точки обозначают мелкие объекты. Планеты рассчитаны на дату загрузки, орбиты спутников приближённые.',
    ) +
    '</p><p>' +
    tr(
      'Background stars, galaxy shapes and filaments are illustrations. The catalogue is a selection. The ruler measures between centres.',
      'Фоновые звёзды, форма галактик и нити показаны условно. Каталог выборочный. Линейка измеряет расстояния между центрами.',
    ) +
    '</p><small>' +
    new Date().toISOString().slice(0, 10) +
    ' UTC · JPL · NASA · ESA<br>DSS2 / STScI · CDS HiPS2FITS<br>Radio images · EHT Collaboration / ESO<br>Star &amp; Messier tables · Wikipedia contributors, CC BY-SA 4.0<br>Textures © Solar System Scope, CC BY 4.0<br>CMB © ESA and the Planck Collaboration, CC BY-SA 3.0 IGO</small><a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope ↗</a><a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html" target="_blank" rel="noopener">NASA JPL ↗</a><a href="https://en.wikipedia.org/wiki/Lists_of_stars_by_constellation" target="_blank" rel="noopener">HIP · Wikipedia ↗</a><a href="https://en.wikipedia.org/wiki/List_of_Messier_objects" target="_blank" rel="noopener">Messier · Wikipedia ↗</a><a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0 ↗</a>'
  )
}
function transition() {
  from = scene
  motion = reduce ? 0 : 1
}
function play(on) {
  if (on) {
    if (focus) home()
    show(null)
    tool(false)
    if (p > 0.999) p = goal = 0
  }
  playing = on
  controls()
}
function tool(on) {
  measure = []
  measure.active = on
  if (on) {
    playing = false
    show(null)
  }
  $('measure').hidden = !on
  if (on) {
    $('measure').innerHTML =
      '<span>' +
      tr('Select two objects', 'Выбери два объекта') +
      '</span><button aria-label="Close">' +
      icon('close') +
      '</button>'
  }
  controls()
}
function visit(id, infoOnly = false) {
  const o = resolveObject(id)
  if (!o || (!hyp && id === 'oort')) return
  if (measure.active) {
    if (measure.length === 2) measure.length = 0
    if (!measure.includes(id)) measure.push(id)
    updateMeasure()
    return
  }
  play(false)
  if (id === 'solar' && focus && infoOnly) {
    show(id)
    return
  }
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
  controls()
}
function updateMeasure() {
  let [a, b] = measure.map((k) => db[k])
  $('measure').querySelector('span').textContent = b
    ? a.names[lang] + ' ↔ ' + b.names[lang] + ' · ' + length(distance(a.pos, b.pos), lang)
    : a
      ? a.names[lang] + ' · ' + tr('Select a second object', 'Выбери второй объект')
      : tr('Select two objects', 'Выбери два объекта')
}
function back() {
  if (!focus) {
    show(null)
    return
  }
  let prev = stack.pop()
  transition()
  focus = prev?.focus || null
  zoom = zoomTarget = prev?.zoom || 1
  if (!focus) p = goal = saved
  show(prev?.panel || null)
  controls()
}
function home() {
  if (focus) {
    transition()
    p = goal = saved
  }
  focus = null
  zoom = zoomTarget = 1
  stack = []
  show(null)
  controls()
}
function cinematic(v) {
  film = v
  document.body.classList.toggle('film', film)
  $('exit').hidden = !film
  if (v) {
    show(null)
    tool(false)
  }
}
function scrub(delta) {
  if (playing) play(false)
  if (!focus && panel) show(null)
  if (focus) {
    const o = db[focus],
      native = focusSpan(o, db)
    const min = o.d && ['sun', 'jupiter', 'earth'].includes(focus) ? (o.d * 1.42) / native : 0.7
    const stellar = o.type === 'star' && focus !== 'sun'
    const max = stellar
      ? Math.max(1000 * LY, Math.hypot(...o.pos) * 0.8) / native
      : focus === 'sun'
        ? 440
        : focus === 'earth'
          ? 80
          : 32
    zoomTarget = clamp(zoomTarget * Math.exp(delta * (stellar ? 54 : 27)), min, max)
  } else goal = clamp(goal + delta)
}
$('world').addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    scrub(clamp(e.deltaY * (e.deltaMode ? 17 : 1) * 0.00015, -0.075, 0.075))
  },
  { passive: false },
)
$('world').onclick = (e) => {
  if (film) {
    cinematic(false)
    return
  }
  const id = view.hit(e.clientX, e.clientY)
  if (id) visit(id, id === 'solar' && p < 0.47)
  else if (panel) show(null)
}
let fade
document.onpointermove = (e) => {
  mouse = [e.clientX, e.clientY]
  if (film) {
    document.body.classList.add('active')
    clearTimeout(fade)
    fade = setTimeout(() => document.body.classList.remove('active'), 1800)
  }
}
$('lang').onclick = () => {
  lang = 1 - lang
  try {
    localStorage.setItem('language', lang ? 'ru' : 'en')
  } catch {
    /* Storage can be disabled for local files. */
  }
  controls()
  if (panel) show(panel)
  if (measure.active) updateMeasure()
}
$('hyp').onclick = () => {
  hyp = !hyp
  if (!hyp && (focus === 'oort' || panel === 'oort')) home()
  if (!hyp && measure.includes('oort')) tool(false)
  controls()
}
$('play').onclick = () => play(!playing)
$('cinema').onclick = () => cinematic(true)
$('exit').onclick = () => cinematic(false)
$('brand').onclick = () => {
  home()
  play(false)
  goal = 0
  tool(false)
}
$('ruler').onclick = () => tool(!measure.active)
$('measure').onclick = () => tool(false)
$('about').onclick = () => {
  play(false)
  tool(false)
  show('about')
}
$('back').onclick = back
$('home').onclick = home
$('close').onclick = () => show(null)
$('name').onclick = () => visit(focus || camera(p, hyp).id, true)
$('learn').onclick = () => visit('cmb', true)
$('drawer').onclick = (e) => {
  let id = e.target.closest('[data-object]')?.dataset.object
  if (id) visit(id)
}
$('url').onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href)
    $('url').textContent = tr('Copied', 'Скопировано')
  } catch {
    window.prompt(tr('Copy link', 'Ссылка'), location.href)
  }
}
$('markers').innerHTML = stops.map(([v]) => '<b style="left:' + v * 100 + '%"></b>').join('')
$('seek').oninput = (e) => {
  let v = Number(e.target.value) / 10000
  if (focus) home()
  if (panel) show(null)
  play(false)
  goal = v
}
$('sound').onclick = async () => {
  if (!audio) {
    audio = new AudioContext()
    let mix = audio.createGain()
    mix.gain.value = 0.045
    mix.connect(audio.destination)
    for (const [i, f] of [73.42, 110, 146.83, 220.4, 277.18, 329.63].entries()) {
      let osc = audio.createOscillator(),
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
  controls()
}
window.onkeydown = (e) => {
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
  else if (e.key.startsWith('Arrow') && e.target !== $('seek')) {
    e.preventDefault()
    scrub(['ArrowDown', 'ArrowRight'].includes(e.key) ? 0.018 : -0.018)
  }
}
async function deepLink() {
  const id = location.hash.slice(1)
  if (/^hip-\d+$/.test(id)) {
    await loadSurvey()
    if (location.hash.slice(1) !== id) return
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
    id === 'inner' ||
    id === 'kuiper'
  ) {
    if (focus) home()
    p = goal = id === 'kuiper' ? 0.37 : stops.find((t) => t[2] === id)[0]
    show(id)
  } else visit(id)
}
function draw(now) {
  requestAnimationFrame(draw)
  const dt = Math.min(0.08, (now - previous) / 1000)
  previous = now
  if (playing) {
    goal = Math.min(1, goal + dt / 105)
    if (goal === 1) play(false)
  }
  const mix = reduce ? 1 : 1 - Math.exp(-dt * 9)
  if (!pendingSurvey && (p > 0.305 || goal > 0.4)) loadSurvey()
  zoom *= Math.exp(Math.log(zoomTarget / zoom) * mix)
  if (Math.abs(zoomTarget - zoom) < 0.0001) zoom = zoomTarget
  p += (goal - p) * mix
  if (Math.abs(goal - p) < 0.000025) p = goal
  const on = panel ? $('drawer').offsetWidth : 0
  shift += (on - shift) * mix
  if (Math.abs(on - shift) < 0.2) shift = on
  const cam = camera(p, hyp),
    id = focus || cam.id,
    o = db[id]
  const span = focus ? focusSpan(o, db) * zoom : cam.span,
    origin = focus ? o.pos : db.earth.pos
  const a = motion * motion * (3 - 2 * motion)
  if (now - lastFrame < 31 && !playing && zoom === zoomTarget && p === goal && shift === on && !motion)
    return
  lastFrame = now
  if (!reduce) clock += Math.min(0.08, (now - lastPaintTime) / 1000)
  lastPaintTime = now
  if (motion) {
    const peak = Math.max(from.span, span, distance(from.origin, origin) * 2)
    const t = 1 - a
    const extent = t < 0.5 ? from.span * (peak / from.span) ** (t * 2) : span * (peak / span) ** (a * 2)
    const travel = clamp((t - 0.38) / 0.24)
    scene = {
      span: extent,
      origin: travel === 1 ? origin : origin.map((v, j) => from.origin[j] * (1 - travel) + v * travel),
    }
    motion = Math.max(0, motion - dt / 1.05)
  } else scene = { span, origin }
  view.paint({ ...scene, lang, focus, hyp, p, shift, time: clock, film, mouse, measure })
  let label = id + lang + cam.n
  if (lastLabel !== label) {
    lastLabel = label
    $('category').textContent =
      id === 'earth'
        ? tr('Terrestrial planet', 'Планета земной группы')
        : id === 'solar'
          ? tr('Planetary system', 'Планетная система')
          : types[o.type][lang]
    $('name').innerHTML = o.names[lang] + icon('arrow')
    $('step').innerHTML = '<span>' + pad(cam.n + 1) + '</span> / ' + stops.length
  }
  $('hint').style.opacity = p < 0.025 && !focus && !playing ? 1 : 0
  $('end').hidden = !!focus || p < 0.986
  $('meta').hidden = !$('end').hidden
  $('scale').hidden =
    !$('end').hidden ||
    !!(focus && !o.d && (o.type === 'quasar' || (o.type === 'star' && scene.span < LY * 0.01)))
  $('rail').style.setProperty('--pos', p * 100 + '%')
  $('seek').value = Math.round(p * 10000)
  let km = (scene.span * 125) / innerHeight,
    unit = km >= LY * 0.1 ? LY : km >= AU * 0.1 ? AU : 1
  let base = unit * 10 ** Math.floor(Math.log10(km / unit))
  let value = base * (km / base >= 5 ? 5 : km / base >= 2 ? 2 : 1)
  $('units').textContent = length(value, lang)
  $('bar').style.width = (value / scene.span) * innerHeight + 'px'
}
controls()
window.onhashchange = deepLink
if (location.hash) deepLink()
requestAnimationFrame(draw)
