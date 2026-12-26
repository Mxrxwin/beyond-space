import type { Body, Catalog, TextPair, Language } from '../atlas/types.js'
import { temperatures, type Temperature } from '../data/temperatures.js'
import { Icon } from './Icon.js'
import { shadowRatio } from '../render/optics.js'
import { morphologies } from '../data/messier.js'
import { types } from '../atlas/catalog.js'
import { distance, LY, AU } from '../atlas/orbits.js'
const wikiNames: Record<string, string> = {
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
const topics: Record<string, string> = {
  star: 'universe/stars/',
  galaxy: 'universe/galaxies/',
  quasar: 'universe/galaxies/types/',
  black: 'universe/black-holes/',
  nebula: 'universe/nebulae/',
  cluster: 'universe/galaxies/',
  dwarf: 'dwarf-planets/',
  group: 'solar-system/',
  shell: 'solar-system/oort-cloud/facts/',
  cmb: 'universe/',
}
const links: Record<string, string> = {
  moon: 'moon/',
  sun: 'sun/facts/',
  mercury: 'mercury/facts/',
  oort: 'solar-system/oort-cloud/facts/',
  cmb: 'universe/glossary/',
  earth: 'earth/',
  dwarfs: 'dwarf-planets/',
  kuiper: 'solar-system/kuiper-belt/',
  near: 'universe/stars/',
  alpha: 'universe/stars/',
  local: 'universe/galaxies/',
  web: 'universe/galaxies/',
  galilean: 'jupiter/moons/',
  'earth-moon': 'moon/',
}
const ehtImages: Record<string, string> = { sgr: 'eso2208-eht-mwa', m87star: 'eso1907a' }
const photo: Record<string, string> = {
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
const formats = ['en-US', 'ru-RU'].map(
  (locale) => new Intl.NumberFormat(locale, { maximumSignificantDigits: 4 }),
)
export function format(n: number, l: Language) {
  return formats[l].format(n)
}
const yearForms = new Intl.PluralRules('ru-RU', { maximumSignificantDigits: 4 })
function years(n: number) {
  const form = yearForms.select(n)
  return form === 'one' ? 'год' : form === 'many' ? 'лет' : 'года'
}
export function length(km: number, l: Language) {
  const units: [number, string, string] =
    km >= 1e9 * LY
      ? [LY * 1e9, 'B ly', 'млрд св. лет']
      : km >= 1e6 * LY
        ? [LY * 1e6, 'M ly', 'млн св. лет']
        : km >= LY * 0.08
          ? [LY, 'ly', l ? 'св. ' + years(km / LY) : '']
          : km >= AU * 0.1
            ? [AU, 'AU', 'а.е.']
            : [1, 'km', 'км']
  return format(km / units[0], l) + ' ' + units[1 + l]
}
const decimalFormats = ['en-US', 'ru-RU'].map((locale) => new Intl.NumberFormat(locale))
function diameterLabel(o: Body): TextPair {
  if (o.type === 'black') return ['Horizon Ø (no spin)', 'Ø горизонта без вращения']
  if (o.id === 'sun') return ['Nominal diameter', 'Номинальный диаметр']
  if (o.id === 'haumea') return ['Equatorial diameter', 'Экваториальный диаметр']
  if (o.id === 'cmb') return ['Observable diameter today', 'Диаметр наблюдаемой области сегодня']
  if (o.type === 'planet') return ['Mean diameter', 'Средний диаметр']
  return ['Estimated diameter', 'Оценка диаметра']
}
export function diameter(o: Body, l: Language) {
  // Preserve whole kilometres for local bodies without inventing precision for derived sizes.
  if (o.id === 'sun' || ['planet', 'moon', 'dwarf'].includes(o.type))
    return decimalFormats[l].format(o.d) + (l ? ' км' : ' km')
  return length(o.d, l)
}
export function degrees(t: Temperature) {
  return String(t.celsius).replace('-', '−') + ' °C'
}
export function travel(km: number, l: Language) {
  const t = km / 299792.458
  const [s, a, b]: [number, string, string] =
    t >= 31557600
      ? [31557600, 'yr', l ? years(t / 31557600) : '']
      : t >= 86400
        ? [86400, 'd', 'дн.']
        : t >= 3600
          ? [3600, 'h', 'ч']
          : t >= 60
            ? [60, 'min', 'мин']
            : [1, 's', 'с']
  return format(t / s, l) + ' ' + [a, b][l]
}
// Only objects with a documented estimate have an age in the atlas.
export function estimatedAge(id: string, l: Language) {
  if (id === 'earth') return format(4.54, l) + (l ? ' млрд лет' : ' billion yr')
  if (id === 'sun' || id === 'solar') return l ? '4,6 млрд лет' : '4.6 billion yr'
  if (id === 'sirius') return l ? '225–250 млн лет' : '225–250 million yr'
  if (id === 'alpha-centauri-a' || id === 'alpha-centauri-b')
    return l ? '5,3 ± 0,3 млрд лет' : '5.3 ± 0.3 billion yr'
}
const notes: Record<string, TextPair> = {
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
const morphologyNotes: Record<string, TextPair> = {
  globular: [
    'Gravity binds a dense, roughly spherical collection of stars. The core appears brighter because more stars overlap along our line of sight.',
    'Гравитация удерживает звёзды в плотном шаре. Ближе к центру вдоль луча зрения попадает больше звёзд, поэтому ядро кажется ярче.',
  ],
  open: [
    'These stars formed in the same cloud. As the cluster travels through the Galaxy, some stars gradually escape.',
    'Эти звёзды образовались в общем облаке. Двигаясь по Галактике, скопление постепенно теряет часть звёзд.',
  ],
  planetary: [
    'A dying star shed its outer layers. Ultraviolet light from its exposed core makes the gas glow.',
    'Умирающая звезда сбросила внешние оболочки. Ультрафиолет горячего ядра заставляет газ светиться.',
  ],
  nebula: [
    'This cloud of gas and dust is part of the Milky Way. The optical survey image shows the sky in its direction.',
    'Это облако газа и пыли находится в Млечном Пути. На оптическом снимке виден участок неба в его направлении.',
  ],
  cloud: [
    'A gap in the dust reveals a dense field of Milky Way stars at different distances. A single distance only approximates this view.',
    'Через просвет в пыли видны звёзды Млечного Пути на разных расстояниях. На карте указана условная дистанция.',
  ],
}
export function surveyImage(o: Body) {
  if (
    !Number.isFinite(o.ra) ||
    !Number.isFinite(o.dec) ||
    ['black', 'quasar'].includes(o.type) ||
    o.id === 'milky'
  )
    return null
  const extent = o.arcmin
    ? o.arcmin / 60
    : o.d
      ? (2 * Math.atan(o.d / (2 * Math.hypot(...o.pos))) * 180) / Math.PI
      : 0
  // Bright stars saturate the central region of photographic plates.
  const minField =
    o.type === 'star' ? Math.min(6, Math.max(0.35, 4 * 10 ** (-0.19 * (o.mag ?? 2)))) : 0.16
  const fov = Math.max(minField, Math.min(10, extent * 2.1)).toFixed(3)
  return (
    'https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&width=640&height=400&projection=TAN&coordsys=icrs&ra=' +
    o.ra +
    '&dec=' +
    o.dec +
    '&fov=' +
    fov +
    '&format=jpg'
  )
}

export interface DetailProps {
  o: Body
  db: Catalog
  l: Language
  hyp: boolean
  visit: (id: string) => void
}
export function Details({ o, db, l, hyp, visit }: DetailProps) {
  const tr = (a: string, b: string) => (l ? b : a)
  const { id } = o
  const name = o.names[l]
  const rows: TextPair[] = []
  const row = (a: string, b: string, val: string) => rows.push([tr(a, b), val])
  const link = (url: string, title: string) => (
    <a key={url} href={url} target="_blank" rel="noopener noreferrer">
      {title}
      <Icon name="arrow" />
    </a>
  )
  const wiki =
    'https://en.wikipedia.org/wiki/' +
    encodeURIComponent((o.wiki || wikiNames[id] || o.names[0]).replaceAll(' ', '_'))
  const src =
    (id === 'exoplanets' || o.archive ? 'exoplanets/' : null) ||
    links[id] ||
    (o.type === 'planet'
      ? id + '/'
      : o.type === 'moon' || (o.type === 'group' && o.parent)
        ? o.parent === 'pluto'
          ? 'dwarf-planets/pluto/moons/'
          : o.parent + '/moons/'
        : topics[o.type])
  const dist = distance(o.pos, db.earth.pos)
  if (o.planetData) {
    const { method, mass, error, radius } = o.planetData
    const rv = method === 'rv'
    row('Host star', 'Звезда', db[o.parent!].names[l])
    row('Detection', 'Метод', rv ? tr('Radial velocity', 'Лучевые скорости') : tr('Transit', 'Транзит'))
    row(
      rv ? 'Minimum mass' : 'Mass',
      rv ? 'Минимальная масса' : 'Масса',
      format(mass, l) + ' ± ' + format(error, l) + ' M⊕',
    )
    if (radius) row('Radius', 'Радиус', format(radius, l) + ' R⊕')
  }
  if (o.hip) {
    row('Catalogue', 'Каталог', 'HIP ' + o.hip)
    row('Constellation', 'Созвездие', o.constellation!.replaceAll('_', ' '))
  }
  if (o.mag != null) row('Apparent magnitude', 'Видимая звёздная величина', format(o.mag, l))
  if (o.arcmin) row('Angular size', 'Угловой размер', format(o.arcmin, l) + '′')
  if (o.d && !['group', 'shell'].includes(o.type)) {
    row(...diameterLabel(o), diameter(o, l))
  }
  if (o.type === 'black') row('Shadow Ø (no spin)', 'Ø тени без вращения', length(o.d * shadowRatio, l))
  const temperature = temperatures[id]
  if (temperature) {
    const value = '≈ ' + degrees(temperature)
    if (temperature.level === 'surface')
      row('Mean surface temperature', 'Средняя температура поверхности', value)
    else
      row('Mean atmospheric temperature at ≈ 1 bar', 'Средняя температура атмосферы при ≈ 1 бар', value)
  }
  if (id === 'sun')
    row('Nominal effective temperature', 'Номинальная эффективная температура', format(5772, l) + ' K')
  if (o.a) row('Semi-major axis', 'Большая полуось', length(o.a, l))
  if (o.planetData && o.a) row('Light from host star', 'Свет от звезды', travel(o.a, l))
  if (o.period)
    row('Orbital period', 'Период обращения', decimalFormats[l].format(o.period) + tr(' days', ' сут.'))
  const age = estimatedAge(id, l)
  if (age) row('Estimated age', 'Оценка возраста', age)
  if (id === 'earth') {
    row('Mass', 'Масса', format(5.97, l) + ' × 10²⁴ ' + tr('kg', 'кг'))
    row('Axial tilt', 'Наклон оси', format(23.44, l) + '°')
  }
  if (id === 'cmb') {
    row(
      'Age of the universe today',
      'Возраст Вселенной сегодня',
      '≈ ' + format(13.8, l) + tr(' billion yr', ' млрд лет'),
    )
    row(
      'Age at last scattering',
      'Возраст Вселенной при последнем рассеянии',
      tr('≈ 380,000 yr', '≈ 380 000 лет'),
    )
    row(
      'Mean CMB temperature today',
      'Средняя температура реликтового излучения сегодня',
      '≈ ' + format(2.725, l) + ' K',
    )
  }
  if (id === 'oort') {
    row('Possible inner edge', 'Возможная внутренняя граница', tr('2,000–5,000 AU', '2 000–5 000 а.е.'))
    row(
      'Possible outer edge',
      'Возможная внешняя граница',
      tr('10,000–100,000 AU', '10 000–100 000 а.е.'),
    )
    row(
      'Model radii from the Sun',
      'Радиусы от Солнца в модели',
      tr('5,000–100,000 AU', '5 000–100 000 а.е.'),
    )
  }
  if (dist && o.type !== 'group' && o.type !== 'shell' && id !== 'cmb') {
    if (o.high != null && o.low != null && o.high > o.low)
      row('Distance range', 'Диапазон расстояний', length(o.low * LY, l) + ' – ' + length(o.high * LY, l))
    else if (o.type === 'quasar') row('Comoving distance', 'Сопутствующее расстояние', length(dist, l))
    else row('From Earth', 'От Земли', length(dist, l))
    if (dist < 1e8 * LY)
      row(
        'Light travel time',
        'Свет в пути',
        (o.high != null && o.low != null && o.high > o.low ? '≈ ' : '') + travel(dist, l),
      )
  }
  if (o.extra) {
    const numeric = l ? o.extra.replace('.', ',') : o.extra
    if (o.type === 'black') row('Mass', 'Масса', numeric)
    else if (o.type === 'quasar') row('Redshift', 'Красное смещение', numeric)
    else if (o.type === 'star') row('Spectral class', 'Спектральный класс', o.extra)
    else if (id === 'milky') row('Galaxy type', 'Тип галактики', o.extra)
    else row('Designation', 'Обозначение', o.extra)
  }
  if (o.ra != null && o.dec != null)
    row(
      'RA / Dec (J2000)',
      'RA / Dec (J2000)',
      decimalFormats[l].format(o.ra) + '° / ' + decimalFormats[l].format(o.dec) + '°',
    )
  const children = (
    o.type === 'exoplanet' && o.parent
      ? [db[o.parent].planetarySystem!, o.parent]
      : o.type === 'moon' && o.parent
        ? [o.parent, ...(db[o.parent].satelliteGroup ? [db[o.parent].satelliteGroup!] : [])]
        : o.children || []
  ).filter((k) => hyp || k !== 'oort')
  const cutout = surveyImage(o)
  const eht = ehtImages[id]
  const img = photo[id],
    srcImage =
      id === 'cmb'
        ? 'assets/cmb.webp'
        : img
          ? 'https://images-assets.nasa.gov/image/' + img + '/' + img + '~medium.jpg'
          : eht
            ? 'https://cdn.eso.org/images/screen/' + eht + '.jpg'
            : cutout
  const more = [
    id === 'cmb'
      ? link('https://www.esa.int/media/planck-cmb-black-background-en-375064', 'ESA / Planck')
      : img
        ? link('https://images.nasa.gov/details/' + img, 'NASA · ' + img)
        : null,
  ]
  if (temperature)
    more.push(
      link(nasa + 'resource/solar-system-temperatures/', tr('NASA · Temperatures', 'NASA · Температуры')),
    )
  if (id === 'sun')
    more.push(
      link(
        'https://arxiv.org/abs/1510.07674',
        tr('IAU · Nominal constants', 'МАС · Номинальные постоянные'),
      ),
    )
  if (id === 'solar') more.push(link(nasa + 'sun/facts/', tr('NASA · Formation', 'NASA · Формирование')))
  if (id === 'earth')
    more.push(
      link(
        'https://pubs.usgs.gov/gip/geotime/age.html',
        tr('USGS · Age of Earth', 'USGS · Возраст Земли'),
      ),
    )
  if (id === 'sirius')
    more.push(
      link(
        'https://arxiv.org/abs/astro-ph/0507523',
        tr('Liebert et al. · Age', 'Liebert и др. · Возраст'),
      ),
    )
  if (id === 'alpha-centauri-a' || id === 'alpha-centauri-b')
    more.push(
      link(
        'https://arxiv.org/abs/1806.07567',
        tr('Joyce & Chaboyer · Age', 'Joyce и Chaboyer · Возраст'),
      ),
    )
  if (o.type === 'planet' || o.type === 'moon')
    more.push(
      link(
        'https://ssd.jpl.nasa.gov/' + (o.type === 'planet' ? 'planets/phys_par.html' : 'sats/phys_par/'),
        tr('JPL · Physical parameters', 'JPL · Физические параметры'),
      ),
    )
  if (cutout) more.push(link(cutout, tr('DSS2 sky image', 'Снимок DSS2')))
  if (o.hip)
    more.push(
      link('https://simbad.cds.unistra.fr/simbad/sim-id?Ident=HIP%20' + o.hip, 'SIMBAD · HIP ' + o.hip),
    )
  if (o.number)
    more.push(
      link(
        'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/',
        'Hubble · Messier',
      ),
    )
  if (eht)
    more.push(
      link(
        'https://www.eso.org/public/images/' + eht + '/',
        tr('Original image · EHT / ESO', 'Оригинал · EHT / ESO'),
      ),
      link(
        'https://science.nasa.gov/svs/black-hole-accretion-disk-visualization/',
        tr('Light bending · NASA', 'Искривление света · NASA'),
      ),
    )
  if (o.type === 'moon')
    more.push(link('https://ssd.jpl.nasa.gov/sats/elem/', 'JPL · ' + tr('Orbits', 'Орбиты')))
  if (id === 'saturn')
    more.push(
      link('https://pds-rings.seti.org/saturn/saturn_rings_table.html', 'PDS · ' + tr('Rings', 'Кольца')),
    )
  if (o.type === 'planet')
    more.push(link('https://ssd.jpl.nasa.gov/planets/approx_pos.html', 'JPL · ' + tr('Orbits', 'Орбиты')))

  const source = id === 'cmb' ? globalThis.window?.embedded?.cmb || srcImage : srcImage
  return (
    <>
      <div className="eyebrow">
        {o.archive && o.type === 'group'
          ? tr('Planetary system', 'Планетная система')
          : (o.morph ? morphologies[o.morph] : types[o.type])[l]}
      </div>
      <h1 id="card-title">{name}</h1>
      {o.planetarySystem && (
        <button data-object={o.planetarySystem} onClick={() => visit(o.planetarySystem!)}>
          {tr('Explore orbits', 'Открыть орбиты')} · {db[o.planetarySystem].children!.length}
          <Icon name="arrow" />
        </button>
      )}
      {source && (
        <figure>
          <img
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            alt={name}
            src={source}
            onError={(e) => {
              if (e.currentTarget.parentElement) e.currentTarget.parentElement.hidden = true
            }}
          />
          <figcaption>
            {eht
              ? tr('Radio image · EHT Collaboration / ESO', 'Радиоизображение · EHT Collaboration / ESO')
              : cutout
                ? tr('Sky field · DSS2 / STScI · CDS', 'Участок неба · DSS2 / STScI · CDS')
                : img
                  ? 'NASA · ' + img
                  : 'ESA / Planck Collaboration · CC BY-SA 3.0 IGO'}
          </figcaption>
        </figure>
      )}
      <p>{(o.note || morphologyNotes[o.morph ?? ''] || notes[id] || notes[o.type])[l]}</p>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {o.archive && o.type === 'group' && (
        <small>
          {tr(
            'Orbit sizes are to scale. The circles, viewing angle and positions along the orbits are illustrative.',
            'Размеры орбит даны в масштабе. Круговая форма, угол обзора и положения планет на орбитах условны.',
          )}
        </small>
      )}
      {o.planetData && (
        <small>
          {o.d
            ? tr(
                'The surface and orbital phase are illustrative.',
                'Поверхность и положение на орбите показаны условно.',
              )
            : tr(
                'Radius unknown. Size, surface and orbital phase are illustrative.',
                'Радиус неизвестен. Размер, поверхность и положение на орбите показаны условно.',
              )}{' '}
          {tr('M⊕ is one Earth mass.', 'M⊕ — масса Земли.')}
          {o.d > 0 && tr(' R⊕ is one Earth radius.', ' R⊕ — радиус Земли.')}
        </small>
      )}
      {o.type === 'black' && (
        <small>
          {tr(
            'The model assumes no spin. Lensing makes the shadow wider than the horizon. Disk angle and brightness are illustrative.',
            'В модели чёрная дыра не вращается. Из-за искривления света тень шире горизонта событий. Наклон и яркость диска показаны условно.',
          )}
        </small>
      )}
      {o.type === 'planet' && (
        <small>
          {tr(
            'The model follows a fixed ellipse. The position is approximate.',
            'В модели планета движется по фиксированному эллипсу. Положение приближённое.',
          )}
        </small>
      )}
      {id === 'cmb' && (
        <small>
          {tr(
            'The colours show tiny temperature differences across the sky.',
            'Цвета на карте показывают малые различия температуры в разных направлениях.',
          )}
        </small>
      )}
      {id === 'moon' && (
        <small>
          {tr(
            'This simplified orbit gives an approximate position.',
            'Положение спутника рассчитано по упрощённой орбите.',
          )}
        </small>
      )}
      {o.type === 'moon' && id !== 'moon' && (
        <small>
          {tr(
            'The model uses a circular orbit. The surface, orbit orientation and starting position are illustrative.',
            'В модели орбита круговая. Поверхность, наклон орбиты и начальное положение спутника показаны условно.',
          )}
        </small>
      )}
      {o.type === 'dwarf' && (
        <small>
          {tr(
            'The surface is an illustration. The size and position are approximate.',
            'Поверхность показана условно. Размер и положение приблизительны.',
          )}
        </small>
      )}
      {o.high != null && o.low != null && o.high > o.low && (
        <small>
          {tr(
            'The map uses the midpoint of the reported range.',
            'На карте использована середина диапазона.',
          )}
        </small>
      )}
      {o.type === 'star' && !o.d && (
        <small>
          {tr(
            'Illustrative size. The catalogue does not provide a radius here.',
            'Размер показан условно. В этой выборке нет радиуса звезды.',
          )}
        </small>
      )}

      {!!o.neighbours?.length && (
        <>
          <h3>{tr('Nearby in this catalogue', 'Рядом в каталоге')}</h3>
          {o.neighbours.map((k) => (
            <button key={k} data-object={k} onClick={() => visit(k)}>
              {db[k].names[l]}
              <small>{length(distance(o.pos, db[k].pos), l)}</small>
            </button>
          ))}
        </>
      )}
      {!!children.length && (
        <>
          <h3>
            {o.archive && o.type === 'group'
              ? tr('Planets · orbital period', 'Планеты · период обращения')
              : tr('Explore', 'Исследовать')}
          </h3>
          {children.map((k) => (
            <button key={k} data-object={k} onClick={() => visit(k)}>
              {db[k].names[l]}
              {db[k].planetData ? (
                <small>{decimalFormats[l].format(db[k].period!) + tr(' days', ' сут.')}</small>
              ) : (
                <Icon name="arrow" />
              )}
            </button>
          ))}
        </>
      )}
      <h3>{tr('Sources', 'Источники')}</h3>
      {o.archive &&
        link(
          'https://exoplanetarchive.ipac.caltech.edu/overview/' + encodeURIComponent(o.archive),
          'NASA Exoplanet Archive',
        )}
      {link(nasa + src, 'NASA')}
      {more}
      {o.hip
        ? link(
            'https://en.wikipedia.org/wiki/List_of_stars_in_' + encodeURIComponent(o.constellation!),
            'Wikipedia · ' + o.constellation!.replaceAll('_', ' '),
          )
        : !o.planetData && link(wiki, 'Wikipedia')}
    </>
  )
}
