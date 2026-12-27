import type { Body, Language } from './types.js'

export function sharePath(id: string, lang: Language) {
  if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid destination id')
  return 'share/' + (lang ? 'ru' : 'en') + '/' + id + '.html'
}

export function destinationLink(href: string, id: string, lang: Language, hosted: boolean) {
  const url = new URL(href)
  if (hosted && /^https?:$/.test(url.protocol) && id !== 'about' && !id.startsWith('hip-')) {
    // Resolve against the actual mount point, including when previewing a build locally.
    return new URL(sharePath(id, lang), url).href
  }
  url.searchParams.delete('profile')
  url.hash = id
  return url.href
}

export function pageTitle(lang: Language, body?: Body) {
  if (body) return body.names[lang] + ' · BEYOND°'
  return lang ? 'BEYOND° — Интерактивный атлас Вселенной' : 'BEYOND° — Interactive Atlas of the Universe'
}
