import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog } from '../src/atlas/catalog.js'
import { destinationLink, pageTitle, sharePath } from '../src/atlas/links.js'
import { hostedIndex, sharePage, siteRoot } from '../scripts/metadata.js'

const db = catalog()
const root = siteRoot('https://example.org/test/atlas')

test('build URL accepts HTTPS directories and rejects private or ambiguous URL components', () => {
  assert.equal(root.href, 'https://example.org/test/atlas/')
  assert.equal(siteRoot('  ').href, 'https://beyond-space-mxrxwin.vercel.app/')
  assert.equal(siteRoot('https://example.org').href, 'https://example.org/')
  for (const value of [
    'https://a:b@example.org/',
    'https://example.org/?q',
    'https://example.org/#home',
    'http://example.org/',
    'file:///tmp/',
    '/folder/',
    'javascript:alert(1)',
  ])
    assert.throws(() => siteRoot(value))
})

test('the hosted homepage has one title, one description and an absolute preview', () => {
  const source = readFileSync('index.html', 'utf8')
  const html = hostedIndex(source, root)
  assert.equal(html.split('<title>').length, 2)
  assert.equal(html.split('name="description"').length, 2)
  assert.ok(html.includes('<title>' + pageTitle(0) + '</title>'))
  assert.ok(html.includes('property="og:url" content="' + root.href + '"'))
  assert.ok(html.includes('property="og:image" content="' + root.href + 'preview/milky.jpg"'))
  assert.ok(!source.includes('property="og:url"'))
  assert.throws(() => hostedIndex(html, root))
})

test('each primary object has two distinct preview URLs and returns to its atlas hash', () => {
  const paths = new Set<string>()
  for (const body of Object.values(db)) {
    for (const lang of [0, 1] as const) {
      const path = sharePath(body.id, lang)
      const url = root.href + path
      assert.equal(destinationLink(root.href + 'index.html?profile=1#about', body.id, lang, true), url)
      assert.equal(destinationLink(root.href + '#earth', body.id, lang, true), url)
      assert.equal(paths.has(path.toLowerCase()), false)
      paths.add(path.toLowerCase())
      const html = sharePage(root, body, lang)
      assert.ok(html.includes('rel="canonical" href="' + url + '"'))
      assert.ok(html.includes('property="og:url" content="' + url + '"'))
      assert.ok(html.includes('property="og:locale" content="' + (lang ? 'ru_RU' : 'en_US') + '"'))
      assert.match(html, /name="twitter:card" content="summary_large_image"/)
      assert.match(html, /property="og:description" content="[^"]+"/)
      const target = html.match(/location\.replace\("([^"]+)"\)/)![1]
      assert.ok(html.includes('<a href="' + target + '"'))
      assert.equal(new URL(target, url).href, root.href + '#' + body.id)
    }
  }
  assert.equal(paths.size, 504)
})

test('cover, title and description follow the selected language', () => {
  for (const id of ['sun', 'sgr', 'milky', 'orion']) {
    for (const lang of [0, 1] as const) {
      const html = sharePage(root, db[id], lang)
      const image = root.href + 'preview/' + id + (lang ? '-ru' : '') + '.jpg'
      assert.ok(html.includes('property="og:image" content="' + image + '"'))
      assert.ok(html.includes('name="twitter:image" content="' + image + '"'))
      assert.ok(html.includes('<title>' + db[id].names[lang] + ' · BEYOND°</title>'))
    }
  }
  assert.match(sharePage(root, db.sgr, 1), /Телескоп горизонта событий/)
  assert.match(sharePage(root, db.earth, 1), /Океаны покрывают/)
  assert.match(sharePage(root, db['messier-57'], 0), /Planetary nebula.*1,600–3,800 light-years/)
})

test('about, survey, development and portable links retain hash navigation without profiling', () => {
  const local = 'file:///tmp/Beyond-Space.html'
  assert.equal(destinationLink(local + '?profile=1#sun', 'earth', 0, true), local + '#earth')
  assert.equal(destinationLink(root.href + '?profile=1&x=2', 'sun', 0, false), root.href + '?x=2#sun')
  for (const id of ['about', 'hip-30438'])
    assert.equal(destinationLink(root.href + '?profile=1#earth', id, 1, true), root.href + '#' + id)
})

test('catalogue text is escaped and malformed destination ids cannot escape the share directory', () => {
  const html = sharePage(root, { ...db.earth, names: ['<script>', ''], note: ['A "B" & <C>', ''] }, 0)
  assert.match(html, /&lt;script&gt;/)
  assert.match(html, /A &quot;B&quot; &amp; &lt;C&gt;/)
  assert.equal(html.split('<script>').length, 2)
  for (const id of ['../earth', 'earth?query', 'Earth', 'x"</script>', ''])
    assert.throws(() => sharePage(root, { ...db.earth, id }, 0))
})
