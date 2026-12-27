# BEYOND° release notes

## 1.0.0 · First stable release

- Travel from Earth to the cosmic microwave background in 11 stops. Follow the 105-second guided journey or use the scale to explore at your own pace.
- Search 252 destinations and the Hipparcos star catalogue. Compare distances with the ruler, open an observation full screen or switch between English and Russian.
- Share any primary destination with a localized preview. Download `Beyond-Space.html` to explore offline with all 13 maps embedded. External photographs still need an internet connection.

## 0.19.0 · Map transitions and object views

- Inner and outer planets blend into their system markers according to projected orbit size. The Milky Way and Andromeda remain separate until their centres are less than 86 CSS pixels apart. The Local Group takes over gradually down to 26 pixels.
- Labels retain a valid side of the marker through small zoom changes. A necessary switch fades through zero opacity. The marker centre remains selectable when a neighbouring label gets close.
- The opening Earth card stays on the main journey. Zooming out continues past the Moon. Opening Earth from another object keeps Back available until zooming out of the Earth–Moon view.
- Object cards keep distance. The ruler still shows one-way light time. Photos open in an animated full-window viewer with attribution, keyboard dismissal and reduced-motion support.
- Twelve nebulae have individual palettes. Close views show local changes in brightness and more structure in the accretion disk. A few decorative stars vary in intensity within star clusters. Catalogue positions remain fixed relative to the cluster.

## 0.18.0 · Release candidate

- Copy link in the hosted atlas now creates a static preview for each of 252 primary destinations in English and Russian. Existing hash links still work. The tab title follows the selected object and language.
- The homepage and 504 share pages carry Open Graph and large-image card metadata. The covers use four illustrations from the atlas, each in two languages.
- A read-only GitHub Actions workflow checks the project and packages the site and portable viewer. See [Static hosting](DEPLOYMENT.md) for URL configuration and release checks.

## Performance and recovery in 0.17

The default view starts requesting Earth's day, night and cloud maps before the catalogue is built. Direct links to other destinations skip that preload. WebGL globe setup waits until a textured body is needed. If the context is lost, globe drawing switches to software and rebuilds its GPU resources on the next draw after restoration.

Resize events are combined before painting. The map, sky and foreground canvases have separate limits of 9, 6 and 2 million pixels respectively, with an 8,192 pixel limit per side. Large high-density screens can render below native resolution. Projection, labels, pointer input and the ruler use CSS coordinates.

### Measuring a build

Run `npm run bench` for local CPU timings. The command warms each operation four times and prints median and p95 milliseconds for catalogue construction, HIP indexing, orbital updates, the lens table and five procedural maps. Compare runs with the same Node version on the same machine. Timings vary with load.

For browser measurements append `?profile=1` before the object hash, for example `Beyond-Space.html?profile=1#milky`. The local overlay updates once per second, discards partial windows when visibility changes and sends no measurements anywhere. Remove the query and reload to hide it.

| Reading | Meaning                                                                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| rAF p95 | 95th percentile of intervals between animation callbacks in the foreground                                                                   |
| JS p95  | 95th percentile of elapsed time inside the atlas update and drawing code on processed steps, excluding later React work and GPU presentation |
| Steps/s | Atlas updates per second. The loop skips callbacks at rest and can reuse the previous map                                                    |
| Canvas  | Estimated RGBA storage for the three viewport canvases in MiB. Excludes textures, offscreen buffers, the JS heap and compositor copies       |
| Start   | Elapsed time since navigation began at the end of the first atlas step. Image decoding may still be in progress                              |

For device checks, compare the portable and hosted builds with the same viewport. Record browser, device, viewport and pixel ratio. Try a cold start, continuous zoom through the Oort Cloud and Milky Way, a return from the CMB, an Earth–Moon measurement, HIP search, rotation and a background/resume cycle. Check that the map stays clickable after resizing. Repeat with reduced motion. CPU timings and simulated canvas tests cannot establish browser frame rates.

## Scientific data in 0.16

Use the ruler to compare Earth and Mars. It shows both mean surface temperatures and their difference. Compare Earth with Jupiter to see the atmospheric pressure used for giant planets. Temperature comparisons appear only when the catalogue has a value for each world.

Open the Oort Cloud card to compare the possible boundaries with the radii used to draw the cloud. At the last stop, the observable universe card separates the age at last scattering from the age today. The cosmic web and the observable universe remain searchable outside the ruler.

[Data and credits](SOURCES.md) lists the source tables and model assumptions. Tests check the local catalogue, units, orbital geometry and both translations offline. They do not fetch live catalogues or verify the availability of external images.

## Direct zoom and sky transitions in 0.15.1

Select a visible object such as Sirius from the stellar neighbourhood. Its projected position moves straight into the available view as the camera zooms. The field of view stays between the two endpoint scales. For widely separated close-ups, the old view fades into the star field and the destination fades in over a total of 0.74 seconds.

