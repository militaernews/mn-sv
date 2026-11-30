# Repository map

The repo is organised by runtime role. Build configuration stays at the root so Vercel, Bun and
SvelteKit keep working without changing the deployment target.

| Folder      | What lives here                                                                      |
| ----------- | ------------------------------------------------------------------------------------ |
| `frontend/` | The SvelteKit site: routes, `$lib`, hooks, `static/` assets and app CSS.             |
| `backend/`  | Server-side services: the Python data API, SQL schema/migrations and the MCP server. |
| `bot/`      | Telegram auth bot and its container unit.                                            |
| `brand/`    | Logos, masters, fonts and the brand generator.                                       |
| `docs/`     | This map plus the bilingual handbook (`handbook/`).                                  |
| `tests/`    | Unit and end-to-end tests for the SvelteKit app.                                     |
| `apps/`     | Standalone variants of viz, geo and chart, still deployed as separate apps.          |
| `tg-nn/`    | The collector/news monorepo imported with its history.                               |
| `todo/`     | Research captures (for example the TGStat pages).                                    |

## Why this shape

- One build entry point: `package.json`, `vite.config.ts`, `vercel.json` and `tsconfig.json` stay at
  the root. `kit.files.src` points SvelteKit at `frontend/src`, and `frontend/static` supplies assets.
- Server-only code never ships to the browser: the data API and MCP server sit under `backend/`, and
  only the small typed clients in `frontend/src/lib/server` call them.
- Content that editors read is separate from application code: the handbook markdown lives in
  `docs/handbook`, not inside `src/lib`.
- Tests can run against the whole repo from one script while keeping their own folder.

## Possible next moves

- Fold the standalone `apps/` variants into the main app once their distinct deployments are retired;
  today they still have their own Vercel projects.
- Move `tg-nn/`'s collector bots under `bot/` after their systemd units are updated — currently their
  paths are part of the deployment on the server.
- Move `messages/` and `project.inlang/` under `frontend/i18n/` so all front-end sources sit in one
  folder; the Inlang path pattern would need to change with it.
- Split `backend/mcp` into its own package if it gains more services; it is already a workspace.
