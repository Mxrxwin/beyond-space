import { createRoot } from 'react-dom/client'
import { catalog } from './atlas/catalog.js'
import { createJourney } from './atlas/journey.js'
import { renderer } from './render/render.js'
import { App } from './ui/App.js'

const db = catalog()
const journey = createJourney(db, renderer(db))
const root = createRoot(document.getElementById('root')!)
root.render(<App journey={journey} />)
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount())
