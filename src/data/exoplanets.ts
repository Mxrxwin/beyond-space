import type { TextPair } from '../atlas/types.js'

// NASA Exoplanet Archive, default solutions. For radial velocity detections
// the mass column is M sin i. A missing transit radius stays unknown.
type Planet = [
  letter: string,
  axisAU: number,
  periodDays: number,
  massEarth: number,
  uncertainty: number,
  phaseDeg: number,
  colour: string,
  radiusEarth?: number,
]
interface System {
  host: string
  key: string
  archive: string
  name: TextPair
  description: TextPair
  method: 'transit' | 'rv'
  planets: Planet[]
}
export const systems: System[] = [
  {
    host: 'proxima-centauri',
    key: 'proxima',
    archive: 'Proxima Cen',
    name: ['Proxima Centauri system', 'Система Проксимы Центавра'],
    description: [
      'Proxima is the closest star to the Sun. Its two confirmed planets complete their orbits in less than twelve Earth days each.',
      'Проксима — ближайшая к Солнцу звезда. Год на каждой из двух подтверждённых планет длится меньше двенадцати земных суток.',
    ],
    method: 'rv',
    planets: [
      ['d', 0.02881, 5.12338, 0.26, 0.038, 35, '#c89478'],
      ['b', 0.04848, 11.18465, 1.055, 0.055, 192, '#aa927f'],
    ],
  },
  {
    host: 'barnard-s-star',
    key: 'barnard',
    archive: "Barnard's star",
    name: ['Barnard’s Star system', 'Система звезды Барнарда'],
    description: [
      'Four planets orbit this red dwarf in less than a week each. Their gravitational pull makes the star move slightly towards and away from us.',
      'Каждая из четырёх планет облетает этот красный карлик меньше чем за неделю. Их притяжение заставляет звезду немного смещаться то к нам, то от нас.',
    ],
    method: 'rv',
    planets: [
      ['d', 0.0188, 2.3402, 0.263, 0.024, 115, '#d09376'],
      ['b', 0.0229, 3.1542, 0.299, 0.026, 345, '#ad8b7e'],
      ['c', 0.0274, 4.1244, 0.335, 0.03, 218, '#cdb595'],
      ['e', 0.0381, 6.7392, 0.193, 0.033, 50, '#948f88'],
    ],
  },
  {
    host: 'trappist-1',
    key: 'trappist-1',
    archive: 'TRAPPIST-1',
    name: ['TRAPPIST-1 system', 'Система TRAPPIST-1'],
    description: [
      'Seven planets pass in front of this cool red dwarf as seen from Earth. All seven orbits would fit inside Mercury’s orbit around the Sun.',
      'С Земли видно, как семь планет проходят перед диском этого холодного красного карлика. Все семь орбит поместились бы внутри орбиты Меркурия.',
    ],
    method: 'transit',
    planets: [
      ['b', 0.01154, 1.510826, 1.374, 0.069, 18, '#d9926a', 1.116],
      ['c', 0.0158, 2.421937, 1.308, 0.056, 164, '#b78c74', 1.097],
      ['d', 0.02227, 4.049219, 0.388, 0.012, 282, '#dfbb94', 0.788],
      ['e', 0.02925, 6.101013, 0.692, 0.022, 70, '#b5a89a', 0.92],
      ['f', 0.03849, 9.20754, 1.039, 0.031, 206, '#9b9694', 1.045],
      ['g', 0.04683, 12.352446, 1.321, 0.038, 328, '#c3b7a8', 1.129],
      ['h', 0.06189, 18.772866, 0.326, 0.02, 128, '#c1c3c8', 0.755],
    ],
  },
]
