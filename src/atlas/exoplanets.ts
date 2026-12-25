import { systems } from '../data/exoplanets.js'
import { AU, LY, rad, add, equatorial, sample } from './orbits.js'
import type { Catalog, Vec3 } from './types.js'

export function addExoplanets(db: Catalog) {
  const ra = (23 + 6 / 60 + 30.33 / 3600) * 15,
    dec = -(5 + 2 / 60 + 36.46 / 3600)
  db['trappist-1'] = {
    id: 'trappist-1',
    names: ['TRAPPIST-1', 'TRAPPIST-1'],
    type: 'star',
    pos: equatorial(ra, dec, 40),
    ra,
    dec,
    d: 0.12 * db.sun.d,
    color: '#ff8e61',
    extra: 'M8 V',
  }
  db['barnard-s-star'].d = 0.19 * db.sun.d
  db.exoplanets = {
    id: 'exoplanets',
    names: ['Nearby exoplanets', 'Экзопланеты у соседних звёзд'],
    type: 'group',
    pos: db.sun.pos,
    d: 80 * LY,
    color: '#e0b894',
    wiki: 'Exoplanet',
    children: systems.map((s) => s.key + '-system'),
    note: [
      'Explore three red dwarfs and their confirmed planets. Select a system to see the orbits, then choose a planet to visit it.',
      'У этих трёх красных карликов обнаружены планеты. Выбери систему, чтобы увидеть орбиты, а затем планету, чтобы рассмотреть её вблизи.',
    ],
  }
  db.near.children!.unshift('exoplanets')
  for (const { host, key, archive, name, description, method, planets } of systems) {
    const star = db[host],
      group = key + '-system'
    const members = planets.map(([letter]) => key + '-' + letter)
    star.planetarySystem = group
    star.archive = archive
    star.note = description
    db[group] = {
      id: group,
      names: name,
      parent: host,
      type: 'group',
      pos: star.pos,
      color: star.color,
      children: members,
      d: 2 * AU * Math.max(...planets.map((p) => p[1])),
      archive,
      note: description,
      wiki: star.names[0],
    }
    for (const [letter, axis, period, mass, error, phase, color, radius] of planets) {
      const id = key + '-' + letter,
        a = axis * AU
      // Local coordinates preserve orbital detail at interstellar distances.
      // Initial angles separate the markers and carry no epoch information.
      const point = (angle: number): Vec3 => [a * Math.cos(angle), a * Math.sin(angle), 0]
      const label = key === 'barnard' ? 'Barnard' : star.names[0]
      db[id] = {
        id,
        names: [label + ' ' + letter, (key === 'barnard' ? 'Барнард' : star.names[1]) + ' ' + letter],
        type: 'exoplanet',
        parent: host,
        archive,
        texture: id,
        color,
        a,
        period,
        planetData: { method, mass, error, radius },
        d: radius === undefined ? 0 : radius * db.earth.d,
        orbitAt: (turns) => point(phase * rad + 2 * Math.PI * turns),
        path: sample(point),
        pos: add(star.pos, point(phase * rad)),
        note:
          method === 'transit'
            ? [
                'The dip in starlight during a transit reveals the radius of this planet relative to its star.',
                'Когда планета проходит перед звездой, яркость звезды падает. По глубине этого падения можно оценить радиус планеты относительно радиуса звезды.',
              ]
            : [
                'The planet was detected through shifts in its star’s spectrum. The unknown orbital inclination leaves only a lower bound on its mass.',
                'Планету обнаружили по смещению линий в спектре звезды. Наклон орбиты неизвестен, поэтому для массы можно указать только нижнюю границу.',
              ],
      }
    }
  }
}
