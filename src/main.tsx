import { createRoot } from 'react-dom/client'
import { catalog } from './atlas/catalog.js'
import { createJourney } from './atlas/journey.js'
import { renderer } from './render/render.js'
import { loadImage } from './render/sphere.js'
import { App } from './ui/App.js'

// Start the three initial maps before catalogue setup and the first animation frame.
if (!location.hash || location.hash === '#earth') {
  for (const id of ['earth', 'night', 'clouds']) loadImage(id)
}
const db = catalog()
const journey = createJourney(db, renderer(db))
const root = createRoot(document.getElementById('root')!)
root.render(<App journey={journey} />)
if (import.meta.hot) import.meta.hot.dispose(() => root.unmount())
