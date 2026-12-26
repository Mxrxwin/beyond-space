import { addExoplanets } from './exoplanets.js'
import type { Body, Catalog, Kind, TextPair, Vec3 } from '../atlas/types.js'
import { messierRows, commonNames } from '../data/messier.js'
import { systems, dwarfs } from '../data/worlds.js'
import {
  kepler,
  rad,
  orbit,
  satellite,
  AU,
  LY,
  solarDiameter,
  add,
  sub,
  mult,
  equatorial,
} from './orbits.js'
import { nearby } from '../data/nearby.js'
export const types: Record<Kind, TextPair> = {
  exoplanet: ['Exoplanet', 'Экзопланета'],
  planet: ['Planet', 'Планета'],
  dwarf: ['Dwarf planet', 'Карликовая планета'],
  moon: ['Natural satellite', 'Спутник'],
  star: ['Star', 'Звезда'],
  galaxy: ['Galaxy', 'Галактика'],
  black: ['Black hole', 'Чёрная дыра'],
  quasar: ['Quasar', 'Квазар'],
  nebula: ['Nebula', 'Туманность'],
  group: ['System', 'Система'],
  cluster: ['Cluster', 'Скопление'],
  shell: ['Hypothesis', 'Гипотеза'],
  cmb: ['Cosmology', 'Космология'],
}
// Mean diameters in whole km and sidereal periods in days (JPL).
const planets: [string, string, number, string, number, string, string][] = [
  [
    'mercury',
    'Меркурий',
    4879,
    '#bcb2a5',
    87.96926,
    'One solar day on Mercury lasts about 176 Earth days, or two Mercury years.',
    'Солнечные сутки на Меркурии длятся около 176 земных суток. За это время планета дважды облетает Солнце.',
  ],
  [
    'venus',
    'Венера',
    12104,
    '#f5cf95',
    224.7008,
    'A dense carbon dioxide atmosphere traps heat beneath clouds of sulfuric acid.',
    'Под облаками серной кислоты плотная атмосфера из углекислого газа удерживает тепло.',
  ],
  [
    'earth',
    'Земля',
    12742,
    '#69b7ff',
    365.25636,
    'Liquid oceans cover about 71% of the surface. Earth is the only world where we have confirmed life.',
    'Океаны покрывают около 71% поверхности. Земля — единственная планета, где нам достоверно известна жизнь.',
  ],
  [
    'mars',
    'Марс',
    6779,
    '#f49162',
    686.9796,
    'Iron oxides give Mars its rust colour. Ancient river valleys trace the paths of flowing water.',
    'Оксиды железа придают Марсу рыжий цвет. Древние речные долины сохранили следы потоков воды.',
  ],
  [
    'jupiter',
    'Юпитер',
    139822,
    '#edc590',
    4332.82,
    'The largest planet has long-lived storms. Its four largest moons form a small system of their own.',
    'На крупнейшей планете годами бушуют штормы. Четыре крупнейших спутника образуют собственную систему.',
  ],
  [
    'saturn',
    'Сатурн',
    116464,
    '#e5cb9e',
    10755.7,
    'Countless fragments of water ice orbit the planet in a thin, bright ring system.',
    'Вокруг планеты обращаются бесчисленные кусочки льда. Они образуют тонкие яркие кольца.',
  ],
  [
    'uranus',
    'Уран',
    50724,
    '#a9e6e9',
    30687.15,
    'Uranus rotates almost on its side. Each pole can experience 42 years of continuous daylight.',
    'Уран вращается почти на боку. На каждом полюсе день длится около 42 земных лет.',
  ],
  [
    'neptune',
    'Нептун',
    49244,
    '#6c9aff',
    60190.03,
    'Winds on the most distant major planet can exceed 2,000 kilometres per hour.',
    'Ветер на самой далёкой большой планете может разгоняться до 2 000 километров в час.',
  ],
]
const moons: [string, string, number, number, number, number, string, string, string][] = [
  [
    'moon',
    'Луна',
    3475,
    384400,
    0,
    27.322,
    '#d8d4ce',
    'Tidal locking keeps the same lunar hemisphere facing Earth.',
    'Из-за синхронного вращения Луна всегда обращена одной стороной к Земле.',
  ],
  [
    'io',
    'Ио',
    3643,
    421800,
    106.07719,
    1.769138,
    '#e9ca65',
    'Tidal heating powers hundreds of volcanoes.',
    'Приливный разогрев питает сотни вулканов.',
  ],
  [
    'europa',
    'Европа',
    3122,
    671100,
    175.73161,
    3.551181,
    '#ebdece',
    'A global ocean of salty water probably lies beneath the icy crust.',
    'Под корой льда, вероятно, скрывается океан солёной воды.',
  ],
  [
    'ganymede',
    'Ганимед',
    5262,
    1070400,
    120.55883,
    7.154553,
    '#baab98',
    'The largest moon in the Solar System has its own magnetic field.',
    'Крупнейший спутник Солнечной системы обладает собственным магнитным полем.',
  ],
  [
    'callisto',
    'Каллисто',
    4821,
    1882700,
    84.44459,
    16.689018,
    '#978477',
    'Impact craters record billions of years of collisions.',
    'Кратеры сохранили историю столкновений за миллиарды лет.',
  ],
]
const far: [string, string, string, Kind, number, number, number, number, string, string][] = [
  ['orion', 'Orion Nebula', 'Туманность Ориона', 'nebula', 83.82, -5.39, 1344, 24, '#ffa9ac', 'M42'],
  ['crab', 'Crab Nebula', 'Крабовидная туманность', 'nebula', 83.633, 22.014, 6500, 11, '#91dafa', 'M1'],
  ['pleiades', 'Pleiades', 'Плеяды', 'cluster', 56.75, 24.12, 444, 17.5, '#9acaff', 'M45'],
  [
    'sgr',
    'Sagittarius A*',
    'Стрелец A*',
    'black',
    266.4168,
    -29.0078,
    26670,
    (5.9065 * 4.3e6) / LY,
    '#ffae56',
    '4.3 × 10⁶ M☉',
  ],
  ['milky', 'Milky Way', 'Млечный Путь', 'galaxy', 266.4168, -29.0078, 26670, 100000, '#f9e0ca', 'SB'],
  [
    'lmc',
    'Large Magellanic Cloud',
    'Большое Магелланово Облако',
    'galaxy',
    80.89,
    -69.76,
    163000,
    14000,
    '#adc8fa',
    'LMC',
  ],
  [
    'smc',
    'Small Magellanic Cloud',
    'Малое Магелланово Облако',
    'galaxy',
    13.18,
    -72.83,
    200000,
    7000,
    '#cee0ff',
    'SMC',
  ],
  [
    'andromeda',
    'Andromeda Galaxy',
    'Галактика Андромеды',
    'galaxy',
    10.685,
    41.269,
    2540000,
    152000,
    '#ffdcab',
    'M31',
  ],
  [
    'triangulum',
    'Triangulum Galaxy',
    'Галактика Треугольника',
    'galaxy',
    23.46,
    30.66,
    2730000,
    61000,
    '#aecdfa',
    'M33',
  ],
  [
    'bode',
    'Bode’s Galaxy',
    'Галактика Боде',
    'galaxy',
    148.89,
    69.065,
    11800000,
    90000,
    '#fde0c1',
    'M81',
  ],
  [
    'whirlpool',
    'Whirlpool Galaxy',
    'Водоворот',
    'galaxy',
    202.47,
    47.195,
    23000000,
    76000,
    '#9ebcfa',
    'M51',
  ],
  ['m87', 'Messier 87', 'Мессье 87', 'galaxy', 187.706, 12.391, 55000000, 132000, '#ffe3b3', 'M87'],
  [
    'm87star',
    'M87*',
    'M87*',
    'black',
    187.706,
    12.391,
    55000000,
    (5.9065 * 6.5e9) / LY,
    '#f59246',
    '6.5 × 10⁹ M☉',
  ],
  [
    'virgo',
    'Virgo Cluster',
    'Скопление Девы',
    'cluster',
    187.7,
    12.4,
    54000000,
    15000000,
    '#fff4dd',
    'Virgo',
  ],
  [
    'coma',
    'Coma Cluster',
    'Скопление Волос Вероники',
    'cluster',
    194.95,
    27.98,
    321000000,
    20000000,
    '#fff4db',
    'Abell 1656',
  ],
  ['3c273', '3C 273', '3C 273', 'quasar', 187.278, 2.053, 2.25e9, 0, '#c1e2ff', 'z ≈ 0.158'],
  ['ton', 'TON 618', 'TON 618', 'quasar', 187.644, 31.477, 18.2e9, 0, '#ffcb80', 'z ≈ 2.22'],
  ['j0313', 'J0313−1806', 'J0313−1806', 'quasar', 48.279, -18.114, 29.6e9, 0, '#9fc4ff', 'z ≈ 7.64'],
]
export function catalog(date = new Date()) {
  const days = date.getTime() / 86400000 - 10957.5
  const db: Catalog = {},
    put = (o: Body) => (db[o.id] = o),
    cap = (s: string) => s[0].toUpperCase() + s.slice(1)
  const sun: Vec3 = [0, 0, 0]
  put({
    id: 'sun',
    names: ['Sun', 'Солнце'],
    type: 'star',
    pos: sun,
    d: solarDiameter,
    color: '#ffcb72',
    texture: 'sun',
    note: [
      'Our star converts hydrogen into helium. Its light takes about eight minutes to reach Earth.',
      'Солнце превращает водород в гелий. Свет от него идёт до Земли около восьми минут.',
    ],
  })
  for (const [id, ru, d, color, period, en, txt] of planets) {
    put({
      id,
      names: [cap(id), ru],
      type: 'planet',
      d,
      color,
      period,
      texture: id,
      note: [en, txt],
      parent: 'sun',
      ...orbit(id, days),
    })
  }
  for (const [id, ru, d, r, phase, period, color, en, txt] of moons) {
    const parent = id === 'moon' ? 'earth' : 'jupiter',
      track = satellite(id, days, r, phase, period)
    if (id === 'moon') db.earth.pos = sub(db.earth.pos, mult(track.pos, 0.0121506))
    put({
      id,
      names: [cap(id), ru],
      type: 'moon',
      d,
      color,
      period,
      parent,
      texture: id,
      wiki: id === 'moon' ? 'Moon' : cap(id) + ' (moon)',
      note: [en, txt],
      ...track,
      pos: add(db[parent].pos, track.pos),
    })
  }
  const stars: typeof nearby = [
    ...nearby,
    ['Vega', 25.04, 279.235, 38.784, 'A0V'],
    ['Altair', 16.73, 297.696, 8.868, 'A7V'],
    ['Arcturus', 36.7, 213.915, 19.182, 'K1III'],
    ['Rigel', 860, 78.634, -8.202, 'B8Ia'],
    ['Betelgeuse', 640, 88.793, 7.407, 'M1Ia'],
    ['Polaris', 447, 37.955, 89.264, 'F7Ib'],
    ['Aldebaran', 65, 68.98, 16.51, 'K5III'],
    ['Deneb', 2600, 310.358, 45.28, 'A2Ia'],
    ['Alcyone', 440, 56.87, 24.105, 'B7III'],
    ['Atlas', 431, 57.29, 24.05, 'B8III'],
    ['Maia', 400, 56.46, 24.37, 'B8III'],
    ['Electra', 400, 56.22, 24.11, 'B6III'],
  ]
  const aliases: Record<string, string> = {
    'Proxima Centauri': 'Проксима Центавра',
    'Alpha Centauri A': 'Альфа Центавра A',
    'Alpha Centauri B': 'Альфа Центавра B',
    "Barnard's Star": 'Звезда Барнарда',
    Sirius: 'Сириус',
    Vega: 'Вега',
    Altair: 'Альтаир',
    Arcturus: 'Арктур',
    Rigel: 'Ригель',
    Betelgeuse: 'Бетельгейзе',
    Polaris: 'Полярная звезда',
    Procyon: 'Процион',
    Deneb: 'Денеб',
    Aldebaran: 'Альдебаран',
  }
  for (const [name, ly, ra, dec, spectral] of stars) {
    const color =
      (
        {
          B: '#a0c8ff',
          A: '#d8eaff',
          F: '#fffbeb',
          G: '#ffdc98',
          K: '#ffb974',
          M: '#ff8e61',
          L: '#cc6950',
          T: '#c28274',
          Y: '#94736b',
        } as Record<string, string>
      )[spectral[0]] || '#dddfff'
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const d =
      ((
        {
          Sirius: 1.71,
          Vega: 2.36,
          'Proxima Centauri': 0.154,
          'Alpha Centauri A': 1.22,
          'Alpha Centauri B': 0.86,
          Arcturus: 25.4,
        } as Record<string, number>
      )[name] || 0) * solarDiameter
    put({
      id,
      names: [name, aliases[name] || name],
      pos: equatorial(ra, dec, ly),
      type: 'star',
      d,
      extra: spectral,
      color,
      ra,
      dec,
    })
  }
  for (const [id, en, ru, type, ra, dec, ly, d, color, extra] of far) {
    put({ id, names: [en, ru], type, ra, dec, pos: equatorial(ra, dec, ly), d: d * LY, color, extra })
  }
  // Estimate the projected major diameter from the reported angular size.
  // The midpoint represents a distance range; retain both limits for the card.
  for (const [number, low, high, ra, dec, mag, arcmin, morph] of messierRows) {
    const ly = (low + high) / 2
    const type = ['globular', 'open', 'cloud'].includes(morph)
      ? 'cluster'
      : ['planetary', 'nebula'].includes(morph)
        ? 'nebula'
        : 'galaxy'
    const code = 'M' + number
    const label = commonNames[number]
    const names: TextPair = label ? [code + ' · ' + label[0], code + ' · ' + label[1]] : [code, code]
    const color = type === 'galaxy' ? '#ffdbad' : type === 'nebula' ? '#efa2c6' : '#b2d9ff'
    put({
      id: 'messier-' + number,
      names,
      type,
      ra,
      dec,
      mag,
      morph,
      arcmin,
      low,
      high,
      number,
      color,
      pos: equatorial(ra, dec, ly),
      d: 2 * LY * ly * Math.tan((arcmin * Math.PI) / 21600),
      wiki: 'Messier ' + number,
    })
  }
  function group(
    id: string,
    en: string,
    ru: string,
    pos: Vec3,
    d: number,
    children: string[],
    desc: string,
    text: string,
    type: Kind = 'group',
  ) {
    put({ id, names: [en, ru], type, pos, d, color: '#cee2ff', children, note: [desc, text] })
  }
  group(
    'solar',
    'The Solar System',
    'Солнечная система',
    sun,
    62 * AU,
    ['sun', ...planets.map((p) => p[0]), 'inner', 'moon', 'galilean', 'dwarfs', 'kuiper'],
    'The Sun binds eight planets, their moons and countless smaller bodies. The orbit of Neptune spans about 60 AU.',
    'Солнце удерживает восемь планет, их спутники и множество малых тел. Поперечник орбиты Нептуна составляет около 60 а.е.',
  )
  group(
    'inner',
    'Inner planets',
    'Внутренние планеты',
    sun,
    3.5 * AU,
    ['mercury', 'venus', 'earth', 'mars'],
    'Four rocky worlds orbit inside the asteroid belt.',
    'Внутри пояса астероидов расположены четыре каменистые планеты.',
  )
  group(
    'galilean',
    'Galilean moons',
    'Галилеевы спутники',
    db.jupiter.pos,
    4.1e6,
    ['io', 'europa', 'ganymede', 'callisto'],
    'Galileo observed these four moons in 1610.',
    'Галилей наблюдал эти четыре спутника в 1610 году.',
  )
  group(
    'kuiper',
    'Kuiper Belt',
    'Пояс Койпера',
    sun,
    100 * AU,
    ['pluto', 'haumea', 'makemake'],
    'A disk of icy bodies extends roughly from 30 to 50 AU. The dots show the belt’s extent.',
    'Ледяные тела распределены в диске примерно от 30 до 50 а.е. Точки показывают границы пояса.',
  )
  group(
    'oort',
    'Oort Cloud',
    'Облако Оорта',
    sun,
    200000 * AU,
    [],
    'Jan Oort proposed a distant reservoir of long-period comets. Its extent and shape remain uncertain.',
    'Ян Оорт предположил существование далёкого источника долгопериодических комет. Размер и форма облака неизвестны.',
    'shell',
  )
  group(
    'alpha',
    'Alpha Centauri',
    'Альфа Центавра',
    db['alpha-centauri-a'].pos,
    0.3 * LY,
    ['proxima-centauri', 'alpha-centauri-a', 'alpha-centauri-b'],
    'A close binary and its distant companion Proxima form the nearest star system to the Sun.',
    'Двойная звезда и далёкая от неё Проксима образуют ближайшую к Солнцу звёздную систему.',
  )
  group(
    'near',
    'Stellar neighbourhood',
    'Ближайшие звёзды',
    sun,
    42 * LY,
    ['alpha', 'sirius', 'barnard-s-star', 'procyon', 'vega'],
    'Explore a selection of nearby stars and brown dwarfs. Their colours approximate spectral classes.',
    'Здесь показана часть ближайших звёзд и коричневых карликов. Цвет соответствует спектральному классу.',
  )
  group(
    'local',
    'Local Group',
    'Местная группа',
    mult(db.andromeda.pos, 0.45),
    9e6 * LY,
    ['milky', 'andromeda', 'triangulum', 'lmc', 'smc'],
    'Gravity holds the Milky Way, Andromeda, Triangulum and dozens of smaller galaxies together.',
    'Гравитация связывает Млечный Путь, Андромеду, галактику Треугольника и десятки малых галактик.',
  )
  group(
    'web',
    'Cosmic web',
    'Космическая паутина',
    sun,
    2e9 * LY,
    ['virgo', 'coma', '3c273', 'ton', 'j0313'],
    'Galaxies trace filaments around enormous voids. The filaments here are illustrative. Named objects use astronomical coordinates.',
    'Галактики образуют нити вокруг огромных пустот. Нити показаны условно. Подписанные объекты размещены по астрономическим координатам.',
  )
  group(
    'cmb',
    'Observable universe',
    'Наблюдаемая Вселенная',
    sun,
    93e9 * LY,
    [],
    'The cosmic microwave background reaches us from every direction. It dates from the time when the universe cooled and became transparent. Space expanded as the light travelled, so the radius of the observable universe today exceeds 13.8 billion light-years.',
    'Реликтовое излучение приходит к нам со всех сторон. Это свет той эпохи, когда Вселенная остыла и стала прозрачной. Пока свет шёл к нам, пространство расширялось. Поэтому радиус наблюдаемой Вселенной сегодня превышает 13,8 млрд световых лет.',
    'cmb',
  )
  for (const [id, ru, d, color, period, [a, e, i, n, w, M, epoch], en, txt] of dwarfs) {
    put({
      id,
      names: [cap(id), ru],
      type: 'dwarf',
      d,
      color,
      period,
      parent: 'sun',
      texture: id,
      note: [en, txt],
      wiki: id === 'pluto' ? 'Pluto' : cap(id) + ' (dwarf planet)',
      ...kepler(a, e, i * rad, n * rad, w * rad, ((M + (360 * (days - epoch)) / period) % 360) * rad),
    })
  }
  group(
    'dwarfs',
    'Dwarf planets',
    'Карликовые планеты',
    sun,
    200 * AU,
    dwarfs.map(([id]) => id),
    'Ceres orbits inside Jupiter’s orbit. The other four worlds orbit beyond Neptune.',
    'Орбита Цереры лежит внутри орбиты Юпитера. Остальные четыре мира находятся за Нептуном.',
  )
  db.dwarfs.wiki = 'Dwarf planet'
  db.jupiter.satelliteGroup = 'galilean'
  db.galilean.parent = 'jupiter'
  for (const [parent, ruParent, node, inclination, rows] of systems) {
    const primary = db[parent],
      ids = rows.map(([id]) => id)
    for (const [id, ru, d, a, period, phase, color, en, txt] of rows) {
      const track = satellite(id, days, a, phase, id === 'triton' ? -period : period, node, inclination)
      put({
        id,
        names: [cap(id), ru],
        type: 'moon',
        d,
        color,
        period,
        parent,
        texture: id,
        wiki: cap(id) + ' (moon)',
        note: [en, txt],
        ...track,
        pos: add(primary.pos, track.pos),
      })
    }
    primary.children = ids
    if (ids.length > 1) {
      const key = parent + '-moons',
        title = 'Moons of ' + primary.names[0]
      group(
        key,
        title,
        'Спутники ' + ruParent,
        primary.pos,
        2 * Math.max(...rows.map((row) => row[3])),
        ids,
        'Selected moons are shown at their orbital distances. Initial phases and orbital planes are illustrative.',
        'Показаны избранные спутники и размеры их орбит. Начальные фазы и плоскости орбит условны.',
      )
      db[key].parent = parent
      db[key].wiki = title
      primary.satelliteGroup = key
      primary.children = [key, ...ids]
    }
  }
  for (const [parent, moon, key, en, ru] of [
    ['earth', 'moon', 'earth-moon', 'Earth and Moon', 'Земля и Луна'],
    ['pluto', 'charon', 'pluto-charon', 'Pluto and Charon', 'Плутон и Харон'],
  ]) {
    const primary = db[parent]
    group(
      key,
      en,
      ru,
      primary.pos,
      2 * db[moon].a!,
      [moon],
      'Follow the moon around its parent. Orbital distances are approximate.',
      'Проследи за движением спутника вокруг центрального тела. Расстояния приближённые.',
    )
    db[key].parent = parent
    db[key].wiki = db[moon].wiki
    primary.satelliteGroup = key
    primary.children = [key, moon]
  }
  db.jupiter.children = ['galilean', ...db.galilean.children!]
  db.milky.children = ['sgr', 'solar', 'orion', 'crab', 'pleiades']
  db.m87.children = ['m87star']
  const members = (...numbers: number[]) => numbers.map((n) => 'messier-' + n)
  db.milky.children!.push(...members(8, 13, 16, 20, 27, 44, 57))
  db.andromeda.children = members(32, 110)
  db.local.children!.push(...members(32, 110))
  db.virgo.children = ['m87', ...members(49, 58, 59, 60, 61, 84, 85, 86, 88, 89, 90, 91, 98, 99, 100)]
  db.bode.children = members(82)
  db.near.children!.push('milky')
  db.pleiades.children = ['alcyone', 'atlas', 'maia', 'electra']
  addExoplanets(db)
  return db
}
