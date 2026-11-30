# App posters

One portrait poster (1080 × 1350) per MilitärNews web tool, in the site's dark
radar styling. The app artwork and logo are inlined, so every HTML file is
self-contained and portable.

| Poster               | App               | URL        |
| -------------------- | ----------------- | ---------- |
| `newsmix-poster.png` | Newsmix           | `/newsmix` |
| `viz-poster.png`     | viz               | `/viz`     |
| `geo-poster.png`     | Karten / Maps     | `/geo`     |
| `chart-poster.png`   | Diagramme / Chart | `/chart`   |
| `socmed-poster.png`  | SocMed            | `/socmed`  |

## Regenerate

```sh
./render.sh
```

`generate.py` rebuilds the HTML from the app data (name, audience, tagline and
four features) and inlines the SVG/WebP artwork from `frontend/static/img/`.
`render.sh` then renders each HTML file with a headless Chrome at exactly
1080 × 1350. Set `CHROME=/path/to/chrome` if the Playwright browser cache is
not present.

To change copy, edit the `APPS` list in `generate.py` and re-run.
