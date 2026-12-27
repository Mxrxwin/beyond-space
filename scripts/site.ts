import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { catalog } from '../src/atlas/catalog.js'
import { sharePath } from '../src/atlas/links.js'
import { hostedIndex, previewImage, sharePage, siteRoot } from './metadata.js'

const root = siteRoot(process.env.SITE_URL)
const index = hostedIndex(readFileSync('dist/index.html', 'utf8'), root)
const pages = new Set<string>()
const images = new Set<string>()
const objects = Object.values(catalog())
images.add(previewImage(0).path)
for (const lang of [0, 1] as const) {
  mkdirSync('dist/share/' + (lang ? 'ru' : 'en'), { recursive: true })
  for (const body of objects) {
    const path = sharePath(body.id, lang)
    if (pages.has(path)) throw Error('Duplicate share path ' + path)
    const page = sharePage(root, body, lang)
    images.add(previewImage(lang, body).path)
    writeFileSync('dist/' + path, page)
    pages.add(path)
  }
}
for (const image of images) {
  if (!statSync('dist/' + image).size) throw Error('Empty cover ' + image)
}
const entries = [...index.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)]
for (const ext of ['.js', '.css']) {
  if (!entries.some(([, path]) => path.endsWith(ext))) throw Error('Missing entry ' + ext)
}
for (const [, path] of entries) {
  if (!statSync('dist/' + path).size) throw Error('Empty asset ' + path)
}
if (!readdirSync('dist/assets').some((name) => /^sky-data-.*\.js$/.test(name)))
  throw Error('Missing HIP catalogue chunk')
writeFileSync('dist/index.html', index)
copyFileSync('LICENSE', 'dist/LICENSE.txt')
copyFileSync('SOURCES.md', 'dist/SOURCES.md')
writeFileSync('dist/.nojekyll', '')
console.log(`Prepared ${root.href} with ${pages.size} share pages and ${images.size} covers`)
