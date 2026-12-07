# MilitärNews

The MilitärNews website: news aggregation and OSINT tools for Telegram channels, together with
the Telegram bots, the bilingual documentation and the Rust backend that serves them. Every page
exists in German and English, and the site also runs as an installable PWA and inside Telegram.

Built with SvelteKit 3 (Svelte 5) and TypeScript, styled with Tailwind CSS 4 and daisyUI. The
backend is a Rust workspace (data API, MCP server, login bot, viz services) deployed next to
Postgres.

## Repository layout

| Folder      | What lives here                                                                 |
| ----------- | ------------------------------------------------------------------------------- |
| `frontend/` | The SvelteKit site: routes, `$lib`, hooks, `static/` assets and app CSS.        |
| `backend/`  | Rust backend workspace: services, gateway and all SQL schemas under `rust/`.    |
| `bot/`      | Telegram auth bot and its container unit.                                       |
| `brand/`    | Logos, masters, fonts and the brand generator.                                  |
| `docs/`     | Repository map, agent notes and the bilingual site docs (`site/de`, `site/en`). |
| `tests/`    | Unit and end-to-end tests for the SvelteKit app.                                |
| `tg-nn/`    | The collector/news monorepo imported with its history.                          |
| `litfass/`  | Advert packages, bot and feed server.                                           |

`docs/README.md` has the full map and explains why the repo is shaped this way.

## Getting started

```sh
bun install
bun --smol run dev      # http://localhost:5188
bun --smol run build    # production build
```

`bun --smol` keeps memory use down; the dev port is fixed in `vite.config.ts`.

## Tests and checks

Unit, e2e and MCP tests run with no secrets and no external services.

```sh
bun --smol run ci       # exactly what CI does: check, format, lint, tests, build
bun --smol run check    # svelte-check + translation compilation
bun --smol run test     # unit and e2e tests
```

[TESTING.md](TESTING.md) covers the layers, conventions and what is intentionally verified outside
CI. GitHub Actions runs one job per layer (`.github/workflows/ci.yml`).

## Documentation

- [AGENTS.md](AGENTS.md) – rules for AI agents: commit format, formatting, changelog, pushing.
- [docs/agents/](docs/agents/README.md) – orientation and workflow notes for AI agents.
- [docs/site/](docs/site/README.md) – the pages served at `/docs` (one markdown file per language).
- [STYLEGUIDE.md](STYLEGUIDE.md) – brand, tone and design rules for every app and bot.
- [HISTORY.md](HISTORY.md) – where the merged repositories and their histories came from.

## Deployment

Deployed on Vercel from `main` at https://militaernews.vercel.app.

All environment variables for the monorepo are listed in [`.env.example`](.env.example) – copy it
locally, paste the values into the Vercel project, and never commit real secrets.

The access levels are ordered **admin → editor → max → pro → unauthorized**, with
`frontend/src/lib/server/roles.ts` as the single source of truth. `/geo`, `/viz`, `/chart` and the
Newsmix web app require a login; editors and admins are managed on `/admin`. Sessions are signed
cookies (`mn-session`, 30 days) and need no database.

## Brand editor

`/brand` previews every logo, wordmark and poster on light, dark and transparent backgrounds,
exports SVG or PNG at any size, and sets the watermark that Chart and Geo draw. Map and data
attributions are listed at `/about/licenses` from `frontend/src/lib/attributions.ts`.
