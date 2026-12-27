import { nebulae } from './nebulae.js'
import type { Body } from '../atlas/types.js'
import { noiseTable, lensTable, lensWidth, lensHeight } from './optics.js'
import {
  opticsVertex,
  stellarShader,
  diskShader,
  galaxyShader,
  nebulaShader,
  webShader,
} from './radiance.js'

interface Appearance {
  mode: 'star' | 'disk' | 'web' | 'nebula' | 'galaxy'
  seed?: number
  tint?: number[]
  diffuse?: number[]
  inclination?: number
  angle?: number
  shape?: number
  quasar?: number
}
type Presets = Record<string, number[]>
const galaxyViews: Presets = {
  milky: [4, 0.69, -0.25, 5],
  andromeda: [2, 0.32, -0.39, 9],
  triangulum: [3, 0.78, 0.44, 7],
  whirlpool: [2, 0.87, 0.17, 10],
  bode: [2, 0.52, 0.79, 14],
  m87: [0, 0.88, -0.33, 6],
  lmc: [0.5, 0.71, -0.47, 3],
  smc: [0.5, 0.53, 0.61, 13],
}
const diskViews: Presets = {
  sgr: [0.18, 0.19],
  m87star: [0.71, -0.37],
  '3c273': [0.32, 0.36],
  ton: [0.28, -0.25],
  j0313: [0.41, -0.65],
}
const programs = {
  star: stellarShader,
  disk: diskShader,
  galaxy: galaxyShader,
  nebula: nebulaShader,
  web: webShader,
}
export function appearance(o: Body): Appearance | undefined {
  const id = o.id
  let seed = 0
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) % 997
  seed /= 13
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const tint = rgb(o.color)
  const cloud = nebulae[id]
  if (cloud)
    return {
      mode: 'nebula',
      shape: cloud.shape,
      inclination: cloud.tilt,
      angle: cloud.angle,
      seed: cloud.seed,
      tint: rgb(cloud.bright),
      diffuse: rgb(cloud.diffuse),
    }
  if (o.type === 'star') return { mode: 'star', seed, tint }
  if (o.type === 'black' || o.type === 'quasar') {
    const [inclination, angle] = diskViews[id] || [0.2, 0.1]
    const quasar = Number(o.type === 'quasar')
    return {
      mode: 'disk',
      seed,
      inclination,
      angle,
      quasar,
      tint: quasar ? tint : id === 'sgr' ? [1, 0.52, 0.19] : [1, 0.63, 0.29],
    }
  }
  if (id === 'web') return { mode: 'web' }
  if (o.type === 'galaxy') {
    const shape =
      ({ elliptical: 0, lenticular: 0, starburst: 0.5 } as Record<string, number>)[o.morph ?? ''] ?? 2
    const tilt =
      ({ lenticular: 0.28, starburst: 0.35, elliptical: 0.78 } as Record<string, number>)[
        o.morph ?? ''
      ] ?? 0.54 + 0.4 * (seed % 1)
    const vals = galaxyViews[id] || [shape, tilt, seed, seed]
    return { mode: o.type, shape: vals[0], inclination: vals[1], angle: vals[2], seed: vals[3] }
  }
}
function link(gl: WebGLRenderingContext, source: string) {
  const program = gl.createProgram()
  if (!program) throw new Error('Cannot allocate program')
  for (const [type, code] of [
    [gl.VERTEX_SHADER, opticsVertex],
    [gl.FRAGMENT_SHADER, source],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('Cannot allocate shader')
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader error')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.bindAttribLocation(program, 0, 'p')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? 'Link error')
  const uniforms: Record<string, WebGLUniformLocation | null> = {}
  for (const key of [
    'grains',
    'rays',
    'width',
    'clockTime',
    'seed',
    'tint',
    'diffuse',
    'inclination',
    'angle',
    'shape',
    'quasar',
  ])
    uniforms[key] = gl.getUniformLocation(program, key)
  return { program, uniforms }
}
function upload(gl: WebGLRenderingContext, unit: number, w: number, h: number, data: Uint8Array) {
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, axis, unit ? gl.CLAMP_TO_EDGE : gl.REPEAT)
}
function pipeline(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    depth: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) return null
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  upload(gl, 0, 256, 256, noiseTable())
  const compiled = new Map<string, ReturnType<typeof link> | null>()
  return (params: Appearance, size: number, time: number) => {
    if (gl.isContextLost()) return
    const mode = params.mode
    if (!compiled.has(mode)) {
      try {
        if (mode === 'disk') upload(gl, 1, lensWidth, lensHeight, lensTable())
        compiled.set(mode, link(gl, programs[mode]))
      } catch (error) {
        console.warn('Using Canvas fallback for ' + mode, error)
        compiled.set(mode, null)
      }
    }
    const pass = compiled.get(mode)
    if (!pass) return
    const { program, uniforms: u } = pass
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = canvas.height = size
      gl.viewport(0, 0, size, size)
    }
    gl.useProgram(program)
    gl.uniform1i(u.grains, 0)
    if (mode === 'disk') gl.uniform1i(u.rays, 1)
    gl.uniform1f(u.width, size)
    gl.uniform1f(u.clockTime, time)
    if (params.tint) gl.uniform3fv(u.tint, params.tint)
    if (params.diffuse) gl.uniform3fv(u.diffuse, params.diffuse)
    for (const key of ['seed', 'inclination', 'angle', 'shape', 'quasar'] as const)
      if (params[key] != null) gl.uniform1f(u[key], params[key])
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    return canvas
  }
}

// One lazy GPU surface for live objects. Cache up to six static deep-sky
// frames, independent of zoom and DPR. No readPixels on the animation path.
export function createEffects() {
  let draw: ReturnType<typeof pipeline> | undefined,
    last: { id: string; size: number; tick: number } | null = null
  const staticFrames = new Map<string, HTMLCanvasElement>()
  const surface = document.createElement('canvas')
  surface.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    draw = null
    last = null
  })
  surface.addEventListener('webglcontextrestored', () => {
    draw = undefined
  })
  return (o: Body, diameter: number, time: number, animateCloud = false) => {
    const cloud = o.type === 'nebula' && animateCloud
    if (!cloud && staticFrames.has(o.id)) {
      const cached = staticFrames.get(o.id)!
      staticFrames.delete(o.id)
      staticFrames.set(o.id, cached)
      return cached
    }
    if (draw === null) return
    const params = appearance(o)
    if (!params) return
    if (draw === undefined) draw = pipeline(surface)
    if (!draw) return
    const live = cloud || params.mode === 'star' || params.mode === 'disk'
    const size =
      live && !cloud
        ? Math.min(896, Math.max(128, Math.ceil(diameter / 128) * 128))
        : params.mode === 'web'
          ? 1024
          : 768
    const fps = cloud ? 15 : 30
    const tick = live ? Math.floor(time * fps) : -1
    if (last?.id === o.id && last.size === size && last.tick === tick) return surface
    const result = draw(params, size, live ? tick / fps : 0)
    if (!result) return
    last = { id: o.id, size, tick }
    if (live) return surface
    const copy = document.createElement('canvas')
    copy.width = copy.height = size
    copy.getContext('2d')!.drawImage(surface, 0, 0)
    if (staticFrames.size >= 6) staticFrames.delete(staticFrames.keys().next().value!)
    staticFrames.set(o.id, copy)
    return copy
  }
}
