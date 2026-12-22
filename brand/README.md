# Brand assets

Source files and the generator for MilitärNews branding.

| File                                          | What it is                                                           |
| --------------------------------------------- | -------------------------------------------------------------------- |
| `mn-wide.xcf`                                 | Wide logo artwork (GIMP source).                                     |
| `mn-talk-31-03-2023_font-hp-simplified-4.xcf` | Talk/graphic source from 31 March 2023 using HP Simplified.          |
| `BlackedOut-Regular.otf`                      | BlackedOut regular typeface.                                         |
| `generator/`                                  | Radar-style logo generator (moved here from `militaernews/tools`).   |
| `logos/`                                      | One `brand.json` + icon fragment per logo.                           |
| `build.py`, `render-icons.ts`                 | Build all logos and the PNG app icons.                               |
| `og.py`, `render-og.ts`                       | Build the 1200×600 link preview banners in `frontend/static/img/og`. |

## Link previews

`bun run og` draws social banners for the pages that have no tool logo (`brand/og.py`, one entry
per page in the `PAGES` table) and renders them to `frontend/static/img/og/<name>.png` at
1200×600 (`brand/render-og.ts`). `frontend/src/lib/SeoHead.svelte` picks a banner by the first
path segment, so a new page only needs its name in `BANNERS` and an entry here.

## Logos

`bun run logos` rebuilds every SVG from `brand/logos/<name>/brand.json` with `generator/brand.py`
and copies them to `frontend/static/img/<name>.svg`. The main logo is also written to `frontend/static/icon.svg`, and
`render-icons.ts` makes `frontend/static/icon.png`, `frontend/static/favicon.png` and `frontend/static/img/mn-social.png`, plus a 2000×2000 transparent PNG master for every logo (`logos/<name>/<name>-2000.png`).

A `brand.json` can set `name`, `icon`, `tagline`, `tags`, `wordmark` (lines drawn over the radar),
`center_wordmark`, `square` and `out`. Logos are a round radar disc with transparent corners;
`square: true` puts the radar on a dark square instead (the main logo, which is also the app icon). Icons are either built into `generator/brand/icons/` or a path to an
SVG fragment in 512×512 coordinates. The wordmark uses the geometric stroke letters of the real
MilitärNews logo; `MILITÄR NEWS` is generated with `wordmark: ["MILITÄR", "NEWS"]` and
`center_wordmark: true`.

The generator's own tests: `cd brand/generator/brand && pytest`.

These are masters. Web assets live in `frontend/static/`; do not ship XCF/OTF sources to the browser.
