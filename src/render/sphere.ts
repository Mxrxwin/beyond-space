// Orthographic ray/sphere intersection. The texture follows the surface normal
// through axial tilt and longitude rotation; clouds move independently.
const vertex = `attribute vec2 p;
varying vec2 q;
void main(){ q=p; gl_Position=vec4(p,0.,1.); }`
const fragment = `precision highp float;
varying vec2 q;
uniform sampler2D day,night,cloud;
uniform float spin,tilt,kind;
void main(){
 float r=length(q);
 if(r>1.)discard;
 float z=sqrt(max(0.,1.-r*r));
 vec3 N=vec3(q,z),L=normalize(vec3(-.84,.46,.34));
 float f=dot(N,L);
 vec2 a=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*q;
 vec2 uv=vec2(fract(.54+atan(a.x,z)/6.283185+spin),.5-asin(clamp(a.y,-1.,1.))/3.141593);
 vec3 base=texture2D(day,uv).rgb;
 float lit=pow(max(f,0.),.56);
 vec3 col=base*(.045+lit*1.18);
 if(kind==1.){
   float c=texture2D(cloud,vec2(fract(uv.x+.017+spin*.09),uv.y)).r;
   vec3 lights=texture2D(night,uv).rgb;
   vec3 sea=base*vec3(.88,1.09,1.42);
   float water=smoothstep(.04,.22,base.b-base.r);
   float glint=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),27.)*water;
   col=mix(sea,vec3(1.),min(1.,c*1.25))*(.022+lit*1.39);
   col+=vec3(.35,.38,.35)*glint*(1.-c);
   col+=lights*vec3(1.65,1.25,.76)*(1.-smoothstep(-.23,.05,f))*(1.-c*.74);
   col+=vec3(.12,.46,.97)*(.21*pow(1.-z,1.8)+.078)*lit;
   col+=vec3(.24,.63,1.)*pow(1.-z,4.)*(.08+smoothstep(-.4,.55,f)*1.65);
 }
 if(kind==2.)col=vec3(1.,.46,.09)*(.8+base.r*.5)+vec3(.25,.55,.44)*base.g;
 gl_FragColor=vec4(col,1.);
}`
export const images = new Map<string, HTMLImageElement>()
export function loadImage(id: string) {
  if (!images.has(id)) {
    const img = new Image()
    img.src = window.embedded?.[id] || 'assets/' + id + '.webp'
    images.set(id, img)
  }
  const im = images.get(id)!
  return im.complete && im.naturalWidth ? im : null
}
export function createSphere() {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, preserveDrawingBuffer: true })
  const cache = new Map<HTMLImageElement, WebGLTexture>()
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
    kind = loc('kind')
  const slots = ['day', 'night', 'cloud'].map(loc)
  return (id: string, size: number, rotation: number) => {
    const maps = (id === 'earth' ? [id, 'night', 'clouds'] : [id, id, id]).map(loadImage)
    if (!maps.every((x): x is HTMLImageElement => !!x)) return
    const width = Math.min(1536, Math.max(64, Math.ceil(size / 64) * 64))
    if (canvas.width !== width) {
      canvas.width = canvas.height = width
      gl.viewport(0, 0, width, width)
    }
    maps.forEach((im, i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      if (!cache.has(im)) {
        const tex = gl.createTexture()!
        cache.set(im, tex)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.generateMipmap(gl.TEXTURE_2D)
      }
      gl.bindTexture(gl.TEXTURE_2D, cache.get(im)!)
      gl.uniform1i(slots[i], i)
    })
    gl.uniform1f(spin, rotation)
    gl.uniform1f(tilt, id === 'earth' ? 0.22 : id === 'saturn' ? -0.28 : 0)
    gl.uniform1f(kind, id === 'earth' ? 1 : id === 'sun' ? 2 : 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    return canvas
  }
}
// Software path for browsers with GPU acceleration disabled.
function software() {
  const textures = new Map<HTMLImageElement, Uint8ClampedArray>(),
    frames = new Map<string, { w: number; rot: number; c: HTMLCanvasElement; coords: Float32Array }>()
  function pixels(im: HTMLImageElement) {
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
  return (id: string, size: number, rotation: number) => {
    const im = loadImage(id),
      earth = id === 'earth',
      n = earth && loadImage('night'),
      cl = earth && loadImage('clouds')
    if (!im || (earth && (!n || !cl))) return
    const w = Math.max(48, Math.min(760, Math.ceil(size / 48) * 48))
    const frame = frames.get(id)
    if (frame && frame.w === w && Math.abs(rotation - frame.rot) < 0.00053) return frame.c
    const c = frame?.c || document.createElement('canvas')
    c.width = c.height = w
    const g = c.getContext('2d')!,
      data = g.createImageData(w, w),
      a = data.data
    const day = pixels(im),
      night = n ? pixels(n) : null,
      cloud = cl ? pixels(cl) : null
    const angle = earth ? 0.22 : id === 'saturn' ? -0.28 : 0,
      cs = Math.cos(angle),
      sn = Math.sin(angle)
    let coords = frame?.coords
    if (!coords || frame?.w !== w) {
      coords = new Float32Array(w * w * 5)
      for (let j = 0; j < w; j++)
        for (let i = 0; i < w; i++) {
          const x = (2 * i + 1) / w - 1,
            y = 1 - (2 * j + 1) / w,
            z = Math.sqrt(1 - x * x - y * y)
          if (!(z >= 0)) continue
          const f = -x * 0.84 + y * 0.46 + z * 0.34,
            k = (j * w + i) * 5
          coords[k] = 1.54 + Math.atan2(x * cs - y * sn, z) / (Math.PI * 2)
          coords[k + 1] = Math.floor((0.5 - Math.asin(y * cs + x * sn) / Math.PI) * im.height) * im.width
          coords[k + 2] = 0.026 + Math.pow(Math.max(0, f), 0.56) * 1.32
          coords[k + 3] = Math.max(0, Math.min(1, -f * 5))
          coords[k + 4] = Math.pow(1 - z, 3) * Math.max(0.05, Math.min(1, f + 0.42))
        }
    }
    for (let k = 0, j = 0; k < coords.length; k += 5, j += 4) {
      if (!coords[k]) continue
      const u = (coords[k] + rotation) % 1,
        idx = 4 * (coords[k + 1] + Math.floor(u * im.width))
      const cloudiness = earth
        ? Math.min(
            1,
            cloud![4 * (coords[k + 1] + Math.floor(((u + 0.017 + rotation * 0.09) % 1) * im.width))] /
              206,
          )
        : 0
      for (let l = 0; l < 3; l++) {
        let v = day[idx + l]
        if (earth)
          v =
            (v * (0.9 + 0.25 * l) * (1 - cloudiness) + 255 * cloudiness) * coords[k + 2] +
            night![idx + l] * (1.55 - 0.38 * l) * coords[k + 3] * (1 - cloudiness * 0.7) +
            coords[k + 4] * (64 + 108 * l)
        else if (id !== 'sun') v *= coords[k + 2]
        a[j + l] = v
      }
      a[j + 3] = 255
    }
    g.putImageData(data, 0, 0)
    frames.set(id, { c, w, coords, rot: rotation })
    return c
  }
}
