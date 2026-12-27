# Contributing to BEYOND°

Issues and pull requests are welcome in English or Russian. Можно писать по-русски.

## Report a problem

Choose a bug report, catalogue correction or feature request when [opening an issue](https://github.com/Mxrxwin/beyond-space/issues/new/choose). A precise starting point such as `#sgr` or `#messier-16` makes a report easier to reproduce.

For a jump during zoom, include the direction, screen size and input device. A pair of frames on either side of the jump is especially helpful. For a data correction, include the current value, proposed value, units and a reference when available.

## Run the project

Use Node.js 24, the version in [`.nvmrc`](.nvmrc) and the [build workflow](.github/workflows/ci.yml). In a checkout, run `npm ci` and `npm run dev`. Open [the local atlas](http://127.0.0.1:4173/).

| Task                                                             | Command                                   |
| ---------------------------------------------------------------- | ----------------------------------------- |
| Check TypeScript across source, scripts and tests                | `npm run check`                           |
| Run the test suite                                               | `npm test`                                |
| Check lint rules and formatting                                  | `npm run lint` and `npm run format:check` |
| Apply formatting                                                 | `npm run format`                          |
| Build the site and the standalone viewer                         | `npm run build`                           |
| Serve the built site at [127.0.0.1:4174](http://127.0.0.1:4174/) | `npm run preview`                         |
| Run the local checks used by CI                                  | `npm run verify`                          |

## Find the relevant code

| Area                                         | Where to start                                                                                            |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Camera scale, flights and navigation history | [camera.ts](src/atlas/camera.ts) and [journey.ts](src/atlas/journey.ts)                                   |
| Objects, search and HIP stars                | [catalog.ts](src/atlas/catalog.ts), [search.ts](src/atlas/search.ts) and [survey.ts](src/atlas/survey.ts) |
| Measurements, descriptions and object tables | [src/data](src/data) and [SOURCES.md](SOURCES.md)                                                         |
| Canvas drawing, WebGL effects and picking    | [src/render](src/render)                                                                                  |
| Cards, gestures, clock and ruler             | [src/ui](src/ui) and [style.css](src/style.css)                                                           |
| WebP maps and social cards                   | [assets](assets) and [public/preview](public/preview)                                                     |
| Builds, link previews and benchmarks         | [scripts](scripts)                                                                                        |
| Tests and catalogue checks                   | [tests](tests)                                                                                            |

## Check a change

- For a bug fix, add a small regression test where possible. Run `npm run verify` and mention the checks you ran in the pull request.
- For interface work, try English and Russian, a narrow viewport, keyboard navigation and reduced motion. Open an object, follow a child, go back and return to the timeline.
- For rendering work, try the changed scene in both the web build and `dist/Beyond-Space.html`. Check the visible marker and its click target together. For timing comparisons use `npm run bench` and the [browser profiling guide](CHANGELOG.md#measuring-a-build).
- For catalogue changes, record the source, units and assumptions in [SOURCES.md](SOURCES.md). Keep both languages in sync. Verify attribution and redistribution terms before adding an asset.

The [hosting guide](DEPLOYMENT.md) explains the two build outputs and the checks for a release candidate.
