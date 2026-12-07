# Agent workflow

How to change, verify and ship work in this repository. Rules live in
[AGENTS.md](../../AGENTS.md); this page is the practical loop.

## 1. Orient

- `docs/README.md` – where things live.
- `git log --oneline -20` and `git status` – what changed recently and what is uncommitted.
- Read the surrounding code before editing; keep naming, structure and style consistent.

## 2. Change

- Site UI: `frontend/src/routes/**` (pages) and `frontend/src/lib/**` (components, helpers).
- Server-only code: `frontend/src/lib/server/**` – never imported from the browser.
- Translations: add keys to `messages/en.json` and `messages/de.json`, then
  `bun --smol run i18n:compile` (also runs inside `bun run check`).
- Changelog: `frontend/src/lib/changelog.ts`, one entry per UTC day, merged into that day's release
  object. Only what users notice; no docs or backend internals, no SemVer release bumps.
- Docs pages: markdown in `docs/site/en/` and `docs/site/de/` with matching slugs.

## 3. Verify

```sh
bun --smol run check            # svelte-check + translations
bun --smol lint                # eslint
bun --smol run fmt:check        # formatting (use `bun fmt` to fix)
bun --smol run test:frontend    # fast unit tests
bun --smol run test:server
bun --smol run test:e2e         # spawns its own dev server on a random port
bun --smol run build           # catches prerender-only failures
```

- Run one heavy job at a time; `--smol` keeps memory use down.
- After a production build, run `bun run i18n:compile` before unit tests again.
- UI changes: check them in a browser. The dev server runs on `http://localhost:5188`
  (`bun --smol run dev`); the in-app preview tools are documented in AGENTS.md.
- Kill stray dev servers before e2e runs; their startup wait is short.

## 4. Commit and push

- `type(scope): Capitalised description`, one logical change per commit.
- Do not push per commit – `main` deploys. Push a finished, verified batch.
- Before pushing, make sure the full check set above passed.
