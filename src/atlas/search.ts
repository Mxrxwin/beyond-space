import { types } from './catalog.js'
import type { Body, Catalog } from './types.js'
import type { Survey } from './survey.js'

const aliases: Record<string, string[]> = {
  andromeda: ['Андромеда', 'Туманность Андромеды'],
  orion: ['Орион'],
  sgr: ['Sgr A*', 'Стрелец А*'],
  cmb: ['Cosmic microwave background', 'Реликтовое излучение'],
  near: ['Stellar neighborhood'],
  'proxima-b': ['Проксима b', 'Проксима б', 'Проксима Центавра б'],
  'proxima-d': ['Проксима d', 'Проксима д'],
  'alpha-centauri-a': ['Альфа Центавра А'],
  'alpha-centauri-b': ['Альфа Центавра Б', 'Альфа Центавра В'],
}

// Fold punctuation, but retain the asterisk that distinguishes M87* from M87.
function fold(text: string) {
  return text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}*]/gu, '')
    .replace(/^(?:мессье|messier|м)(?=\d)/, 'm')
}

const suggestions = ['moon', 'saturn', 'trappist-1-e', 'sirius', 'sgr', 'andromeda']
const limit = 10

export function designation(o: Body) {
  if (o.hip) return 'HIP ' + o.hip
  if (o.number) return 'M' + o.number
  if (o.extra && /^(M\d+|LMC|SMC|Abell \d+)$/.test(o.extra)) return o.extra
  return ''
}

export function createSearch(db: Catalog, survey?: Survey | null) {
  const index = [...Object.values(db).filter((o) => !o.hip), ...(survey?.namedStars ?? [])].map(
    (body) => {
      const keys = [body.id, ...body.names, designation(body), ...(aliases[body.id] ?? [])]
      return {
        body,
        kinds: types[body.type].map(fold),
        keys: [...new Set(keys.map(fold).filter(Boolean))],
      }
    },
  )
  return (input: string, hypotheses = true, exclude?: string): Body[] => {
    const query = fold(input)
    const visible = (o: Body) => o.id !== exclude && (hypotheses || o.id !== 'oort')
    if (!query) return input.trim() ? [] : suggestions.map((id) => db[id]).filter((o) => o && visible(o))
    const hip = /^(?:hip(\d*)|(\d+))$/.exec(query)
    if (hip) return survey?.findHip(hip[1] ?? hip[2], limit, exclude) ?? []
    const matches: { body: Body; rank: number }[] = []
    for (const { body, keys, kinds } of index) {
      if (!visible(body)) continue
      let rank = kinds.includes(query) ? 3 : Infinity
      for (const key of keys) {
        if (key === query) {
          rank = 0
          break
        }
        if (key.startsWith(query)) rank = Math.min(rank, 1)
        else if (key.includes(query)) rank = Math.min(rank, 2)
      }
      if (Number.isFinite(rank)) matches.push({ body, rank })
    }
    return matches
      .sort((a, b) => a.rank - b.rank)
      .slice(0, limit)
      .map((m) => m.body)
  }
}
