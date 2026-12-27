# Static hosting

The [live atlas](https://beyond-space-mxrxwin.vercel.app/) runs on Vercel. Version 1.0.0 uses a direct upload of the built site. Pushing to GitHub alone does not update production. The workflow has read access to the repository and uploads two build artifacts.

## Repository presentation

The [English](README.md) and [Russian](README.ru.md) project pages use the banner and object renders in [docs/media](docs/media). The repository artwork stays out of the application build.

- **About** — use the description and topic keywords from [package.json](package.json). Keep the website field and both README links in sync with the production domain.
- **Social preview** — [social-preview.jpg](docs/media/social-preview.jpg) is a 1280 × 640 cover for GitHub repository settings. The web atlas uses separate [object cards](public/preview).
- **Downloads** — attach `Beyond-Space.html` and a ZIP of the contents of `dist/` to the matching release.

## Build for a site address

Set `SITE_URL` to the final public HTTPS directory, including any path prefix. The default is `https://beyond-space-mxrxwin.vercel.app/`. The build uses it for canonical URLs and social images. Building does not reserve or publish that address.

```sh
npm ci
SITE_URL=https://example.org/atlas/ npm run verify
npm run preview
```

For the automated build, set the repository variable `SITE_URL` to override the same default. Pull requests, pushes to `main` and manual runs produce `Beyond-Space.html` for direct download and `beyond-space-static` for hosting. Rebuild if the public address changes.

## Files to serve

Use the contents of `dist/` as a unit. Serve `index.html` as the directory index, preserving relative paths, MIME types and UTF-8. Requests for individual HTML files must reach those files. A catch-all rewrite to the homepage would hide object previews.

| Path                           | Purpose                                                     |
| ------------------------------ | ----------------------------------------------------------- |
| `index.html` and `assets/`     | Atlas, styles, JavaScript modules, HIP catalogue and maps   |
| `share/en/` and `share/ru/`    | Localized HTML pages for primary objects                    |
| `preview/`                     | Eight 1200 × 630 JPEGs for social cards                     |
| `Beyond-Space.html`            | Self-contained viewer                                       |
| `LICENSE.txt` and `SOURCES.md` | Code licence, credits and scientific limitations            |
| `.nojekyll`                    | Keeps the static output intact on a branch-based Pages host |

For Vercel, publish the contents of `dist/` to the existing project. For a source build use the Vite preset, `npm run build` and output directory `dist`. Keep the build workflow read-only. For caching, allow long lifetimes for hashed JS and CSS and revalidate HTML, covers and maps when they change.

## Check a release

1. Open [the preview](http://127.0.0.1:4174/) after building. Select Sagittarius A*, switch to Russian and copy the card link. It should end in `share/ru/sgr.html`. Open it in another tab. It should load `#sgr` under the same site directory without adding a redirect to browser history.
2. Inspect the HTML source of the share page. Its title, description and cover follow the sender's language. The viewer keeps the recipient's saved language. The page provides a normal link when JavaScript redirection is unavailable. The interactive viewer requires JavaScript.
3. Check `#hip-30438`, `#about` and older hash links. These use the homepage preview. Local development and the portable viewer also retain hash navigation. A local file URL only works where that file exists.
4. Open `Beyond-Space.html` directly and repeat navigation with the network disabled. Try a planet, the HIP search and the ruler. Compare the hosted and portable builds in Safari, Chrome and Firefox and on a physical phone using the [device checklist](CHANGELOG.md#measuring-a-build).
5. After an approved deployment, check the public homepage, the English and Russian share URLs and their absolute image URLs. Confirm public access and inspect actual link cards in a messaging client. Local preview cannot verify remote crawlers or their caches.
