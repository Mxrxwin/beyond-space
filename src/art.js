// Seeded particles are illustration layers, never catalogue entries.
export function random(seed = 17) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function glow(g, x, y, r, color, alpha = 1) {
  if (r <= 0) return
  let fill = g.createRadialGradient(x, y, 0, x, y, r)
  fill.addColorStop(0, color)
  fill.addColorStop(1, color.slice(0, 7) + '00')
  g.save()
  g.globalAlpha *= alpha
  g.fillStyle = fill
  g.fillRect(x - r, y - r, 2 * r, 2 * r)
  g.restore()
}
export function background(g, w, h) {
  const rng = random()
  g.fillStyle = '#010204'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < (w * h) / 400; i++) {
    let x = rng() * w,
      y = rng() * h,
      s = rng() ** 7,
      r = 0.23 + s * 0.65
    const color = ['#b4d4ff', '#ffecdb', '#dde9ff', '#cad6e9'][i % 4]
    if (s > 0.78) glow(g, x, y, 4 + 5 * s, color, 0.09 * s)
    g.fillStyle = color
    g.globalAlpha = 0.17 + rng() * 0.63
    g.beginPath()
    g.arc(x, y, r, 0, 7)
    g.fill()
    if (s > 0.985) {
      g.fillRect(x - 3, y - 0.15, 6, 0.3)
      g.fillRect(x - 0.15, y - 3, 0.3, 6)
    }
  }
  g.globalAlpha = 1
}
const sprites = new Map()
export function field(id) {
  if (sprites.has(id)) return sprites.get(id)
  const canvas = document.createElement('canvas'),
    rng = random(241 + id.charCodeAt(0))
  canvas.width = canvas.height = 1200
  const g = canvas.getContext('2d')
  g.translate(600, 600)
  g.globalCompositeOperation = 'lighter'
  const normal = () => rng() + rng() + rng() - 1.5
  if (id === 'web') {
    const nodes = Array.from({ length: 155 }, () => [rng() * 1190 - 595, rng() * 1190 - 595])
    for (const [x, y] of nodes) {
      glow(g, x, y, 48, '#6899fc', 0.13)
      for (const [u, v] of nodes) {
        let dist = Math.hypot(x - u, y - v)
        if (dist > 164 || x >= u) continue
        let warp = normal() * 58
        for (let i = 0; i < 540; i++) {
          let t = rng(),
            s = Math.sin(t * Math.PI),
            b = normal() * 12
          g.fillStyle = i % 8 ? '#8fb9f93b' : '#ffd3bd8d'
          g.fillRect(x + (u - x) * t + b, y + (v - y) * t + warp * s + normal() * 11, 1.3, 1.3)
        }
      }
    }
  } else if (id === 'oort' || id === 'kuiper') {
    for (let i = 0; i < 25000; i++) {
      let a = rng() * Math.PI * 2,
        r = 600 * (id === 'kuiper' ? 0.6 + 0.4 * rng() : 0.05 + 0.95 * rng()),
        z = id === 'kuiper' ? 0 : rng() * 2 - 1
      let f = Math.sqrt(1 - z * z)
      g.fillStyle = i % 7 ? '#becde438' : '#ffe7ca75'
      g.fillRect(
        r * Math.cos(a) * f,
        r * Math.sin(a) * f * (id === 'kuiper' ? 0.73 : 1) + normal() * 7,
        1.1,
        1.1,
      )
    }
  } else {
    const spiral = ['milky', 'andromeda', 'whirlpool', 'triangulum', 'bode'].includes(id)
    const nebula = ['orion', 'crab'].includes(id)
    g.rotate(id === 'andromeda' ? -0.39 : 0.27)
    g.scale(1, id === 'andromeda' ? 0.32 : id === 'milky' ? 0.68 : 0.85)
    glow(g, 0, 0, 520, '#436897', 0.16)
    for (let i = 0; i < 49000; i++) {
      let t = rng() ** 1.36,
        theta = spiral
          ? Math.log(t + 0.07) * 2.51 +
            (i % (id === 'milky' ? 4 : 2)) * Math.PI * (id === 'milky' ? 0.5 : 1) +
            normal() * 0.52
          : rng() * 6.283
      let x = t * 520 * Math.cos(theta) + normal() * 55,
        y = t * 520 * Math.sin(theta) + normal() * 52
      let color = nebula
        ? i % 2
          ? '#d87194'
          : '#72a3f6'
        : t < 0.25
          ? '#ffca88'
          : i % 11
            ? '#8ba9ff'
            : '#ffa5cc'
      if (i % 15 === 0) glow(g, x, y, nebula ? 68 : 26, color, nebula ? 0.022 : 0.036)
      g.fillStyle = color + (nebula ? '48' : '99')
      g.fillRect(x, y, rng() * 2, 1.4)
      if (i % 127 === 0) glow(g, x, y, 6, '#e2ecff', 0.72)
    }
    if (!nebula) {
      glow(g, 0, 0, 190, '#ffb370', 0.66)
      glow(g, 0, 0, 72, '#fff0c2', 0.92)
    }
  }
  if (sprites.size >= 7) sprites.delete(sprites.keys().next().value)
  sprites.set(id, canvas)
  return canvas
}
export function singularity(g, x, y, r, quasar, time) {
  g.save()
  g.translate(x, y)
  g.rotate(-0.23)
  const rng = random(),
    color = quasar ? '#9bcaff' : '#ff912f'
  glow(g, 0, 0, r * 1.7, color, 0.21)
  if (quasar)
    for (const s of [-1, 1]) {
      g.save()
      g.scale(0.09, 1)
      glow(g, 0, s * r, r * 1.55, '#73abff', 0.42)
      g.restore()
    }
  g.globalCompositeOperation = 'lighter'
  function disk(front) {
    for (let i = 0; i < 520; i++) {
      const a = rng() * Math.PI + (front ? 0 : Math.PI) + Math.sin(time * 0.3) * 0.08
      const f = (rng() ** 2 * 0.78 + 0.27) * r
      g.beginPath()
      g.ellipse(0, 0, f, f * 0.17, 0, a, a + rng() * 0.55)
      g.strokeStyle = (i % 4 ? color : '#fff3cd') + '86'
      g.lineWidth = r * (0.002 + rng() * 0.014)
      g.stroke()
    }
  }
  disk(false)
  const R = r * 0.28
  glow(g, 0, 0, R * 1.5, color, 0.8)
  g.globalCompositeOperation = 'source-over'
  g.fillStyle = '#000'
  g.beginPath()
  g.arc(0, 0, R, 0, 7)
  g.fill()
  g.shadowBlur = r * 0.065
  g.shadowColor = color
  g.strokeStyle = '#fff1cc'
  g.lineWidth = r * 0.012
  g.stroke()
  g.globalCompositeOperation = 'lighter'
  disk(true)
  g.restore()
}