The Kuiper Belt and Oort Cloud use seeded particles with screen-space radii below one CSS pixel. Zoom through the Oort Cloud around the 2,000 AU scale bar to see the finer points. Farther out, the Milky Way gradually emerges as the vertical span grows from 20,000 to 120,000 light years. Reversing the zoom follows the same brightness curve.

## Interface in 0.15

The first view fades in without blocking input. Scroll down or swipe up to zoom out. The hint follows the input device and disappears when you leave Earth or open a panel. Reduced motion disables the entrance and panel animations.

Open the ruler and choose **Find first object**, then **Find second object**. Try Earth and Sirius. You can also use the map, the toolbar search or the two presets. The desktop ruler stays between the toolbar and playback controls when dragged. On short screens its heading remains accessible while the readings scroll.

Use Tab to reach controls and Space to activate a focused button. Arrow keys scroll the focused details panel without changing the map. Escape closes the current layer and returns focus to its opener. About lists the shortcuts and explains the model in both languages.

## Flight and depth in 0.14

The camera passes through the same eleven scale stops with continuous zoom speed. Pinch zoom uses the inverse of that curve. A new selection starts from the displayed scene, including when you interrupt a flight.

Two decorative star layers move independently behind the catalogue. They have no hit targets and do not affect distances, orbits or ruler endpoints. Point markers blend into detailed surfaces between 10 and 16 screen pixels. Reduced motion keeps the background fixed and skips flights.

To see the changes, search for Sagittarius A* from Earth, then select Back. Search for CMB to see the transition from the cosmic web into the microwave background.

## Rendering in 0.13

The atlas retains the canvas and its click targets together for still maps at spans of seven light years or more. The orbital clock keeps running. A change in zoom, language, hover, ruler, loaded catalogue, viewport or camera position triggers a redraw. Camera drift is measured from the last painted centre with a tolerance of 1/32 of a physical pixel. Animated close-ups and live measurements keep rendering.

The renderer reuses HIP screen cells and marker storage and caches the widths of up to 512 labels. The software globe interpolates the diffuse lighting curve from a lookup table and evaluates it directly near the terminator. Hidden tabs suspend the frame loop, including autoplay and flights, until they are visible again.

## Touch navigation in 0.12

Swipe up on the map to zoom out and down to zoom in. Spread two fingers to zoom in or pinch to zoom out. The same gestures work within a focused object. Use Back or Main journey to leave the close-up. A tap still opens an object or selects a ruler endpoint.

At widths up to 680 CSS pixels, details open in a bottom sheet. Tap the handle or drag it up to expand, swipe it down to collapse, then down again to dismiss. Scroll inside the sheet to read the full card. The camera keeps the object above the resting sheet and the scale bar uses the same zoom as the map.

## Object search in 0.11

Click the magnifying glass between the clock and ruler or press `/`. Type a name in English or Russian, regardless of interface language. Search accepts stable object IDs, Messier numbers and HIP numbers. Try `Андромеда`, `M31`, `trappist-1-e` or `HIP 30438`. The asterisk distinguishes the black hole `M87*` from the galaxy `M87`.

Up to ten matches appear, with exact names and IDs first. Click a result or use ↑ and ↓ followed by Enter to fly to the object and open its card. Back returns to the previous view. Escape closes search without changing the selection.

With the ruler active, search selects an endpoint. Open search again to pick the second object, or select it on the map. The camera automatically fits both objects when their centers differ.

## Ruler and title transitions in 0.10

Select the ruler in the top toolbar. Choose two objects on the map, or start with Earth–Moon or Earth–Sun. Drag the heading to move the panel on desktop. On a phone, swipe down on the grip to fold the bottom sheet and up to expand it. Clicking the heading also toggles the panel.

- **3D distance** measures the separation of the centers in space. **On map · 2D** uses the same orthographic projection as the map. Depth can make a distant star look closer on the screen. For example, Sirius projects to about 3.54 light years from the Sun while its 3D distance is about 8.6 light years.
- **Light time** uses the spatial separation at the current instant, treating both endpoints as fixed. The estimate is omitted on cosmological scales.
- **Diameters** compares stars, planets, dwarf planets and moons with known sizes. The larger diameter is divided by the smaller one. System markers and schematic close-ups do not provide physical diameters. Selected stars also show age estimates.
- **Fit both** turns on automatically when you select a second object or use a preset. The camera tracks the midpoint unless both centers coincide. **Return** restores the prior view and keeps the measurement. Select **Fit both** to resume tracking. **New pair** clears the selection. Escape closes the ruler.

The lower-left title slides into view as you cross scales. Scrolling back reverses the animation. The reduced-motion preference disables these transitions.

## Global orbital clock in 0.8.2

The clock beside the ruler starts at **6h/s**. All 48 orbiting bodies share one clock. Opening a card, changing destinations or using the ruler preserves both speed and playback state. The journey timeline has a separate play button.

