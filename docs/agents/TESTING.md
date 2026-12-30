# Testing

All checks run locally and in GitHub Actions (`.github/workflows/ci.yml`) with **no secrets and no
external services**. Tests use temporary files and a fake data API, and never call the live one.

## Layers

The site and the backend are separate layers and are tested separately. The site only reaches data
over HTTP (`API_BASE_URL`), so none of its tests need a database or the Rust services.

| Layer    | Path              | What it covers                                                                   | CI job        |
| -------- | ----------------- | -------------------------------------------------------------------------------- | ------------- |
| Frontend | `tests/frontend/` | Browser-side modules (`frontend/src/lib/*`), translations, PWA, layer boundaries | `frontend`    |
| Server   | `tests/server/`   | SvelteKit server modules (`frontend/src/lib/server/*`) against a mocked `fetch`  | `server`      |
| E2E      | `tests/e2e/`      | The real dev server against the fake data API in `tests/support/fakeDataApi.ts`  | `e2e`         |
| Litfass  | `litfass/`        | The `litfass/` submodule: TypeScript package, Python package, bot and feed server | `litfass`     |
| Backend  | `backend/`        | Rust services (`cargo test --workspace`)                                         | `ci-rust.yml` |

`tests/frontend/layers.test.ts` keeps the layers apart: browser code never imports `lib/server`,
server modules never import Svelte components or `$app/*`, the site never imports `backend/`, and
frontend tests never import server modules.

## Commands

```sh
bun install                 # frozen lockfile in CI
bun run check               # svelte-check + i18n compilation (types, templates)
bun run fmt:check           # Prettier check
bun run test:frontend       # browser-side unit tests
bun run test:server         # server-layer tests
bun run test:e2e            # e2e tests (spawns a dev server and a fake data API)
bun run test                # all of the above tests
bun run test:rust           # backend tests
bun run test:db             # Postgres schema/migration tests in a temporary container
bun run build               # production build
bun run ci                  # everything, in the order CI uses
```

Run `bun run ci` before pushing. CI runs one job per layer on every push to `main` and on pull
requests, with Bun 1.5.0 (the version pinned in `package.json` and `vercel.json`) and submodules
checked out recursively. Concurrent runs on the same ref are cancelled.

`tests/setup.ts` stubs the iconify virtual modules (they only exist through Vite), clears
`API_BASE_URL` so nothing reaches a real server, and resets the environment between tests.

## Conventions

- Put a test next to the layer it exercises: `tests/frontend/<feature>.test.ts` or
  `tests/server/<feature>.test.ts`. Keep them framework-free and fast.
- Server tests replace `globalThis.fetch`; e2e tests use `startFakeDataApi` when a page needs
  backend data. Never point a test at a real backend.
- `startFakeDataApi` returns a `FakeDataApi`: its `requests` log, mutable `state` (favourites,
  telemetry events), `override(path, handler)` / `fail(path, status)` for error paths and `reset()`
  between cases. Prefer it over hand-written mocks for anything that goes through the site's HTTP
  layer; `tests/server/fakeDataApi.test.ts` covers the stub itself.
- `bun run dev:mock [role]` starts the same stub next to a signed-in dev server (default `pro`) for
  browsing and browser previews, so a page can be checked without a real backend. It needs no
  database and leaves no state behind.
- A stale `node_modules/.vite` cache can make the first dev server of a run re-optimize dependencies
  for minutes on a loaded machine. Delete the folder and start one dev server once to warm it
  before running e2e again.
- E2E tests share **one** dev server per file. Pick a random port, poll until it answers, and kill
  it in `afterAll` (see `tests/e2e/site.test.ts`). Set all needed env vars in `Bun.spawn`'s `env`.
- Use `mkdtempSync(join(tmpdir(), ...))` for files a test writes. Never use a fixed path under
  `/tmp` that could collide with another run.
- Test behaviour, not implementation: e.g. assert a 302 to `/login?next=...` rather than which
  helper produced it.
- Tests may assume a dummy `TELEGRAM_BOT_TOKEN` and dummy Google credentials; the e2e server sets
  these itself.

## What is deliberately not tested here

- Bot behaviour against Telegram (needs network and a real bot token). Bot changes are verified by
  restarting the service and checking its journal.
- Live OAuth with Google and Vercel deployment. Verify `/auth/google?next=%2F` on production after
  a deploy instead.
- The viz Rust backend and ptb-suggest; they live in their own services.

## Adding a test to CI

Nothing to register: each layer's folder is discovered automatically (`*.test.ts`), and `bun run ci`
runs every layer.
