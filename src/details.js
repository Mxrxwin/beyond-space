import { types } from './catalog.js'
import { distance, LY, AU } from './orbits.js'
const wikiNames = {
  solar: 'Solar System',
  inner: 'Terrestrial planet',
  sgr: 'Sagittarius A*',
  m87star: 'Messier 87',
  web: 'Large-scale structure of the universe',
  cmb: 'Observable universe',
  near: 'List of nearest stars',
  galilean: 'Galilean moons',
  moon: 'Moon',
  mercury: 'Mercury (planet)',
  j0313: 'J0313−1806',
  alpha: 'Alpha Centauri',
  milky: 'Milky Way',
  pleiades: 'Pleiades',
}
const nasa = 'https://science.nasa.gov/'
const topics = {
  star: 'universe/stars/',
  galaxy: 'universe/galaxies/',
  quasar: 'universe/galaxies/types/',
  black: 'universe/black-holes/',
  nebula: 'universe/nebulae/',
  cluster: 'universe/galaxies/',
  group: 'solar-system/',
  shell: 'solar-system/oort-cloud/facts/',
  cmb: 'universe/',
}
const links = {
  moon: 'moon/',
  sun: 'sun/',
  earth: 'earth/',
  kuiper: 'solar-system/kuiper-belt/',
  near: 'universe/stars/',
  alpha: 'universe/stars/',
  local: 'universe/galaxies/',
  web: 'universe/galaxies/',
  galilean: 'jupiter/moons/',
}
const photo = {
  earth: 'AS17-148-22727',
  moon: 'AS11-44-6550',
  jupiter: 'PIA02873',
  venus: 'PIA00271',
  neptune: 'PIA01492',
  uranus: 'PIA18182',
  mercury: 'PIA15160',
  saturn: 'PIA11141',
  mars: 'PIA00407',
  europa: 'PIA19048',
  io: 'PIA02308',
  ganymede: 'PIA01667',
  callisto: 'PIA03456',
}
export function format(n, l) {
  return new Intl.NumberFormat(l ? 'ru-RU' : 'en-US', { maximumSignificantDigits: 4 }).format(n)
}
export function length(km, l) {
  const units =
    km >= 1e9 * LY
      ? [LY * 1e9, 'B ly', 'млрд св. лет']
      : km >= 1e6 * LY
        ? [LY * 1e6, 'M ly', 'млн св. лет']
        : km >= LY * 0.08
          ? [LY, 'ly', 'св. лет']
          : km >= AU * 0.1
            ? [AU, 'AU', 'а.е.']
            : [1, 'km', 'км']
  return format(km / units[0], l) + ' ' + units[1 + l]
}
function travel(km, l) {
  let t = km / 299792.458
  let [s, a, b] =
    t >= 31557600
      ? [31557600, 'yr', 'лет']
      : t >= 86400
        ? [86400, 'd', 'дн.']
        : t >= 3600
          ? [3600, 'h', 'ч']
          : t >= 60
            ? [60, 'min', 'мин']
            : [1, 's', 'с']
  return format(t / s, l) + ' ' + [a, b][l]
}
const notes = {
  milky: [
    'Our Sun orbits in a spiral arm about 26,700 light-years from the centre. The view from outside the disk is a reconstruction.',
    'Солнце находится в спиральном рукаве, примерно в 26 700 световых лет от центра. Вид диска со стороны реконструирован.',
  ],
  sgr: [
    'Stars orbit an invisible mass at the heart of our galaxy. The Event Horizon Telescope released an image of its shadow in 2022.',
    'В центре Галактики звёзды обращаются вокруг невидимой массы. В 2022 году Телескоп горизонта событий показал изображение её тени.',
  ],
  m87star: [
    'The first published image of a black hole shadow came from this galaxy in 2019.',
    'В 2019 году астрономы впервые опубликовали изображение тени чёрной дыры в этой галактике.',
  ],
  andromeda: [
    'The nearest large spiral galaxy is visible to the naked eye from a dark sky. Its light has travelled for about 2.5 million years.',
    'Ближайшую крупную спиральную галактику видно невооружённым глазом вдали от городских огней. Свет шёл к нам около 2,5 млн лет.',
  ],
  orion: [
    'A nearby stellar nursery glows as ultraviolet light from young stars ionizes the surrounding gas.',
    'В этой области звездообразования ультрафиолет молодых звёзд заставляет светиться окружающий газ.',
  ],
  crab: [
    'This expanding shell marks the supernova recorded in 1054. A pulsar spins at its centre.',
    'Так выглядит остаток вспышки сверхновой 1054 года. В центре туманности вращается пульсар.',
  ],
  pleiades: [
    'Hot, blue stars illuminate dust in this open cluster. Four members are marked here.',
    'Горячие голубые звёзды освещают пыль в рассеянном скоплении. На карте отмечены четыре участницы.',
  ],
  quasar: [
    'Gas falling towards a supermassive black hole powers this bright galactic nucleus. The disk is illustrative. The distance is comoving.',
    'Вещество, падающее к сверхмассивной чёрной дыре, питает яркое ядро галактики. Диск показан условно. Указано сопутствующее расстояние.',
  ],
  galaxy: [
    'This galaxy contains stars, gas, dust and dark matter bound by gravity. Its shape and orientation are illustrative.',
    'Гравитация объединяет звёзды, газ, пыль и тёмную материю. Форма и ориентация галактики показаны условно.',
  ],
  cluster: [
    'A collection of galaxies held together by gravity. Its diffuse appearance is a reconstruction.',
    'Скопление галактик удерживает гравитация. На карте приведена реконструкция.',
  ],
  star: [
    'The map uses the direction and estimated distance of this source. Its colour approximates its spectral class.',
    'Положение основано на направлении и оценке расстояния до источника. Цвет передаёт его спектральный класс.',
  ],
}
export function details(o, db, l, icon, hyp) {
  const tr = (a, b) => [a, b][l],
    id = o.id,
    name = o.names[l],
    rows = []
  const row = (a, b, val) => rows.push('<div><dt>' + tr(a, b) + '</dt><dd>' + val + '</dd></div>')
  const link = (url, title) =>
    '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + title + icon('arrow') + '</a>'
  const wiki =
    'https://en.wikipedia.org/wiki/' +
    encodeURIComponent((wikiNames[id] || o.names[0]).replaceAll(' ', '_'))
  const src =
    links[id] ||
    (o.type === 'planet' ? id + '/' : o.type === 'moon' ? 'jupiter/moons/' + id + '/' : topics[o.type])
  const dist = distance(o.pos, db.earth.pos)
  if (o.d && !['group', 'shell'].includes(o.type))
    row(
      o.type === 'black' ? 'Horizon Ø (no spin)' : 'Diameter',
      o.type === 'black' ? 'Ø без вращения' : 'Диаметр',
      length(o.d, l),
    )
  if (o.a) row('Orbit radius (mean)', 'Радиус орбиты', length(o.a, l))
  if (o.period) row('Orbital period', 'Период обращения', format(o.period, l) + tr(' days', ' сут.'))
  if (id === 'earth' || id === 'sun' || id === 'solar' || id === 'cmb')
    row(
      'Age',
      'Возраст',
      (id === 'earth' ? '4.54' : id === 'cmb' ? '13.8' : '4.6') + tr(' billion yr', ' млрд лет'),
    )
  if (id === 'earth') {
    row('Mass', 'Масса', '5.97 × 10²⁴ ' + tr('kg', 'кг'))
    row('Axial tilt', 'Наклон оси', '23.44°')
  }
  if (id === 'oort')
    row('Estimated extent', 'Оценка границ', tr('5,000–100,000 AU', '5 000–100 000 а.е.'))
  if (dist && o.type !== 'group' && o.type !== 'shell' && id !== 'cmb') {
    row('From Earth', 'От Земли', length(dist, l))
    if (dist < 1e8 * LY) row('Light travel time', 'Свет в пути', travel(dist, l))
  }
  if (o.extra)
    row(
      ...(o.type === 'black'
        ? ['Mass', 'Масса']
        : id === 'sun'
          ? ['Temperature', 'Температура']
          : o.type === 'star'
            ? ['Spectral class', 'Спектр']
            : ['Designation / z', 'Обозначение / z']),
      o.extra,
    )
  if (o.ra) row('RA / Dec (J2000)', 'RA / Dec (J2000)', o.ra.toFixed(3) + '° / ' + o.dec.toFixed(3) + '°')
  const children = (o.children || []).filter((k) => hyp || k !== 'oort')
  const list = children
    .map((k) => '<button data-object="' + k + '">' + db[k].names[l] + icon('arrow') + '</button>')
    .join('')
  const img = photo[id],
    srcImage =
      id === 'cmb'
        ? 'assets/cmb.webp'
        : img
          ? 'https://images-assets.nasa.gov/image/' + img + '/' + img + '~medium.jpg'
          : null
  let pic = srcImage
    ? '<figure><img alt="' +
      name +
      '" src="' +
      ((id === 'cmb' && window.embedded?.cmb) || srcImage) +
      '"><figcaption>' +
      (img ? 'NASA · ' + img : 'ESA / Planck Collaboration · CC BY-SA 3.0 IGO') +
      '</figcaption></figure>'
    : ''
  let more =
    id === 'cmb'
      ? link('https://www.esa.int/media/planck-cmb-black-background-en-375064', 'ESA / Planck')
      : img
        ? link('https://images.nasa.gov/details/' + img, 'NASA · ' + img)
        : ''
  if (o.type === 'black') more += link('https://eventhorizontelescope.org/', 'Event Horizon Telescope')
  if (o.type === 'planet')
    more += link('https://ssd.jpl.nasa.gov/planets/approx_pos.html', 'JPL · ' + tr('Orbits', 'Орбиты'))
  return (
    '<div class="eyebrow">' +
    types[o.type][l] +
    '</div><h1>' +
    name +
    '</h1>' +
    pic +
    '<p>' +
    (o.note || notes[id] || notes[o.type])[l] +
    '</p><dl>' +
    rows.join('') +
    '</dl>' +
    (o.type === 'moon'
      ? '<small>' +
        tr(
          'Approximate orbit. Satellite phases are illustrative.',
          'Упрощённая орбита. Фазы спутников показаны условно.',
        ) +
        '</small>'
      : '') +
    (list ? '<h3>' + tr('Explore', 'Исследовать') + '</h3>' + list : '') +
    '<h3>' +
    tr('Sources', 'Источники') +
    '</h3>' +
    link(nasa + src, 'NASA') +
    more +
    link(wiki, 'Wikipedia')
  )
}
