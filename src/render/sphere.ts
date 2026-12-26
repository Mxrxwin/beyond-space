import type { Point, Vec3 } from '../atlas/types.js'
import { mapWidth, mapHeight, surfacePixels } from './surfaces.js'
import { ringExtent, ringProfile, profileWidth } from './rings.js'

const air: Record<string, Vec3> = {
  earth: [0.22, 0.58, 1],
  venus: [1, 0.78, 0.44],
  mars: [0.46, 0.19, 0.1],
  jupiter: [0.42, 0.32, 0.22],
  saturn: [0.54, 0.43, 0.27],
  uranus: [0.29, 0.7, 0.85],
  neptune: [0.18, 0.38, 0.93],
  titan: [0.92, 0.49, 0.18],
  pluto: [0.09, 0.18, 0.3],
  triton: [0.06, 0.12, 0.18],
}
const vacuum: Vec3 = [0, 0, 0]
// The sky-plane direction follows the projected host star. A fixed forward
// component leaves enough of the lit hemisphere visible at every date.
export function lighting([x, y]: Point): Vec3 {
  const d = Math.hypot(x, y)
  return d ? [(0.94 * x) / d, (-0.94 * y) / d, 0.341] : [-0.82, 0.46, 0.341]
}
const vertex = `attribute vec2 p;
varying vec2 q;
void main(){ q=p; gl_Position=vec4(p,0.,1.); }`
const fragment = `precision highp float;
varying vec2 q;
uniform sampler2D day,night,cloud,bands;
uniform float spin,tilt,kind,extent;
uniform vec3 haze,light;
vec4 profile(float d){
 vec4 band=texture2D(bands,vec2(d/extent,.5));
 return (d<1.14 || d>2.42)?vec4(0.):band;
}
void main(){
 vec2 p=q*extent;
 float r=length(p);
 vec3 L=normalize(light);
 mat2 rot=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
 vec2 a=rot*p;
 vec3 axis=vec3(sin(tilt)*.95074,cos(tilt)*.95074,.31);
 vec4 result=vec4(0.);
 if(r<=1.){
   float z=sqrt(max(0.,1.-r*r));
   vec3 N=vec3(p,z);
   float f=dot(N,L);
   vec2 uv=vec2(fract(.54+atan(a.x,z)/6.283185+spin),.5-asin(clamp(a.y,-1.,1.))/3.141593);
   vec3 base=texture2D(day,uv).rgb;
   float lit=pow(max(f,0.),.56);
   float dusk=smoothstep(-.16,.14,f);
   vec3 col=base*(.055+lit*1.02+.06*dusk);
   if(kind==1.){
     float c=texture2D(cloud,vec2(fract(uv.x+.017+spin*.09),uv.y)).r;
     vec3 lights=texture2D(night,uv).rgb;
     vec3 sea=base*vec3(.88,1.09,1.42);
     float water=smoothstep(.04,.22,base.b-base.r);
     float glint=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),27.)*water;
     col=mix(sea,vec3(1.),min(1.,c*1.25))*(.029+lit*1.19);
     col+=vec3(.35,.38,.35)*glint*(1.-c);
     col+=lights*vec3(1.65,1.25,.76)*(1.-smoothstep(-.24,.04,f))*(1.-c*.74);
     col+=vec3(.13,.047,.019)*exp(-abs(f)*17.);
   }
   float limb=pow(1.-z,3.5);
   col+=haze*((.045+.16*(1.-z))*lit+(.048+1.2*smoothstep(-.32,.55,f))*limb+.07*dusk*(1.-lit));
   if(kind==2.)col=vec3(1.,.46,.09)*(.8+base.r*.5)+vec3(.25,.55,.44)*base.g;
   if(kind==3.){
     float denom=dot(axis,L);
     if(abs(denom)>.001){
       float t=-dot(axis,N)/denom;
       if(t>0.)col*=1.-.64*profile(length(N+t*L)).a*dusk;
     }
   }
   result=vec4(col,1.);
 }else if(r<1.09){
   float daySide=smoothstep(-.4,.6,dot(p/r,L.xy));
   float intensity=exp((1.-r)*66.)*(.08+.8*daySide);
   result=vec4(haze*intensity,max(haze.r,max(haze.g,haze.b))*intensity);
 }
 if(kind==3. && (r>1.||a.y<0.)){
   vec3 P=vec3(p,-a.y*.95074/.31);
   vec4 ring=profile(length(P));
   float t=max(0.,-dot(P,L));
   float sunlit=smoothstep(.94,1.06,length(P+t*L));
   ring.rgb*=.22+.78*sunlit;
   result=vec4(ring.rgb*ring.a,ring.a)+result*(1.-ring.a);
 }
 gl_FragColor=result;
}`

