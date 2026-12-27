import { nebulae } from './nebulae.js'
import { drawRuler } from './ruler.js'
import { groupDetail, solarDetail } from './systems.js'
import type { Body, Catalog, Vec3, Point, PaintState, Language } from '../atlas/types.js'
import type { Survey } from '../atlas/survey.js'
import {
  background,
  stardust,
  drawReservoir,
  field,
  glow,
  singularity,
  deepField,
  fieldLight,
} from './art.js'
import { createEffects } from './effects.js'
import { lensExtent } from './optics.js'
import { AU, LY, solarDiameter } from '../atlas/orbits.js'
import { clamp, project, layer, fadeIn } from '../atlas/camera.js'
import { createRings, ringExtent, opacity, saturnRadius } from './rings.js'
import { createSphere, lighting, loadImage } from './sphere.js'

const isAggregate = (id: string) => id === 'inner' || id === 'solar' || id === 'local'

type StillMap = Pick<
  PaintState,
  'span' | 'origin' | 'p' | 'focus' | 'lang' | 'hyp' | 'shift' | 'verticalOffset' | 'film' | 'reduce'
> & {
  hover: string | undefined
}
type Label = { o: Body; x: number; y: number; r: number }
type Box = { id: string; x: number; y: number; w: number; h: number; r?: never }
type Hit = Box | { id: string; x: number; y: number; r: number }

// Projection is linear and the orbital samples are fixed at page load.
// Bound the actual projected ellipse, including its offset from the parent.
function orbitShape(path: Vec3[]) {
  const zero: Vec3 = [0, 0, 0]
  const points = path.map((v) => project(v, zero, 1, 0, 0))
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  return {
    points,
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  }
}

