[![BEYOND° · Interactive atlas of the universe](docs/media/cover.jpg)](https://beyond-space-mxrxwin.vercel.app/)

## [▶ Explore BEYOND° live ↗](https://beyond-space-mxrxwin.vercel.app/)

[Русский](README.ru.md) · [Get started](#get-started) · [Data & credits](SOURCES.md) · [Release 1.0.0](https://github.com/Mxrxwin/beyond-space/releases/tag/v1.0.0) · [Contribute](CONTRIBUTING.md)

**BEYOND°** is a browser atlas that takes you from Earth to the cosmic microwave background in 11 stops. Zoom out at your own pace or press **Space** for the 105-second journey. Switch between English and Russian at any time.

![Three atlas renders, from left to right — Eagle Nebula, Sagittarius A* and Ring Nebula](docs/media/objects.jpg)

Press **/** and search for `M16`, `Sgr A*` or `M57` to visit the objects above. Open the photo in a card to compare the illustration with an observation.

## Get started

**[Download the offline atlas](https://github.com/Mxrxwin/beyond-space/releases/download/v1.0.0/Beyond-Space.html)** · Open `Beyond-Space.html` in your browser. The maps and catalogue work offline. External photographs need a connection.

**Run from source** with Node.js 24 and npm. From an existing checkout, start at `npm ci`.

```sh
git clone https://github.com/Mxrxwin/beyond-space.git
cd beyond-space
npm ci
npm run dev
```

Open [127.0.0.1:4173](http://127.0.0.1:4173/). No API keys or database are needed. Run `npm run build` to create the portable file at `dist/Beyond-Space.html` and the [static site](DEPLOYMENT.md).

## Three things to try

| Destination    | Try this                                                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Jupiter        | Open **Galilean moons**, follow Europa and pause the orbital clock. The clock and the journey run independently.                    |
| Earth and Mars | Select both planets with the ruler. Compare the distance in space with the shorter distance you may see on the flat map.            |
| Canopus        | Search for `HIP 30438`, then visit a neighbour. Search covers 252 primary destinations and a separate catalogue of 9,481 HIP stars. |

## Controls

| Action                    | Input                                                                         |
| ------------------------- | ----------------------------------------------------------------------------- |
| Change scale              | Scroll, drag the timeline, swipe vertically or pinch                          |
| Visit an object           | Select its marker or label, or press `/` and search in either language        |
| Read and share            | Open the lower-left title and choose **Copy link** in the card                |
| Control orbits            | Click the clock to pause or resume. Use the chevron or a long press for speed |
| Play or pause the journey | `Space` on the map                                                            |
| Go back one level         | `Backspace` or `Delete`                                                       |
| Return to the journey     | `Home`                                                                        |
| Toggle cinema mode        | `C`                                                                           |
| Close a photo or panel    | `Esc`                                                                         |

Jump straight to [Jupiter](https://beyond-space-mxrxwin.vercel.app/share/en/jupiter.html), the [Eagle Nebula](https://beyond-space-mxrxwin.vercel.app/share/en/messier-16.html) or the [cosmic microwave background](https://beyond-space-mxrxwin.vercel.app/share/en/cmb.html).

## Development

React 19 and TypeScript power the interface. Canvas and WebGL draw the atlas. Run `npm run verify` for lint, formatting, types, tests and both builds. The [contributor guide](CONTRIBUTING.md) covers project layout, benchmarks and how to report an issue.

## Data and licence

The atlas uses a curated catalogue and approximate positions. Nebula colours, accretion disks and the cosmic web are illustrations. See [sources and modelling limits](SOURCES.md) for uncertainties and image credits.

Original code is available under the [MIT licence](LICENSE). Third-party images and datasets retain their own terms.
