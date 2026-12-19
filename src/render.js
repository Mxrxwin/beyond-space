import { background, field, glow, singularity } from './art.js'
import { AU, LY } from './orbits.js'
import { clamp, project, layer } from './camera.js'
import { createSphere, loadImage } from './sphere.js'

export function renderer(db) {
  const sky = document.querySelector('#sky'),
    world = document.querySelector('#world')
  const g = world.getContext('2d'),
    sphere = createSphere(),
    objects = Object.values(db)
  let w,
    h,
    dpr,
    hits = [],
    boxes = [],
    hover
  const solar = db.solar.children.slice(0, 9)
  const paintSky = () => {
    w = innerWidth
    h = innerHeight
    dpr = Math.min(devicePixelRatio, 2)
    for (const c of [sky, world]) {
      c.width = w * dpr
      c.height = h * dpr
      c.getContext('2d').scale(dpr, dpr)
    }
    background(sky.getContext('2d'), w, h)
  }
  paintSky()
  window.addEventListener('resize', paintSky)
  const hit = (x, y) =>
    hits.find((b) =>
      b.r ? Math.hypot(x - b.x, y - b.y) < b.r : x >= b.x && x < b.x + b.w && y > b.y && y < b.y + b.h,
    )?.id
  function label(o, x, y, r, lang, fixed = false) {
    const name = o.names[lang],
      active = hover === o.id
    g.font = (fixed ? '14' : '12') + 'px Helvetica Neue,Arial,sans-serif'
    const width = g.measureText(name).width + 12
    const choices = [
      [x + 9 + r, y - 11],
      [x - width - 9 - r, y - 11],
      [x - width / 2, y - 28 - r],
      [x - width / 2, y + r + 7],
      [x + 13, y + 25],
      [x - width - 13, y - 45],
    ]
    for (const [u, v] of choices) {
      if (
        u < 12 ||
        u + width > w - 12 ||
        v < 0.117 * h ||
        v > h - 110 ||
        boxes.some((b) => b.x < u + width + 6 && u < b.x + b.w + 6 && v < b.y + 23 && b.y < v + 23)
      )
        continue
      const b = { id: o.id, x: u, y: v, w: width, h: 22 }
      hits.unshift(b)
      boxes.push(b)
      g.save()
      g.shadowColor = 'black'
      g.shadowBlur = 4
      g.fillStyle = active ? '#fff' : fixed ? '#d6e0eb' : '#a9b0bc'
      g.fillText(name, u + 6, v + 15)
      g.restore()
      return
    }
  }
  function dot(x, y, c, r, active) {
    glow(g, x, y, r * 5, c, active ? 0.54 : 0.24)
    g.fillStyle = c
    g.beginPath()
    g.arc(x, y, r, 0, 7)
    g.fill()
    if (active) {
      g.strokeStyle = '#ffffffaa'
      g.beginPath()
      g.arc(x, y, r + 6, 0, 7)
      g.stroke()
    }
  }
  function body(o, x, y, r, time) {
    if (o.type === 'black' || o.type === 'quasar') {
      singularity(g, x, y, r, o.type === 'quasar', time)
      return
    }
    if (['galaxy', 'nebula', 'cluster'].includes(o.type)) {
      g.drawImage(field(o.id), x - r, y - r, r * 2, r * 2)
      return
    }
    let sun = o.type === 'star',
      earth = o.id === 'earth'
    if (sun) glow(g, x, y, r * 1.95, o.color, 0.62)
    if (earth || o.id === 'neptune') {
      let halo = g.createRadialGradient(x, y, r * 0.99, x, y, r * 1.23)
      halo.addColorStop(0, '#3a91ff63')
      halo.addColorStop(0.2, '#2a79eb23')
      halo.addColorStop(1, '#1662e000')
      g.fillStyle = halo
      g.fillRect(x - r * 1.24, y - r * 1.24, r * 2.48, r * 2.48)
    }
    function rings(start) {
      g.save()
      g.translate(x, y)
      g.rotate(-0.28)
      for (let i = 0; i < 125; i++) {
        let rr = r * (1.14 + i * 0.0094)
        if (i > 83 && i < 91) continue
        g.strokeStyle = i % 5 ? '#eedab197' : '#b7a17d77'
        g.lineWidth = r * 0.011
        g.beginPath()
        g.ellipse(0, 0, rr, rr * 0.26, 0, start, start + Math.PI)
        g.stroke()
      }
      g.restore()
    }
    if (o.id === 'saturn') rings(Math.PI)
    const img = o.texture && sphere(o.texture, 2 * r * dpr, (time * (earth ? 0.0036 : 0.007)) % 1)
    if (img) g.drawImage(img, x - r, y - r, 2 * r, 2 * r)
    else {
      let gradient = g.createRadialGradient(x - r * 0.42, y - r * 0.43, 0, x, y, r)
      gradient.addColorStop(0, '#fffaf1')
      gradient.addColorStop(0.56, o.color)
      gradient.addColorStop(1, sun ? o.color : '#070809')
      g.fillStyle = gradient
      g.beginPath()
      g.arc(x, y, r, 0, 7)
      g.fill()
    }
    if (o.id === 'saturn') rings(0)
  }
  function paint({ span, origin, lang, focus, hyp, p, shift, time, film, mouse, measure }) {
    const scale = h / span,
      cx = (w - shift) / 2,
      cy = h * 0.477
    const pos = (v) => project(v, origin, scale, cx, cy)
    hover = hit(...mouse)
    hits = []
    boxes = []
    g.clearRect(0, 0, w, h)
    let target = focus && db[focus]
    let group = target?.type === 'group'
    let end = focus ? 0 : clamp((p - 0.94) / 0.056)
    function cloud(id, r, opacity) {
      if (r < 4 || r > h * 7 || opacity <= 0) return
      let [x, y] = pos(db[id].pos)
      if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) return
      g.globalAlpha = opacity
      g.drawImage(field(id), x - r, y - r, 2 * r, 2 * r)
      g.globalAlpha = 1
    }
    if (!target || group || target.type === 'shell') {
      cloud('kuiper', 50 * AU * scale, 0.65)
      if (hyp) cloud('oort', 100000 * AU * scale, 0.83)
      if (span > 6e7 * LY) cloud('web', 0.73 * h, clamp(Math.log10(span / (6e7 * LY))) * 0.89 * (1 - end))
    }
    if (end > 0) {
      let im = loadImage('cmb'),
        width = Math.min(w * 0.97, h * 1.57)
      if (im) {
        g.globalAlpha = end * 0.68
        g.drawImage(im, cx - width / 2, cy - width / 4, width, width / 2)
        g.globalAlpha = 1
      }
    }
    if (end >= 0.99) {
      world.style.cursor = 'default'
      return
    }
    const show = new Set()
    if (span < 12 * AU) solar.slice(0, 5).forEach((id) => show.add(id))
    if (span >= 0.9 * AU && span < 380 * AU)
      solar.slice(span >= 12 * AU ? 5 : 0).forEach((id) => show.add(id))
    if (span >= 12 * AU && span < 380 * AU) show.add('inner')
    if (span >= 380 * AU && span < 180 * LY) show.add('solar')
    if (span < 0.1 * AU && span < 4.2e7) show.add('moon')
    if (target && target.type !== 'group' && target.type !== 'shell') show.add(focus)
    if (target?.parent) show.add(target.parent)
    if (focus === 'jupiter' || focus === 'galilean' || target?.parent === 'jupiter') {
      show.add('jupiter')
      db.galilean.children.forEach((id) => show.add(id))
    }
    if (focus === 'alpha' || db.alpha.children.includes(focus))
      db.alpha.children.forEach((id) => show.add(id))
    if (span >= 1 * LY && span < 610 * LY) show.add('alpha')
    if (span > 1 * LY && span < 6e5 * LY) {
      for (const o of objects)
        if (
          o.ra &&
          o.type === 'star' &&
          !db.alpha.children.includes(o.id) &&
          span < Math.hypot(...o.pos) * 55
        )
          show.add(o.id)
      for (const id of ['orion', 'crab', 'pleiades']) show.add(id)
    }
    if (span > 8e3 * LY && span < 3e8 * LY) {
      for (const o of objects)
        if (o.type === 'galaxy' && span < Math.max(1e7 * LY, Math.hypot(...o.pos) * 28)) show.add(o.id)
      if (span < 180000 * LY) show.add('sgr')
    }
    if (span > 1.2e7 * LY)
      for (const id of ['local', 'virgo', 'coma', '3c273', 'ton', 'j0313']) show.add(id)
    if (focus === 'm87') show.add('m87star')
    if (focus === 'local' || focus === 'virgo' || focus === 'pleiades')
      target.children.forEach((id) => show.add(id))
    if (focus === 'alpha') show.delete('alpha')
    if (focus === 'galilean') show.delete('galilean')
    if (focus === 'inner') show.delete('inner')
    if (focus === 'solar') show.delete('solar')
    if (focus === 'milky') show.add('solar')
    if (span > 8e3 * LY && span <= 8e4 * LY) show.add('solar')

    if (focus === 'near') show.add('solar')
    if (!focus && span > 3e5 * LY && span < 1.2e7 * LY) show.add('milky')
    const list = [...show].map((id) => db[id])
    g.globalAlpha = 1 - end
    for (const o of list) {
      if (!o.path || o.a * scale < 8 || o.a * scale > w * 2.6) continue
      let c = db[o.parent].pos
      g.beginPath()
      for (const v of o.path) {
        let [x, y] = pos([c[0] + v[0], c[1] + v[1], c[2] + v[2]])
        g.lineTo(x, y)
      }
      g.strokeStyle = 'rgba(166,193,222,.23)'
      g.lineWidth = 0.8
      g.stroke()
    }
    let names = []
    list.sort((a, b) => b.d - a.d)
    for (const o of list) {
      let [x, y] = pos(o.pos),
        diam = o.d * scale
      if (o.type === 'group') diam = 0
      if (o.type === 'cluster' && o.id === focus)
        diam = Math.max(diam, Math.min(h * 0.56, o.d * 3 * scale))
      if (!o.d && o.id === focus) diam = (o.type === 'quasar' ? 4e12 : 1392700 * 1.85) * scale * 0.49
      if (o.id === focus && o.type === 'black') diam *= 3.57
      let r = diam / 2
      if (r > h * 2.5 || x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue
      let primary =
        o.id === focus ||
        solar.includes(o.id) ||
        o.id === 'moon' ||
        o.parent === 'jupiter' ||
        o.type !== 'star' ||
        span < Math.hypot(...o.pos) * 36 ||
        focus === 'alpha'
      let mode = layer(diam, primary)
      if (mode === 'hidden') continue
      if (mode === 'point') {
        r = o.id === 'sun' ? 5 : primary ? 3 : 1.5
        dot(x, y, o.color, r, hover === o.id || measure.includes(o.id))
      } else body(o, x, y, r, time)
      hits.unshift({ x, y, id: o.id, r: Math.max(9, r) })
      if (!film && r < 0.22 * h && primary) names.push({ o, x, y, r })
    }
    if (!film) {
      names.sort(
        (a, b) =>
          Number(b.o.type === 'group') - Number(a.o.type === 'group') ||
          Number(b.o.id === focus) - Number(a.o.id === focus),
      )
      for (const { o, x, y, r } of names) label(o, x, y, r, lang, o.type === 'group')
      if (measure.length) {
        let [x, y] = pos(db[measure[0]].pos),
          [u, v] = measure[1] ? pos(db[measure[1]].pos) : mouse
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(u, v)
        g.setLineDash([5, 5])
        g.strokeStyle = '#c6edff'
        g.stroke()
        g.setLineDash([])
      }
    }
    g.globalAlpha = 1
    world.style.cursor = hit(...mouse) ? 'pointer' : measure.active ? 'crosshair' : 'default'
  }
  return { hit, paint }
}
