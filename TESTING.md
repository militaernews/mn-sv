# Testing

All checks run locally and in GitHub Actions (`.github/workflows/ci.yml`) with **no secrets and no
external services**. Tests use temporary files and mock mode, and never call the live data API.

## Commands

```sh
bun install                 # frozen lockfile in CI
bun run check               # svelte-check + i18n compilation (types, templates)
bun run fmt:check           # Prettier check
bun run test:unit           # Bun unit tests (no server)
bun run test:e2e            # Bun e2e tests (spawns a dev server)
bun run test                # unit + e2e + MCP tests
bun run build               # production build
bun run ci                  # all of the above, in the order CI uses
```

Run `bun run ci` before pushing. CI runs the same command on every push to `main` and on pull
requests, with a 20-minute timeout and Bun 1.4.5 (the version pinned in `vercel.json`). Concurrent
runs on the same ref are cancelled.

## Layout

| Path                                             | What it covers                                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/access.test.ts`                      | Signed access cookies, tampering/expiry, unlimited plans vs. the Pro quota                                          |
| `tests/unit/authFlow.test.ts`                    | Safe `next` URLs (no open redirects), login errors, Google redirect allowlist                                       |
| `tests/unit/tg.test.ts`                          | Telegram WebApp signature verification, admin id parsing                                                            |
| `tests/unit/roles.test.ts`                       | Role hierarchy: unlimited/brand for admin+editor+Max, telemetry and user management admin-only                      |
| `tests/unit/telemetry.test.ts`                   | Event/invite API client, bearer header, graceful fallback without a data API                                        |
| `tests/unit/newsmixApi.test.ts`                  | Newsmix REST endpoints: filters, nested moderation shapes, write methods and paths                                  |
| `tests/unit/subscriptions.test.ts`               | Stars payment payloads, subscription stats, referral API, `safeNext`                                                |
| `tests/unit/entitlement.test.ts`                 | Browser entitlements, plan ordering and features                                                                    |
| `tests/unit/brand.test.ts`                       | Editable SVG/escaping and outlined PNG glyphs                                                                       |
| `tests/unit/date.test.ts`                        | English month formatting in German and English headings                                                             |
| `tests/unit/data.test.ts`, `exportFonts.test.ts` | Data helpers and font export pipeline                                                                               |
| `tests/e2e/site.test.ts`                         | Real dev server: routes, access gate, request ids, error page, API auth, brand render, Newsmix, admin/editor gating |
| `backend/mcp/test/mcp.test.ts`                   | HTTP JSON-RPC methods, limits and tool responses                                                                    |

`tests/setup.ts` stubs the iconify virtual modules for unit tests (they only exist through Vite)
and clears `DATABASE_URL`/`MN_DATA_API_URL` so nothing reaches a real database or server.

## Conventions

- Name unit tests `<feature>.test.ts` in `tests/unit/`; keep them framework-free and fast.
- E2E tests share **one** dev server per file. Pick a random port, poll until it answers, and kill
  it in `afterAll` (see `tests/e2e/site.test.ts`). Set all needed env vars in `Bun.spawn`'s `env`.
- Use `mkdtempSync(join(tmpdir(), ...))` for files a test writes. Never use a fixed path under
  `/tmp` that could collide with another run.
- Test behaviour, not implementation: e.g. assert a 302 to `/login?next=...` rather than which
  helper produced it.
- Tests may assume `MOCK_MODE=true`, a dummy `TELEGRAM_BOT_TOKEN` and dummy Google credentials;
  the e2e server sets these itself.

## What is deliberately not tested here

- Bot behaviour against Telegram (needs network and a real bot token). Bot changes are verified by
  restarting the service and checking its journal.
- Live OAuth with Google and Vercel deployment. Verify `/auth/google?next=%2F` on production after
  a deploy instead.
- The viz Rust backend and ptb-suggest; they live in their own services.

## Adding a test to CI

Nothing to register: `bun test tests/unit`, `bun test tests/e2e` and `bun test` inside `backend/mcp/`
discover `*.test.ts` automatically, and `bun run ci` runs all three.