export function renderer(db: Catalog) {
  const sky = document.querySelector<HTMLCanvasElement>('#sky')!,
    dust = document.querySelector<HTMLCanvasElement>('#stardust')!,
    world = document.querySelector<HTMLCanvasElement>('#world')!
  const g = world.getContext('2d')!,
    sphere = createSphere(),
    rings = createRings(),
    effects = createEffects(),
    objects = Object.values(db)
  let survey: Survey | undefined, labelEdge: number
  let still: StillMap | undefined
  let anchors = new Map<string, { slot: number; opacity: number }>()
  let previousTime = 0
  const widths = new Map<string, number>()
  function textWidth(text: string, fixed: boolean) {
    const key = (fixed ? '14/' : '12/') + text
    let width = widths.get(key)
    if (width === undefined) {
      width = g.measureText(text).width
      if (widths.size >= 512) widths.delete(widths.keys().next().value!)
      widths.set(key, width)
    }
    return width
  }
  let surveyCount = 0
  const surveyHits: { id: string; x: number; y: number }[] = []
  const rich = objects.filter((o) => o.number)
  const core = objects.filter((o) => !o.number)
  const orbits = new Map(core.filter((o) => o.path).map((o) => [o.id, orbitShape(o.path!)]))
  let w: number,
    h: number,
    dpr: number,
    hits: Hit[] = [],
    boxes: Box[] = [],
    hover: string | undefined
  const solar = db.solar.children!.filter((id) => id === 'sun' || db[id].type === 'planet')
  let counts = new Map<string, number>()
  // Resize all three layers together, once per painted frame. A drag or
  // a mobile toolbar animation can fire several events before the next paint.
  let resizePending = true
  const resize = () => {
    resizePending = true
  }
  function paintSky() {
    resizePending = false
    still = undefined
    widths.clear()
    anchors.clear()
    w = Math.max(1, innerWidth)
    h = Math.max(1, innerHeight)
    // Keep the label and hit-test coordinate system in CSS pixels. A separate
    // budget per layer bounds the backing stores on high-density displays.
    function fit(canvas: HTMLCanvasElement, pixels: number, limit: number) {
      const ratio = Math.min(
        devicePixelRatio || 1,
        limit,
        8192 / Math.max(w, h),
        Math.sqrt(pixels / (w * h)),
      )
      canvas.width = Math.max(1, Math.floor(w * ratio))
      canvas.height = Math.max(1, Math.floor(h * ratio))
      canvas.getContext('2d')!.scale(canvas.width / w, canvas.height / h)
      return ratio
    }
    dpr = fit(world, 9e6, 2)
    fit(sky, 6e6, 2)
    fit(dust, 2e6, 1.5)
    background(sky.getContext('2d')!, w, h)
    stardust(dust.getContext('2d')!, w, h)
  }
  window.addEventListener('resize', resize)
  function hit(x: number, y: number) {
    if (resizePending || x < 0 || y < 0 || x >= w || y >= h) return
    let closest = Infinity,
      id,
      extended,
      textHit,
      area = Infinity
    for (const b of hits) {
      if (b.r === undefined) {
        if (x >= b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) textHit ??= b.id
        continue
      }
      const ds = (x - b.x) ** 2 + (y - b.y) ** 2
      if (ds >= b.r * b.r) {
        if (b.id !== 'saturn' || b.r <= 9 || ds > (b.r * ringExtent) ** 2) continue
        const dx = x - b.x,
          dy = y - b.y,
          c = Math.cos(0.28),
          s = Math.sin(0.28)
        if (!opacity((saturnRadius * Math.hypot(dx * c - dy * s, (dy * c + dx * s) / 0.31)) / b.r))
          continue
      }
      if (b.r <= 10 && ds < closest) {
        closest = ds
        id = b.id
      }
      if (b.r < area) {
        extended = b.id
        area = b.r
      }
    }
    // A crowded label can graze another planet. Keep the visible dot
    // selectable while giving text precedence over the wider touch halo.
    if (textHit && closest > 25) return textHit
    if (id) return id
    for (let i = 0; i < surveyCount; i++) {
      const b = surveyHits[i]
      const ds = (b.x - x) ** 2 + (b.y - y) ** 2
      if (ds < 49 && ds < closest) {
        closest = ds
        id = b.id
      }
    }
    return id || extended
  }
  function label(
    o: Body,
    x: number,
    y: number,
    r: number,
    lang: Language,
    fixed: boolean,
    previous: typeof anchors,
    step: number,
  ) {
    const name = o.names[lang],
      active = hover === o.id
    g.font = (fixed ? '14' : '12') + 'px Helvetica Neue,Arial,sans-serif'
    const count = counts.get(o.id),
      group = o.satelliteGroup ?? o.planetarySystem
    const suffix = count ? '+' + count : ''
    const nameWidth = textWidth(name, fixed) + 12
    const width = nameWidth + (count ? textWidth(suffix, fixed) + 10 : 0)
    const choices: Point[] = [
      [x + 9 + r, y - 11],
      [x - width - 9 - r, y - 11],
      [x - width / 2, y - 28 - r],
      [x - width / 2, y + r + 7],
      [x + 8 + r, y + 9],
      [x - width - 8 - r, y - 31],
      [x + 8 + r, y - 31],
      [x - width - 8 - r, y + 9],
      [x + 9 + r, y - 18],
      [x - width - 9 - r, y - 4],
      [x + 8 + r, y + 24 + r],
      [x - width - 8 - r, y + 24 + r],
    ]
    // Keep the previous side while it fits. New positions need a larger
    // clearance than an established one, avoiding flips at a boundary.
    const old = previous.get(o.id)
    function fits(slot: number, pad: number, avoidPoints: boolean) {
      const [u, v] = choices[slot]
      return (
        u >= 6 + pad &&
        u + width <= labelEdge - 6 - pad &&
        v >= 0.117 * h - 6 + pad &&
        v <= h - 104 - pad &&
        !boxes.some(
          (b) => b.x < u + width + pad && u < b.x + b.w + pad && v < b.y + 19 + pad && b.y < v + 19 + pad,
        ) &&
        (!avoidPoints ||
          !hits.some(
            (b) =>
              b.r &&
              b.r <= 10 &&
              b.id !== o.id &&
              b.x > u - pad / 2 &&
              b.x < u + width + pad / 2 &&
              b.y > v - pad / 2 &&
              b.y < v + 22 + pad / 2,
          ))
      )
    }
    let slot = old && fits(old.slot, 1, true) ? old.slot : choices.findIndex((_, i) => fits(i, 6, true))
    if (slot < 0)
      slot = old && fits(old.slot, 1, false) ? old.slot : choices.findIndex((_, i) => fits(i, 6, false))
    // Fade out before changing sides. A label must never travel through
    // its planet. Hit boxes follow the visible text, including the count.
    let opacity = 1
    if (old && old.slot !== slot && old.opacity > step) {
      slot = old.slot
      opacity = old.opacity - step
    } else if (old && old.slot !== slot && step < 1) opacity = 0
    else if (old) opacity = Math.min(1, old.opacity + step)
    if (slot < 0) return false
    anchors.set(o.id, { slot, opacity })
    const [u, v] = choices[slot]
    const b = { id: o.id, x: u, y: v, w: width, h: 22 }
    if (opacity * g.globalAlpha >= 0.35) {
      hits.unshift(b)
      if (count) hits.unshift({ ...b, id: group!, x: u + nameWidth, w: width - nameWidth })
    }
    boxes.push(b)
    g.save()
    g.globalAlpha *= opacity
    g.shadowColor = 'black'
    g.shadowBlur = 4
    g.lineJoin = 'round'
    g.lineWidth = 3
    g.strokeStyle = 'rgba(0,0,0,.67)'
    g.strokeText(name, u + 6, v + 15)
    g.fillStyle = active ? '#fff' : fixed ? '#d6e0eb' : '#a9b0bc'
    g.fillText(name, u + 6, v + 15)
    if (count) {
      g.fillStyle = hover === group ? 'white' : '#95d7ff'
      g.fillText(suffix, u + nameWidth + 3, v + 15)
    }
    g.restore()
    return opacity < 1
  }
  function dot(x: number, y: number, c: string, r: number, active: boolean) {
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
  function body(o: Body, x: number, y: number, r: number, time: number, close: boolean) {
    const half = o.type === 'star' ? r * 1.55 : r
    if (
      o.id === 'milky' ||
      (r >= 32 && ['star', 'galaxy', 'nebula', 'quasar', 'black'].includes(o.type))
    ) {
      const frame = effects(o, 2 * half * dpr, time, close)
      if (frame) {
        g.drawImage(frame, x - half, y - half, 2 * half, 2 * half)
        return
      }
    }
    if (o.type === 'black' || o.type === 'quasar') {
      singularity(g, x, y, r, o.type === 'quasar', time)
      return
    }
    if (['galaxy', 'nebula', 'cluster'].includes(o.type)) {
      if (o.morph) {
        g.save()
        g.translate(x, y)
        g.rotate((o.number ?? 0) * 2.4)
        g.drawImage(deepField(o.morph, o.id), -r, -r, r * 2, r * 2)
        g.restore()
      } else g.drawImage(field(o.id), x - r, y - r, r * 2, r * 2)
      if (close) fieldLight(g, x, y, r, o.number ?? 45, time, nebulae[o.id]?.bright)
      return
    }
    const sun = o.type === 'star',
      earth = o.id === 'earth'
    if (sun) glow(g, x, y, r * 1.95, o.color, 0.62)
    const model = o.type === 'exoplanet' || o.type === 'dwarf' || (o.type === 'moon' && o.id !== 'moon')
    const source = o.type === 'exoplanet' ? db[o.parent!] : db.sun
    const light = lighting(project(source.pos, o.pos, 1, 0, 0))
    const img =
      o.texture && (!model || r >= 14)
        ? sphere(
            o.texture,
            2 * r * dpr,
            (time * (earth ? 0.0036 : 0.007)) % 1,
            light,
            model ? o.color : undefined,
          )
        : undefined
    const separateRings = o.id === 'saturn' && img?.extent === 1
    if (separateRings) rings(g, x, y, r, false)
    if (img) {
      const size = r * img.extent
      g.drawImage(img.canvas, x - size, y - size, size * 2, size * 2)
    } else {
      const gradient = g.createRadialGradient(x + r * light[0] * 0.6, y - r * light[1] * 0.6, 0, x, y, r)
      gradient.addColorStop(0, '#fffaf1')
      gradient.addColorStop(0.56, o.color)
      gradient.addColorStop(1, sun ? o.color : '#070809')
      g.fillStyle = gradient
      g.beginPath()
      g.arc(x, y, r, 0, 7)
      g.fill()
    }
    if (separateRings) rings(g, x, y, r, true)
  }
  function paint({
    span,
    opacity = 1,
    origin,
    lang,
    focus,
    hyp,
    p,
    shift,
    verticalOffset = 0,
    time,
    orbitDays,
    film,
    mouse,
    measure,
    reduce,
  }: PaintState) {
    if (resizePending) paintSky()
    const scale = h / span,
      cx = (w - shift) / 2,
      cy = h * 0.477 + verticalOffset
    // A remote jump can fade a retained map without invalidating its pixels.
    if (world.style.opacity !== String(opacity)) world.style.opacity = String(opacity)
    const nextHover = hit(...mouse)
    // Keep the existing canvas AND its hit regions. Compare against the last
    // painted centre, so even subpixel camera movement eventually repaints.
    const outerSolar = span >= 6000 * AU && (!focus || focus === 'oort')
    const wide = (outerSolar || span >= 7 * LY) && !measure.active && !measure.length
    if (
      wide &&
      still &&
      still.span === span &&
      still.p === p &&
      still.focus === focus &&
      still.shift === shift &&
      still.verticalOffset === verticalOffset &&
      still.lang === lang &&
      still.hyp === hyp &&
      still.film === film &&
      still.reduce === reduce &&
      still.hover === nextHover &&
      Math.hypot(origin[0] - still.origin[0], origin[1] - still.origin[1], origin[2] - still.origin[2]) *
        scale *
        dpr <
        1 / 32
    )
      return
    still = undefined
    hover = nextHover
    function retainMap() {
      if (wide)
        still = {
          span,
          origin: [...origin],
          p,
          focus,
          lang,
          hyp,
          shift,
          verticalOffset,
          film,
          reduce,
          hover,
        }
    }
    const pos = (v: Vec3) => project(v, origin, scale, cx, cy)
    // Only scenery uses parallax. Bound both offsets by the extra border
    // around each layer. Local orbital motion is negligible at this scale.
    const depth = clamp(Math.log10((123e9 * LY) / span) / 20)
    if (reduce) {
      sky.style.transform = dust.style.transform = 'none'
    } else {
      const [dx, dy] = project(origin, [0, 0, 0], 1 / (LY + span + Math.hypot(...origin)), 0, 0)
      const x = -dx * 0.038 * w - Math.min(shift, w) * 0.024
      const y = -dy * 0.038 * h + verticalOffset * 0.08
      sky.style.transform = `translate(${x * 0.18}px,${y * 0.18}px) scale(${1.03 + 0.065 * depth})`
      dust.style.transform = `translate(${x}px,${y}px) scale(${1.15 + 0.38 * depth})`
    }
    dust.style.opacity = String(0.26 + 0.74 * depth)
    labelEdge = w - shift
    surveyCount = 0
    hits = []
    boxes = []
    g.clearRect(0, 0, w, h)
    const target = focus ? db[focus] : undefined
    const group = target?.type === 'group'
    const end = focus ? 0 : fadeIn(0.94, 0.996, p)
    function cloud(id: 'oort' | 'kuiper' | 'web', r: number, opacity: number) {
      if (r < 4 || r > h * 7 || opacity <= 0) return
      const [x, y] = pos(db[id].pos)
      if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) return
      g.globalAlpha = opacity * fadeIn(4, 26, r) * (1 - fadeIn(4 * h, 7 * h, r))
      if (id === 'web') {
        const frame = effects(db.web, 2 * r * dpr, time)
        g.drawImage(frame || field(id), x - r, y - r, 2 * r, 2 * r)
      } else {
        // At overview scale reduce particle brightness with projected area.
        g.globalAlpha *= Math.min(1, (r / 108) ** 2)
        drawReservoir(g, id, x, y, r, w, h)
      }
      g.globalAlpha = 1
    }
    if (!target || group || target.type === 'shell') {
      cloud('kuiper', 50 * AU * scale, 0.65)
      if (hyp) cloud('oort', 100000 * AU * scale, 0.83)
      if (span > 6e7 * LY) {
        const progress = fadeIn(0.83, 0.965, p)
        cloud(
          'web',
          (1.48 - 0.77 * progress) * h,
          fadeIn(0, 1, Math.log10(span / (6e7 * LY))) * 0.92 * (1 - end),
        )
      }
    }
    let live = false
    if (!focus && p > 0.83) {
      // Begin decoding while the web is still visible.
      const im = loadImage('cmb')
      if (!im && end > 0) live = true
      if (im && end > 0) {
        const width = Math.min(w * 0.97, h * 1.57)
        g.globalAlpha = end * 0.68
        g.drawImage(im, cx - width / 2, cy - width / 4, width, width / 2)
        g.globalAlpha = 1
      }
    }
    if (end >= 0.99) {
      if (!live) retainMap()
      world.style.cursor = 'default'
      return
    }
    const show = new Set<string>()
    const visibility = new Map<string, number>()
    const [gx, gy] = project(db.andromeda.pos, db.milky.pos, scale, 0, 0)
    const { inner, outer, local } = groupDetail(scale, Math.hypot(gx, gy))
    function include(id: string, alpha: number) {
      if (alpha <= 0) return
      show.add(id)
      visibility.set(id, alpha)
    }
    for (const id of solar) {
      if (id === 'sun' || db.inner.children!.includes(id)) include(id, inner)
      else if (span >= 0.9 * AU) include(id, outer)
    }
    include('inner', (1 - inner) * outer)
    if (span < 180 * LY) include('solar', 1 - outer)
    if (focus === 'alpha' || db.alpha.children!.includes(focus ?? ''))
      db.alpha.children!.forEach((id) => show.add(id))
    if (span >= 1 * LY && span < 610 * LY) show.add('alpha')
    if (span > 1 * LY && span < 6e5 * LY) {
      for (const o of core)
        if (
          o.ra &&
          o.type === 'star' &&
          !db.alpha.children!.includes(o.id) &&
          span < Math.hypot(...o.pos) * 55
        )
          show.add(o.id)
      for (const id of ['orion', 'crab', 'pleiades']) show.add(id)
    }
    if (focus === 'exoplanets') {
      show.clear()
      show.add('solar')
      for (const system of db.exoplanets.children!) show.add(db[system].parent!)
    }
    counts = solarDetail(db, show, target, span, scale, pos, visibility)
    if (span > 8e3 * LY && span < 3e8 * LY) {
      for (const o of core)
        if (o.type === 'galaxy' && span < Math.max(1e7 * LY, Math.hypot(...o.pos) * 28)) show.add(o.id)
      if (focus === 'milky' || span < 180000 * LY) show.add('sgr')
    }
    if (span > 1.2e7 * LY) for (const id of ['virgo', 'coma', '3c273', 'ton', 'j0313']) show.add(id)
    if (focus === 'm87') show.add('m87star')
    if (focus === 'local' || focus === 'virgo' || focus === 'pleiades')
      target!.children!.forEach((id) => show.add(id))
    if (focus === 'alpha') show.delete('alpha')
    if (focus === 'inner') show.delete('inner')
    if (focus === 'solar') show.delete('solar')
    if (focus === 'milky') show.add('solar')
    if (span > 8e3 * LY && span <= 8e4 * LY) show.add('solar')

    if (focus === 'near') show.add('solar')
    if (!focus && span > 3e5 * LY && span < 1.2e7 * LY) show.add('milky')
    // Exclude distant objects that only overlap this scale in projection.
    if (span > 60 * LY && span < 1.5e9 * LY) {
      const centerLY = Math.hypot(...origin) / LY
      for (const o of rich) {
        const ly = (o.low! + o.high!) / 2
        if (Math.abs(ly - centerLY) > (1.3 * span) / LY || ly * 30 < span / LY) continue
        if (o.type === 'galaxy' && span > 1.2e8 * LY && !focus) continue
        show.add(o.id)
      }
    }
    if (focus === 'andromeda' || focus === 'bode') target!.children!.forEach((id) => show.add(id))
    // Collapse the catalogue members into the cluster at overview scale.
    // In a close view keep the individual positions and prioritise member labels.
    if (span > 3.5e7 * LY && focus !== 'virgo' && !db.virgo.children!.includes(focus ?? '')) {
      for (const id of db.virgo.children!) show.delete(id)
    }
    if (span > 3e5 * LY && focus !== 'local' && !db.local.children!.includes(focus ?? '')) {
      for (const id of db.local.children!) {
        // Keep the two main galaxies until their projected centres converge.
        if (id === 'milky' || id === 'andromeda' || show.has(id)) {
          show.delete(id)
          include(id, local)
        }
      }
      include('local', 1 - local)
    }
    if (focus === 'virgo') {
      for (const id of show) if (id !== focus && !target!.children!.includes(id)) show.delete(id)
    }
    // Keep selected endpoints when the normal scale filters collapse their system.
    if (target) {
      visibility.delete(target.id)
      if (target.parent) visibility.delete(target.parent)
      if (focus === 'dwarfs' || focus === 'kuiper')
        for (const id of target.children ?? []) visibility.delete(id)
    }
    for (const id of measure) {
      show.add(id)
      visibility.delete(id)
    }
    const alpha = (id: string) => (1 - end) * (visibility.get(id) ?? 1)
    const list = [...show].map((id) => db[id])
    g.globalAlpha = 1 - end
    for (const o of list) {
      if (!o.path || o.a! * scale < 8 || o.a! * scale > w * 2.6) continue
      const [x, y] = pos(db[o.parent!].pos)
      const orbit = orbits.get(o.id)!
      g.globalAlpha = alpha(o.id) * fadeIn(8, 16, o.a! * scale)
      if (
        x + orbit.right * scale < -1 ||
        x + orbit.left * scale > w + 1 ||
        y + orbit.bottom * scale < -1 ||
        y + orbit.top * scale > h + 1
      )
        continue
      g.beginPath()
      for (const [dx, dy] of orbit.points) g.lineTo(x + dx * scale, y + dy * scale)
      const highlight = hover === o.id || measure.includes(o.id)
      g.strokeStyle = highlight ? 'rgba(177,222,255,.77)' : 'rgba(166,193,222,.23)'
      g.lineWidth = highlight ? 1.4 : 0.8
      g.stroke()
      // A short segment in the parent's reference frame indicates orbital
      // direction, including retrograde motion. No history buffer needed.
      if (orbitDays !== undefined && o.orbitAt && o.period && o.a! * scale >= 24) {
        g.globalAlpha *= fadeIn(24, 35, o.a! * scale)
        const phase = (orbitDays % o.period) / o.period
        const projected = (u: number) => project(o.orbitAt!(u), [0, 0, 0], scale, x, y)
        const start = projected(phase - 0.085)
        const end = projected(phase)
        const fade = g.createLinearGradient(...start, ...end)
        fade.addColorStop(0, o.color + '00')
        fade.addColorStop(1, o.color + 'd9')
        g.strokeStyle = fade
        g.lineWidth = 1.8
        g.beginPath()
        g.moveTo(...start)
        for (let i = 1; i <= 16; i++) g.lineTo(...projected(phase - 0.085 * (1 - i / 16)))
        g.stroke()
        g.lineWidth = 0.8
      }
    }
    const names: Label[] = []
    if (
      survey &&
      focus !== 'exoplanets' &&
      (!focus ||
        group ||
        target?.type === 'cluster' ||
        target?.type === 'nebula' ||
        target?.type === 'star')
    ) {
      survey.visible(span, origin, labelEdge, h, cx, cy, (s, x, y, intensity) => {
        if (show.has(s.id)) return
        const active = hover === s.id || measure.includes(s.id)
        const size = clamp(3.8 - s.mag * 0.38, 1.3, 4.2)
        g.globalAlpha = (1 - end) * intensity * (active ? 1 : clamp(1.08 - s.mag * 0.07, 0.42, 1))
        if (active || s.mag < 2.5) dot(x, y, s.color, size * 0.66, active)
        else {
          g.fillStyle = s.color
          g.fillRect(x - size / 2, y - size / 2, size, size)
        }
        const marker = (surveyHits[surveyCount] ??= { id: s.id, x, y })
        marker.id = s.id
        marker.x = x
        marker.y = y
        surveyCount++
        if (!film && (active || (s.mag < 2.15 && intensity > 0.5)))
          names.push({ o: survey!.card(s.id)!, x, y, r: 3 })
      })
      g.globalAlpha = 1 - end
    }
    list.sort((a, b) => b.d - a.d)
    for (const o of list) {
      const [x, y] = pos(o.pos)
      let diam = o.d * scale
      if (o.type === 'group') diam = 0
      if (o.type === 'cluster' && o.id === focus && !o.children)
        diam = Math.max(diam, Math.min(h * 0.56, o.d * 3 * scale))
      if (!o.d && o.id === focus && o.type === 'exoplanet') diam = db.earth.d * scale
      else if (!o.d && o.id === focus)
        diam = (o.type === 'quasar' ? 4e12 * 0.94 : solarDiameter * 1.85 * 0.49) * scale
      if (o.id === focus && o.type === 'black') diam *= lensExtent
      let r = diam / 2
      const bound = o.id === 'saturn' ? r * ringExtent : r
      if (r > h * 2.5 || x + bound < 0 || y + bound < 0 || x - bound > w || y - bound > h) continue
      // At the old culling boundary a galaxy fills five screen heights.
      // Build up its unresolved light gradually as individual HIP stars
      // recede. The same log-scale envelope applies in both directions.
      const light = o.type === 'galaxy' ? fadeIn(0, Math.log(6), Math.log((2.5 * h) / r)) : 1
      if (light === 0) continue
      const primary =
        o.id === focus ||
        measure.includes(o.id) ||
        solar.includes(o.id) ||
        o.type !== 'star' ||
        span < Math.hypot(...o.pos) * 36 ||
        focus === 'alpha' ||
        focus === 'exoplanets'
      const mode = layer(diam, primary)
      if (mode === 'hidden') continue
      // Blend around the point-to-surface threshold without drawing a
      // detailed body below 10 px or introducing a second hit target.
      const detail = fadeIn(10, 16, diam)
      const marker = o.id === 'sun' ? 5 : o.number ? 2.3 : primary ? 3 : 1.5
      if (detail < 1) {
        g.globalAlpha = alpha(o.id) * (1 - detail)
        dot(x, y, nebulae[o.id]?.bright ?? o.color, marker, hover === o.id || measure.includes(o.id))
      }
      if (mode === 'point') r = marker
      else if (detail > 0) {
        const close =
          o.id === focus &&
          r >= 56 &&
          (o.type === 'nebula' || o.morph === 'open' || o.morph === 'globular' || o.id === 'pleiades')
        if ((close && !reduce) || (o.type !== 'galaxy' && o.type !== 'nebula' && o.type !== 'cluster'))
          live = true
        g.globalAlpha =
          alpha(o.id) * light * detail * (o.id === focus && o.type === 'cluster' && o.children ? 0.21 : 1)
        body(o, x, y, r, reduce ? 0 : time, close)
      }
      g.globalAlpha = 1 - end
      // A barely visible, oversized disc must not intercept the whole map.
      if (light < 0.4) continue
      const aggregate = isAggregate(o.id)
      if (alpha(o.id) >= (aggregate ? 0.5 : 0.32)) hits.unshift({ x, y, id: o.id, r: Math.max(9, r) })
      if (
        !film &&
        r < 0.22 * (w <= 680 ? Math.min(w, h) : h) &&
        primary &&
        !(o.id === focus && o.children && o.type === 'cluster')
      )
        names.push({ o, x, y, r: Math.max(r, bound) })
    }
    const previous = anchors
    anchors = new Map()
    const step = reduce || time <= previousTime ? 1 : Math.min(1, (time - previousTime) / 0.115)
    previousTime = time
    if (!film) {
      const priority = ({ o }: Label) =>
        o.id === hover
          ? -100
          : o.id === focus
            ? -90
            : measure.includes(o.id)
              ? -80
              : target?.children?.includes(o.id)
                ? -70
                : o.type === 'group'
                  ? -60
                  : !o.hip && !o.number
                    ? -30
                    : (o.mag ?? 0)
      names.sort((a, b) => priority(a) - priority(b))
      const limit = Math.max(
        9,
        focus === 'virgo' ? target!.children!.length : 0,
        Math.min(28, Math.floor((labelEdge * h) / 50000)),
      )
      for (const { o, x, y, r } of names) {
        if (boxes.length >= limit) break
        const aggregate = isAggregate(o.id)
        g.globalAlpha = (1 - end) * fadeIn(aggregate ? 0.6 : 0.37, 0.92, visibility.get(o.id) ?? 1)
        if (g.globalAlpha > 0 && label(o, x, y, r, lang, o.type === 'group', previous, step)) live = true
      }
      g.globalAlpha = 1 - end
      if (measure.length) {
        const [x, y] = pos(db[measure[0]].pos),
          [u, v] = measure[1] ? pos(db[measure[1]].pos) : mouse
        drawRuler(g, [x, y], [u, v], w, h, measure.length === 2)
      }
    }
    g.globalAlpha = 1
    if (!live) retainMap()
    world.style.cursor = hit(...mouse) ? 'pointer' : measure.active ? 'crosshair' : 'default'
  }
  return {
    hit,
    paint,
    dispose() {
      window.removeEventListener('resize', resize)
    },
    useSurvey(layer: Survey) {
      still = undefined
      survey = layer
    },
  }
}
