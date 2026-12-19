// This project has a flat ES module graph. Also produce a portable, fully embedded viewer.
import { readFileSync as read, writeFileSync as write, cpSync, mkdirSync, readdirSync } from 'node:fs'
import { Script } from 'node:vm'
mkdirSync('dist', { recursive: true })
for (const file of ['index.html', 'assets', 'src']) cpSync(file, 'dist/' + file, { recursive: true })
const files = [
  'nearby',
  'orbits',
  'messier',
  'catalog',
  'optics',
  'radiance',
  'effects',
  'camera',
  'survey',
  'sphere',
  'art',
  'render',
  'details',
  'main',
]
const js = files
  .map((name) =>
    read('src/' + name + '.js', 'utf8')
      .replace(/^import\s*\{[^}]*\}\s*from\s*'[^']+'$/gm, '')
      .replace(/^export /gm, ''),
  )
  .join('\n;\n')
const starData = read('src/sky-data.js', 'utf8').replace(/^export /gm, '')
const standalone = js.replace(
  "import('./sky-data.js')",
  () => 'Promise.resolve().then(()=>{\n' + starData + '\nreturn {starRows,constellations}})',
)
if (standalone === js || /\bimport\s*\(/.test(standalone)) throw new Error('Missing embedded star data')
new Script(standalone)
const embedded = {}
for (const file of readdirSync('assets'))
  embedded[file.split('.')[0]] = 'data:image/webp;base64,' + read('assets/' + file).toString('base64')
const html = read('index.html', 'utf8')
  .replace(
    '<link rel="stylesheet" href="./src/style.css">',
    () => '<style>' + read('src/style.css', 'utf8') + '</style>',
  )
  .replace(
    '<script type="module" src="./src/main.js"></script>',
    () =>
      '<script type="module">window.embedded=' +
      JSON.stringify(embedded) +
      ';\n' +
      standalone +
      '</script>',
  )
write('dist/Beyond-Space.html', html)
