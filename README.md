# BEYOND° · Beyond Space

![BEYOND° and the spiral arms of the Milky Way](public/preview/milky.jpg)

Travel from a rotating Earth to the cosmic microwave background in 11 stops. Follow a moon, search for a star by its HIP number or compare a pair of worlds with the 3D ruler. Switch between English and Russian at any time.

**0.19.0 · Release candidate** · [Release notes](CHANGELOG.md) · [Static hosting](DEPLOYMENT.md) · [Data and credits](SOURCES.md)

## Run locally

Use Node.js 22.13 or newer and npm. The automated build uses Node 24.

```sh
npm ci
npm run dev
```

Open [the local atlas](http://127.0.0.1:4173/). Press `/`, search for `M31` or `Стрелец A*`, then press Enter. Try the Earth–Moon preset in the ruler or press Space on the map for a 105-second flight.

## Build and check

| Command                                 | Result                                                       |
| --------------------------------------- | ------------------------------------------------------------ |
| `npm run verify`                        | Lint, formatting check, type checking, tests and both builds |
| `npm run build`                         | Static site and standalone HTML in `dist/`                   |
| `npm run preview`                       | Serve the build at [127.0.0.1:4174](http://127.0.0.1:4174/)  |
| `npm run check` · `npm test`            | Check TypeScript or run the Node test suite                  |
| `npm run lint` · `npm run format:check` | Check ESLint rules or Prettier formatting                    |
| `npm run bench`                         | [Measure local CPU timings](CHANGELOG.md#measuring-a-build)  |

Open `dist/Beyond-Space.html` directly for a portable copy with maps, catalogue and runtime embedded. External EHT, NASA and DSS2 photographs require a network connection. The web build loads maps and the HIP catalogue on demand. It runs on static hosting without a database or API keys.

## Controls

- Scroll or scrub the timeline to change scale. On the map, Space toggles the 105-second journey.
- Click an object or its label to visit. In a close-up, wheel out to reveal moons. The lower left title opens the current information panel. Click the Galilean moons entry on Jupiter to fit the system.
- Open Earth at the start and zoom out to continue on the timeline. Open a card photograph to see it at full size. Click or press Escape to return to the same card. Sky surveys need a connection.
- Compare `#messier-16`, `#messier-20`, `#messier-27` and `#messier-78` for different cloud shapes and palettes. Try `#sgr` for the accretion disk. Reduced motion freezes these effects.
- Backspace or Delete returns one level. Home restores the main journey. Esc dismisses the active overlay. C toggles cinema mode.
- Select the ruler, then two catalogue objects. The measurement uses their 3D positions. The orbit icon toggles the hypothetical Oort Cloud. Sound starts muted.
- On a touch screen, swipe up to zoom out, pinch for fine control and drag the card handle to expand or close it.
- Use **Copy link** in a card to share a destination. The hosted build generates a preview in the selected language. Direct links such as `#jupiter`, `#hip-30438`, `#messier-57`, `#virgo` and `#cmb` also work.

## Project layout

- `src/atlas/` holds catalogue construction, camera motion, navigation and orbital calculations.
- `src/data/` contains the tables and bilingual descriptions. `assets/` contains WebP maps.
- `src/render/` draws the sky and objects with Canvas and WebGL. `src/ui/` contains the React 19 interface.
- `scripts/` builds the portable viewer, static share pages and benchmarks. `public/preview/` holds the social artwork. `tests/` covers the TypeScript modules.

## Limitations

The atlas uses a curated subset of objects and approximate positions. See [sources and modelling limits](SOURCES.md). The background, belt particles and web filaments are illustrations. Wider catalogue coverage and physical-device testing remain future work.

Original code is available under the [MIT licence](LICENSE). External images and adapted datasets retain their own terms in [SOURCES.md](SOURCES.md).
