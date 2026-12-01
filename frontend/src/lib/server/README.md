# Server services

Server-only code, grouped by feature (the psyops-sv `services/` pattern). Each
group owns one concern; cross-cutting transport lives in `core/`.

| Folder       | Responsibility                                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `core/`      | `backend.ts` — one HTTP client for every backend call; `errorLog.ts` — one structured log per error; `cron.ts` — scheduled jobs   |
| `auth/`      | Site session, signed access pass, role re-checks, the request viewer (`viewer.ts`: `requireRight`), the route table (`routes.ts`) |
| `data/`      | Typed data-API endpoints (`dataApi.ts`) and host health (`health.ts`)                                                             |
| `billing/`   | Usage quotas, subscriptions, referrals and admin metrics                                                                          |
| `telemetry/` | Event recording and the admin telemetry view                                                                                      |
| `push/`      | Web Push subscriptions and delivery                                                                                               |
| `content/`   | Docs and legal-document loading                                                                                                   |
| `newsmix/`   | Newsmix REST client (`newsmixApi.ts`), file storage, Telegram login and `visibility.ts` (which channel fields non-admins may see) |

Import with the `#lib/server/<group>/<module>.js` alias. Never import these
modules from the browser bundle — only SvelteKit server code (hooks, `+server.ts`
and `+page.server.ts`) may use them.

## Auth and rights

The hook resolves one `locals.viewer` per request (`auth/viewer.ts`). Rights are
named capabilities derived from the role in `#lib/rights.ts` (`apps`, `unlimited`,
`brand`, `history`, `moderate`, `admin`); code checks rights, never role names.
`auth/routes.ts` maps path prefixes to the right they need. Endpoints guard
themselves with `requireRight(locals, 'admin')` (401 anonymous, 403 otherwise).
A data-API outage keeps the last signed pass; a role-backed pass is re-checked
after `ROLE_RECHECK_MS`, so revoked roles end within minutes.
