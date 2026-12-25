import { cpSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { Script } from 'node:vm'
import { build } from 'vite'

// The normal site fetches maps on demand. The portable viewer has no server.
cpSync('assets', 'dist/assets', { recursive: true })
const embedded: Record<string, string> = {}
for (const file of readdirSync('assets').filter((file) => file.endsWith('.webp'))) {
  embedded[file.slice(0, -5)] =
    'data:image/webp;base64,' + readFileSync('assets/' + file).toString('base64')
}
const output = await build({
  configFile: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    write: false,
    target: 'es2022',
    minify: true,
    lib: { entry: 'src/main.tsx', formats: ['iife'], name: 'BeyondSpace' },
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const files = (Array.isArray(output) ? output : [output]).flatMap((bundle) =>
  'output' in bundle ? bundle.output : [],
)
const [entry] = files
if (
  files.length !== 1 ||
  entry?.type !== 'chunk' ||
  entry.imports.length ||
  entry.dynamicImports.some((id) => id !== entry.fileName) ||
  /\bimport\s*\(/.test(entry.code)
)
  throw Error('Portable build requires a single script')
new Script(entry.code)
const html = readFileSync('index.html', 'utf8')
  .replace(
    '<link rel="stylesheet" href="./src/style.css" />',
    () => '<style>' + readFileSync('src/style.css', 'utf8') + '</style>',
  )
  .replace(
    '<script type="module" src="./src/main.tsx"></script>',
    () =>
      '<script>window.embedded=' +
      JSON.stringify(embedded) +
      ';\n' +
      entry.code.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
if (html.includes('./src/') || !html.includes('window.embedded='))
  throw Error('Incomplete standalone HTML')
writeFileSync('dist/Beyond-Space.html', html)
