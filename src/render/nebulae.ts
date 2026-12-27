// Illustrative palettes. Each pair describes bright gas and cooler, diffuse
// light. The same colours drive the shader, canvas fallback and small marker.
type Cloud = { shape: number; tilt: number; angle: number; seed: number; bright: string; diffuse: string }

function cloud(
  shape: number,
  tilt: number,
  angle: number,
  seed: number,
  bright: string,
  diffuse: string,
): Cloud {
  return { shape, tilt, angle, seed, bright, diffuse }
}

export const nebulae: Record<string, Cloud> = {
  orion: cloud(0, 0.86, 0.2, 42, '#ff4857', '#537eff'),
  crab: cloud(2, 0.76, 0.36, 1, '#ff642f', '#298ffa'),
  'messier-8': cloud(0, 0.69, -0.24, 8, '#ff2549', '#ad5cd5'),
  'messier-16': cloud(3, 0.88, -0.28, 16, '#ffb22b', '#42bddd'),
  'messier-17': cloud(0, 0.55, 0.41, 17, '#ff6525', '#f13672'),
  'messier-20': cloud(4, 0.92, 0.13, 20, '#fc2959', '#527aff'),
  'messier-27': cloud(5, 0.84, -0.42, 27, '#ff394b', '#2ef9cf'),
  'messier-43': cloud(0, 0.79, 0.57, 43, '#ff4978', '#b56dfa'),
  'messier-57': cloud(1, 0.8, -0.41, 57, '#ff4b1f', '#19ecdc'),
  'messier-76': cloud(5, 0.55, 0.68, 76, '#ff712e', '#57bfff'),
  'messier-78': cloud(6, 0.72, 0.82, 78, '#85bdff', '#464db7'),
  'messier-97': cloud(7, 0.96, -0.2, 97, '#da6856', '#4fddd8'),
}