type MapSource = HTMLImageElement | HTMLCanvasElement
function remember<K, V>(cache: Map<K, V>, key: K, value: V, limit: number, release?: (v: V) => void) {
  cache.delete(key)
  cache.set(key, value)
  if (cache.size > limit) {
    const oldest = cache.keys().next().value!
    release?.(cache.get(oldest)!)
    cache.delete(oldest)
  }
  return value
}
function createMaps() {
  const maps = new Map<string, HTMLCanvasElement>()
  return (id: string, color?: string) => {
    if (!color) return loadImage(id)
    let c = maps.get(id)
    if (!c) {
      c = document.createElement('canvas')
      c.width = mapWidth
      c.height = mapHeight
      const g = c.getContext('2d')!
      const image = g.createImageData(c.width, c.height)
      image.data.set(surfacePixels(id, color))
      g.putImageData(image, 0, 0)
    }
    return remember(maps, id, c, 4)
  }
}
type DrawSphere = (
  id: string,
  size: number,
  rotation: number,
  light: Vec3,
  color?: string,
) => { canvas: HTMLCanvasElement; extent: number } | undefined
export const images = new Map<string, HTMLImageElement>()
export function loadImage(id: string) {
  let im = images.get(id)
  if (!im) {
    im = new Image()
    im.src = window.embedded?.[id] || 'assets/' + id + '.webp'
  }
  remember(images, id, im, 6)
  return im.complete && im.naturalWidth ? im : null
}
export function createSphere(): DrawSphere {
  const canvas = document.createElement('canvas')
  let draw: DrawSphere | undefined
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    draw = software()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    // Programs, uniforms, frame keys and texture handles belong to the old context.
    draw = undefined
  })
  return (...args) => {
    draw ??= globePipeline(canvas)
    return draw(...args)
  }
}
function globePipeline(canvas: HTMLCanvasElement): DrawSphere {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  })
  const cache = new Map<MapSource, WebGLTexture>()
  if (!gl) return software()
  const program = gl.createProgram()
  if (!program) return software()
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const s = gl.createShader(kind)
    if (!s) return software()
    gl.shaderSource(s, code)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return software()
    gl.attachShader(program, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return software()
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const p = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(p)
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
  const loc = (n: string) => gl.getUniformLocation(program, n)
  const spin = loc('spin'),
    tilt = loc('tilt'),
    kind = loc('kind'),
    extentLoc = loc('extent'),
    haze = loc('haze'),
    lightLoc = loc('light')
  const source = createMaps()
  const slots = ['day', 'night', 'cloud', 'bands'].map(loc)
  let profile: WebGLTexture | null = null
  let last: string | undefined
  const fallback = software()
  const canRenderRings = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= profileWidth
  let viewportWidth = 0
  return (id, size, rotation, light, color) => {
    if (id === 'saturn' && !canRenderRings) return fallback(id, size, rotation, light, color)
    const earth = id === 'earth',
      saturn = id === 'saturn'
    const extent = saturn ? ringExtent : air[id] ? 1.09 : 1
    const width = Math.min(saturn ? 2048 : 1536, Math.max(64, Math.ceil((size * extent) / 64) * 64))
    const key = id + '-' + width + '-' + Math.floor(rotation * 8192) + '-' + light.join()
    if (last === key) return { canvas, extent }
    const maps = [source(id, color)]
    if (earth) maps.push(loadImage('night'), loadImage('clouds'))
    if (maps.some((im) => !im)) return
    if (viewportWidth !== width) {
      viewportWidth = width
      if (canvas.width !== width) canvas.width = canvas.height = width
      gl.viewport(0, 0, width, width)
    }
    maps.forEach((image, i) => {
      const im = image!
      gl.activeTexture(gl.TEXTURE0 + i)
      let tex = cache.get(im)
      if (!tex) {
        tex = gl.createTexture()!
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.generateMipmap(gl.TEXTURE_2D)
      } else gl.bindTexture(gl.TEXTURE_2D, tex)
      remember(cache, im, tex, 6, (t) => gl.deleteTexture(t))
    })
    if (saturn && !profile) {
      profile = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + 3)
      gl.bindTexture(gl.TEXTURE_2D, profile)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        profileWidth,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(ringProfile().buffer),
      )
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    slots.forEach((slot, i) => gl.uniform1i(slot, i === 3 ? (saturn ? 3 : 0) : earth ? i : 0))
    gl.uniform1f(spin, rotation)
    gl.uniform1f(tilt, earth ? 0.22 : saturn ? -0.28 : 0)
    gl.uniform1f(kind, earth ? 1 : id === 'sun' ? 2 : saturn ? 3 : 0)
    gl.uniform1f(extentLoc, extent)
    gl.uniform3f(haze, ...(air[id] ?? vacuum))
    gl.uniform3f(lightLoc, ...light)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    last = key
    return { canvas, extent }
  }
}
// Interpolate diffuse lighting instead of evaluating a fractional power for
// every moving pixel. Keep the exact curve near the terminator and outside
// the unit interval, where interpolation would be least accurate.
const steps = 4096
let diffuse: Float32Array | undefined
function daylight(f: number) {
  if (f <= 0) return 0
  if (f < 0.01 || f >= 1) return Math.pow(f, 0.56)
  diffuse ??= Float32Array.from({ length: steps + 1 }, (_, i) => Math.pow(i / steps, 0.56))
  const t = f * steps,
    i = Math.floor(t)
  return diffuse[i] + (t - i) * (diffuse[i + 1] - diffuse[i])
}
// Software path for browsers with GPU acceleration disabled.
function software(): DrawSphere {
  const source = createMaps()
  const textures = new WeakMap<MapSource, Uint8ClampedArray>(),
    frames = new Map<
      string,
      { w: number; rot: number; c: HTMLCanvasElement; coords: Float32Array; data: ImageData; light: Vec3 }
    >()
  function pixels(im: MapSource) {
    if (!textures.has(im)) {
      const c = document.createElement('canvas'),
        g = c.getContext('2d')!
      c.width = im.width
      c.height = im.height
      g.drawImage(im, 0, 0)
      textures.set(im, g.getImageData(0, 0, c.width, c.height).data)
    }
    return textures.get(im)!
  }
  return (id, size, rotation, light, color) => {
    const im = source(id, color),
      haze = air[id] ?? vacuum,
      earth = id === 'earth',
      n = earth && loadImage('night'),
      cl = earth && loadImage('clouds')
    if (!im || (earth && (!n || !cl))) return
    const w = Math.max(48, Math.min(760, Math.ceil(size / 48) * 48))
    const frame = frames.get(id)
    const sameLight = frame?.light.every((v, i) => Math.abs(v - light[i]) < 0.001)
    if (sameLight && frame && frame.w === w && Math.abs(rotation - frame.rot) < 0.00053)
      return { canvas: frame.c, extent: 1 }
    const c = frame?.c || document.createElement('canvas')
    if (c.width !== w || c.height !== w) c.width = c.height = w
    const g = c.getContext('2d')!,
      data = frame?.w === w ? frame.data : g.createImageData(w, w),
      a = data.data
    const day = pixels(im),
      night = n ? pixels(n) : null,
      cloud = cl ? pixels(cl) : null
    const angle = earth ? 0.22 : id === 'saturn' ? -0.28 : 0,
      cs = Math.cos(angle),
      sn = Math.sin(angle)
    // Orbiting changes the lighting, but not the texture coordinates.
    const resized = frame?.w !== w
    const coords = resized ? new Float32Array(w * w * 5) : frame.coords
    if (resized || !sameLight) {
      for (let j = 0; j < w; j++)
        for (let i = 0; i < w; i++) {
          const x = (2 * i + 1) / w - 1,
            y = 1 - (2 * j + 1) / w,
            z = Math.sqrt(1 - x * x - y * y)
          if (!(z >= 0)) continue
          const f = x * light[0] + y * light[1] + z * light[2],
            k = (j * w + i) * 5
          if (resized) {
            coords[k] = 1.54 + Math.atan2(x * cs - y * sn, z) / (Math.PI * 2)
            coords[k + 1] =
              Math.floor((0.5 - Math.asin(y * cs + x * sn) / Math.PI) * im.height) * im.width
          }
          coords[k + 2] = (earth ? 0.029 : 0.055) + daylight(f) * (earth ? 1.19 : 1.08)
          coords[k + 3] = Math.max(0, Math.min(1, -f * 5))
          const rim = 1 - z
          coords[k + 4] = rim * rim * rim * Math.max(0.05, Math.min(1, f + 0.42)) + 0.04 * Math.max(0, f)
        }
    }
    const width = im.width
    const cloudDrift = rotation * 0.09
    const sun = id === 'sun'
    for (let k = 0, j = 0; k < coords.length; k += 5, j += 4) {
      if (!coords[k]) continue
      const turns = coords[k] + rotation,
        u = turns - Math.floor(turns),
        row = coords[k + 1],
        idx = 4 * (row + Math.floor(u * width)),
        lit = coords[k + 2],
        rim = coords[k + 4]
      if (earth) {
        const cloudU = u + 0.017 + cloudDrift
        const cloudiness = Math.min(
          1,
          cloud![4 * (row + Math.floor((cloudU - Math.floor(cloudU)) * width))] / 206,
        )
        const clear = 1 - cloudiness,
          white = 255 * cloudiness
        const lights = coords[k + 3] * (1 - cloudiness * 0.7)
        a[j] = (day[idx] * 0.9 * clear + white) * lit + night![idx] * 1.55 * lights + rim * haze[0] * 300
        a[j + 1] =
          (day[idx + 1] * 1.15 * clear + white) * lit +
          night![idx + 1] * 1.17 * lights +
          rim * haze[1] * 300
        a[j + 2] =
          (day[idx + 2] * 1.4 * clear + white) * lit +
          night![idx + 2] * 0.79 * lights +
          rim * haze[2] * 300
      } else {
        const factor = sun ? 1 : lit
        for (let l = 0; l < 3; l++) a[j + l] = day[idx + l] * factor + rim * haze[l] * 300
      }
      a[j + 3] = 255
    }
    g.putImageData(data, 0, 0)
    remember(
      frames,
      id,
      { c, w, coords, data, light: !resized && sameLight ? frame.light : light, rot: rotation },
      3,
    )
    return { canvas: c, extent: 1 }
  }
}
