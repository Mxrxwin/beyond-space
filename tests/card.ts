import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Details } from '../src/ui/Details.js'
import type { Body, Catalog, Language } from '../src/atlas/types.js'
export function details(o: Body, db: Catalog, l: Language, hyp = true) {
  return renderToStaticMarkup(createElement(Details, { o, db, l, hyp, visit: () => {} }))
}