- Click or tap the clock to pause orbital motion and hide trails. Tap again to resume.
- Open the speed wheel with the chevron, a right-click or a long press on the clock. Drag, scroll or tap to select **3 hours, 6 hours, 1 day, 7 days or 30 days** per second. The wheel snaps to the closest value. Touch gestures give brief vibration feedback where supported.
- From the keyboard, press ↓ on the clock, use the arrow keys, Home or End to select a speed and Enter or Escape to close. Changes apply immediately and preserve pause.
- The clock suspends while the tab is hidden. The brand button resets both the journey and model time. Links identify destinations and do not include model time.

The clock illustrates motion along fixed orbits. Zero corresponds to the initial atlas positions, with illustrative phases for some bodies. The clock does not predict transit or eclipse dates. See [SOURCES.md](SOURCES.md) for the model assumptions.

## Exoplanets in 0.7

Open **Stellar neighbourhood → Nearby exoplanets** or follow `#exoplanets`. Choose `#proxima-system`, `#barnard-system` or `#trappist-1-system` to see the orbits of 13 confirmed planets across three red dwarfs. On the map, click a star’s name to see its card or the blue count to open its system. Hover over a planet to highlight its orbit. Use Backspace to retrace the flight.

Try `#trappist-1-e` for a transit radius and `#proxima-b` for a radial velocity minimum mass. The six planets without a measured radius have an illustrative close-up with no scale bar. Their catalogue diameters remain unset. A ruler measurement involving an exoplanet is marked as a model result because orbital phases and orientations are illustrative. The catalogue and surface generator work offline.

## Solar System in 0.6

The catalogue includes 22 moons and five dwarf planets. A blue count beside a planet shows how many satellite markers are hidden at the current scale. Click the number to frame the system, or the name to visit the planet. Use the card to select an individual moon even when its marker overlaps another. Try `#saturn-moons`, `#triton`, `#dwarfs`, `#pluto` and `#charon`.

The WebGL globe uses the Sun’s projected direction, a fixed viewing component, atmospheric limb colours and an Earth night map. Saturn and its rings cast shadows on each other. The Canvas fallback uses two cached ring layers and simpler shading. Lighting, rotation rates and procedurally generated surfaces are illustrative. The orbit model is for scale comparisons. See [SOURCES.md](SOURCES.md) for assumptions.

The renderer builds procedural maps on demand and retains four in its map cache. The globe uses at most six cached GPU surface textures and a separate radial ring profile. Eviction releases the old WebGL texture. The software renderer reuses up to three frame buffers.

## Architecture in 0.5

- `src/atlas/` owns the camera, catalogue, orbital calculations and navigation. The journey controller keeps frame updates outside React and emits interface snapshots on state changes.
- `src/render/` draws the map, resolves pointer hits and handles WebGL effects and Canvas fallbacks.
- `src/data/` contains the numerical catalogues. Keep the compact HIP table out of automatic formatting.
- `src/ui/` contains React controls, the timeline, ruler, cards and credits. The scale and slider use the animation clock.
- `scripts/portable.ts` uses Vite to bundle a single offline script and embed its resources.

## Camera and rendering in 0.4

Open `#milky` and click the marker at the centre to visit Sagittarius A*. The renderer skips orbits whose projected bounds fall outside the viewport. Without WebGL, black holes and quasars reuse two disk textures while a moving highlight follows the flow.

Direct flights vary from 0.46 to 2.2 seconds with distance and scale. Selecting another destination mid-flight starts from the current view. The decorative sky shifts slightly behind the catalogue. Reduced motion disables flights and background movement.

To check a build in a browser, try both the local server and the standalone HTML. Visit `#sgr` directly and from the Milky Way, zoom, close the drawer and return with Backspace or Delete. Repeat the visit and press Home during the flight. Check `#m87star`, `#ton` and the Galilean moons as well. Node tests simulate canvas and WebGL calls and cannot measure browser frame times.

## Rendering in 0.3

Try `#sun`, `#betelgeuse`, `#sgr`, `#m87star`, `#ton`, `#milky`, `#orion`, `#messier-57` and `#web`. The star and disk shaders animate at up to 30 updates per second. The atlas compiles each effect on first use and caches up to six stills. Larger stars have moving granulation and a corona. Galaxies, nebulae and the cosmic web use procedural illustrations. Browsers without WebGL use simpler Canvas drawings. The reduced-motion preference freezes the shader clock.

The black hole model traces light to two intersections with a thin disk around a nonrotating mass. The EHT images in the drawer show actual radio observations. See [model assumptions](SOURCES.md) before interpreting these views.

## Catalogue in 0.2

The atlas loads 9,481 additional HIP stars on first search, when opening a star card or as the main journey approaches interstellar space. The main catalogue remains searchable if the HIP data fails to load. The extra table is about 407 KiB. At most 1,500 of these stars appear at once. The brightest marker in each occupied screen cell takes priority. Select a star to see up to four nearby stars from the catalogue, ranked by 3D separation. Scroll out from the star to see the surrounding field.

The atlas also adds 99 Messier entries. Open the Virgo Cluster to explore its selected galaxies, or the Milky Way to visit clusters and nebulae. See [SOURCES.md](SOURCES.md) for selection, uncertainties and credits.
