# BEYOND° · Beyond Space

A desktop atlas that follows a continuous change of scale from Earth to the cosmic microwave background. English and Russian. Built with native JavaScript modules, WebGL, Canvas and Web Audio. No package installation, API keys or database required.

## Run

Use Node.js 20+ and run `npm run dev`. Open http://127.0.0.1:4173/. Run `npm test` for catalogue, orbital and scale checks. Run `npm run build` for a deployable static directory and a separate portable `dist/Beyond-Space.html`. Exclude the portable file when deploying the modular version. WebP maps are fetched on demand. EHT, NASA and DSS2 sky images require network access.

## Rendering in 0.3

Try `#sun`, `#betelgeuse`, `#sgr`, `#m87star`, `#ton`, `#milky`, `#orion`, `#messier-57` and `#web`. The star and disk shaders animate at up to 30 updates per second. The atlas compiles each effect on first use and caches up to six stills. Larger stars have moving granulation and a corona. Galaxies, nebulae and the cosmic web use procedural illustrations. Browsers without WebGL use simpler Canvas drawings. The reduced-motion preference freezes the shader clock.

The black hole model traces light to two intersections with a thin disk around a nonrotating mass. The EHT images in the drawer show actual radio observations. See [model assumptions](SOURCES.md) before interpreting these views.

## Catalogue in 0.2

The main journey loads 9,481 additional HIP stars as it approaches interstellar space. The extra table is about 407 KiB. At most 1,500 of these stars appear at once. The brightest marker in each occupied screen cell takes priority. Select a star to see up to four nearby stars from the catalogue, ranked by 3D separation. Scroll out from the star to see the surrounding field.

The atlas also adds 99 Messier entries. Open the Virgo Cluster to explore its selected galaxies, or the Milky Way to visit clusters and nebulae. See [SOURCES.md](SOURCES.md) for selection, uncertainties and credits.

## Controls

- Scroll or scrub the timeline to change scale. Space toggles the 105-second journey.
- Click an object or its label to visit. In a close-up, wheel out to reveal moons. The lower left title opens the current information panel. Click the Galilean moons entry on Jupiter to fit the system.
- Backspace or Delete returns one level. Home restores the main journey. Esc dismisses the active overlay. C toggles cinema mode.
- Select the ruler, then two catalogue objects. The measurement uses their 3D positions. The orbit icon toggles the hypothetical Oort Cloud. Sound starts muted.
- Share a destination using the panel link, for example `#jupiter`, `#hip-30438`, `#messier-57`, `#virgo` or `#cmb`. A link identifies a destination, not camera history.

## Limitations

The atlas uses a curated subset of objects and approximate positions. See [sources and modelling limits](SOURCES.md). The background, belt particles and web filaments are illustrations. Search, size comparison, more catalogue coverage and mobile layouts remain future work.
