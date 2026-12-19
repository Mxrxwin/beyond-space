# BEYOND° · Beyond Space

A desktop atlas that follows a continuous change of scale from Earth to the cosmic microwave background. English and Russian. Built with native JavaScript modules, WebGL, Canvas and Web Audio. No package installation, API keys or database required.

## Run

Use Node.js 20+ and run `npm run dev`. Open http://127.0.0.1:4173/. Run `npm test` for catalogue, orbital and scale checks. Run `npm run build` for a deployable static directory and a separate portable `dist/Beyond-Space.html`. Exclude the portable file when deploying the modular version. WebP maps are fetched on demand. NASA thumbnails require network access.

## Controls

- Scroll or scrub the timeline to change scale. Space toggles the 105-second journey.
- Click an object or its label to visit. In a close-up, wheel out to reveal moons. The lower left title opens the current information panel. Click the Galilean moons entry on Jupiter to fit the system.
- Backspace or Delete returns one level. Home restores the main journey. Esc dismisses the active overlay. C toggles cinema mode.
- Select the ruler, then two catalogue objects. The measurement uses their 3D positions. The orbit icon toggles the hypothetical Oort Cloud. Sound starts muted.
- Share a destination using the panel link, for example `#jupiter`, `#alpha`, `#milky` or `#cmb`. A link identifies a destination, not camera history.

## Limitations

This is a first curated release. It is not a navigation ephemeris or an exhaustive survey. See [sources and modelling limits](SOURCES.md). The background, belt particles and web filaments are illustrations. Search, size comparison, a larger streamed catalogue and mobile layouts remain future work.
