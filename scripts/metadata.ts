import { description } from '../src/data/descriptions.js'
import { types } from '../src/atlas/catalog.js'
import { pageTitle, sharePath } from '../src/atlas/links.js'
import type { Body, Language } from '../src/atlas/types.js'
import { morphologies } from '../src/data/messier.js'

export function siteRoot(value?: string) {
  const input = value?.trim() || 'https://beyond-space-mxrxwin.vercel.app/'
  const url = new URL(input)
  if (!/^https:\/\//i.test(input) || url.username || url.password || /[?#\\]/.test(input))
    throw Error('SITE_URL must be an HTTPS directory URL without credentials, query or fragment')
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  return url
}

function escapeHTML(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const artwork = {
  milky: ['The spiral arms of the Milky Way', 'Спиральные рукава Млечного Пути'],
  sgr: ['Light around Sagittarius A*', 'Свет вокруг чёрной дыры Стрелец A*'],
  sun: ['The glowing surface of the Sun', 'Светящаяся поверхность Солнца'],
  orion: ['Clouds of gas in the Orion Nebula', 'Облака газа в туманности Ориона'],
}

export function previewImage(lang: Language, body?: Body) {
  const cover =
    body && (body.id === 'sgr' || body.id === 'orion' || body.id === 'sun') ? body.id : 'milky'
  return {
    path: 'preview/' + cover + (lang ? '-ru.jpg' : '.jpg'),
    alt: 'BEYOND° · ' + artwork[cover][lang],
  }
}

function socialTags(root: URL, lang: Language, description: string, body?: Body) {
  const url = escapeHTML(new URL(body ? sharePath(body.id, lang) : '', root).href)
  const preview = previewImage(lang, body)
  const image = escapeHTML(new URL(preview.path, root).href)
  const alt = escapeHTML(preview.alt)
  const title = escapeHTML(pageTitle(lang, body))
  const summary = escapeHTML(description)
  return `<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="BEYOND°">
<meta property="og:locale" content="${lang ? 'ru_RU' : 'en_US'}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${summary}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${summary}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${alt}">`
}

export function hostedIndex(html: string, root: URL) {
  const description = html.match(/<meta\s+name="description"\s+content="([^"]+)"/)?.[1]
  if (!description || !html.includes('</head>') || html.includes('property="og:url"'))
    throw Error('Expected a fresh Vite index with a description')
  return html.replace('</head>', () => socialTags(root, 0, description) + '\n</head>')
}

function describe(body: Body, lang: Language) {
  const name = body.names[lang]
  const kind = (body.morph ? morphologies[body.morph] : types[body.type])[lang]
  if (body.low && body.high) {
    const format = new Intl.NumberFormat(lang ? 'ru' : 'en')
    const range = format.format(body.low) + (body.high === body.low ? '' : '–' + format.format(body.high))
    return lang
      ? `${name} · ${kind}. Расстояние от Земли — около ${range} св. лет.`
      : `${name} · ${kind}. Approximately ${range} light-years from Earth.`
  }
  const note = description(body, lang)
  return note.length > 175 ? note.slice(0, 174).replace(/\s+\S*$/, '') + '…' : note
}

export function sharePage(root: URL, body: Body, lang: Language) {
  const description = describe(body, lang)
  const target = '../../#' + body.id
  return `<!doctype html>
<html lang="${lang ? 'ru' : 'en'}"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>${escapeHTML(pageTitle(lang, body))}</title>
<meta name="description" content="${escapeHTML(description)}">
${socialTags(root, lang, description, body)}
</head><body>
<a href="${target}">${lang ? 'Открыть в BEYOND°' : 'Open in BEYOND°'} · ${escapeHTML(body.names[lang])}</a>
<script>location.replace("${target}")</script>
</body></html>\n`
}
