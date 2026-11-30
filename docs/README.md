# Repository map

The repo is organised by runtime role. Build configuration stays at the root so Vercel, Bun and
SvelteKit keep working without changing the deployment target.

| Folder      | What lives here                                                                             |
| ----------- | ------------------------------------------------------------------------------------------- |
| `frontend/` | The SvelteKit site: routes, `$lib`, hooks, `static/` assets and app CSS.                    |
| `backend/`  | Rust backend workspace (`rust/`) plus SQL schema/migrations and the Newsmix Drizzle schema. |
| `bot/`      | Telegram auth bot and its container unit.                                                   |
| `brand/`    | Logos, masters, fonts and the brand generator.                                              |
| `docs/`     | This map plus the bilingual handbook (`handbook/`).                                         |
| `tests/`    | Unit and end-to-end tests for the SvelteKit app.                                            |
| `apps/`     | Standalone variants of viz, geo and chart, still deployed as separate apps.                 |
| `tg-nn/`    | The collector/news monorepo imported with its history.                                      |
| `todo/`     | Research captures (for example the TGStat pages).                                           |

## Why this shape

- One build entry point: `package.json`, `vite.config.ts`, `vercel.json` and `tsconfig.json` stay at
  the root. `kit.files.src` points SvelteKit at `frontend/src`, and `frontend/static` supplies assets.
- Server-only code never ships to the browser: the data API and MCP server sit under `backend/`, and
  only the small typed clients in `frontend/src/lib/server` call them.
- Content that editors read is separate from application code: the handbook markdown lives in
  `docs/handbook`, not inside `src/lib`.
- Tests can run against the whole repo from one script while keeping their own folder.

## Deployment environment

The Vercel app needs these environment variables; the admin health page shows an explicit notice
instead of blank values when one is missing:

- `API_BASE_URL` — base URL of the single backend gateway (no trailing slash needed). The gateway
  routes data-API paths to `mn-data-api` and `/api/*`, `/thumbs/*` and `/healthz` to viz-rs.
- `TELEGRAM_BOT_TOKEN` — shared bearer token for the data API and for signing site access passes.
  `BACKEND_API_KEY` is accepted as an alternative for data API calls. On the data API host,
  `MN_DATA_API_TOKENS` is a comma-separated allowlist of extra caller keys.
- `SESSION_SECRET` — optional; falls back to `TELEGRAM_BOT_TOKEN` for site sessions.
- `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` — storage figures on the
  health page. Without `S3_BUCKET` the storage panel reports "Unavailable".
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` — push notifications.

The data API runs as a container next to the database. When files move between folders, update its
quadlet's `WorkingDir`/`EnvironmentFile` and restart the service; the schema is applied on startup.

## Possible next moves

- Fold the standalone `apps/` variants into the main app once their distinct deployments are retired;
  today they still have their own Vercel projects.
- Move `tg-nn/`'s collector bots under `bot/` after their systemd units are updated — currently their
  paths are part of the deployment on the server.
- Move `messages/` and `project.inlang/` under `frontend/i18n/` so all front-end sources sit in one
  folder; the Inlang path pattern would need to change with it.
