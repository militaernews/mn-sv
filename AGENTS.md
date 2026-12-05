# AGENTS.md

## Language

Write everything in English: code, comments, commit messages, docs and replies. German appears only in user-facing translations (`messages/de.json`, German legal and doc pages).

## Commits and pushing

Commit in small, logical steps, but **do not push after every commit**. Pushing `main` deploys the
site, so push once a batch of related work is finished and verified (`bun run ci` passes), not per
commit.

### Commit messages

Every commit must use this exact format:

```
type(scope): What was changed
```

- `type` is one of: `feat`, `fix`, `perf`, `docs`, `style`, `refactor`, `test`, `chore`, `build`, `ci`. Use `perf` for changes that only make something faster or lighter.
- `scope` is required and names the affected area (for example `site`, `viz`, `geo`, `chart`, `newsmix`, `backend`, `bot`, `docs`, `deps`, `monorepo`).
- The description starts with a capital letter, is one line, and says what changed in the past tense or imperative: `Add`, `Fix`, `Move`, `Remove`, `Update`.
- No merge-style or free-form messages such as `update`, `wip`, or `fix stuff`.

Examples:

```
feat(monorepo): Add viz, geo and chart as workspace packages
fix(site): Correct channel avatar links
docs(changelog): Group entries by date
chore(deps): Bump dependencies and pin TypeScript 6.0.3
```

## Formatting and linting

Use `bun fmt` to format and `bun lint` to lint; don't call prettier or other tools directly. After
`bun fmt`, restore `frontend/static/offline.html` with `git checkout`.

## Changelog

`frontend/src/lib/changelog.ts` is for users. List only what people notice on the site, in the apps or
in the bots, in plain words. Leave out internals: backend services, APIs, refactors, tooling, tests and
deployment.

## Browser previews

When a change needs visual verification, use the in-app preview tools (Code Mode `t3-code-*` tools), not Playwright or another browser automation library.

1. Start the dev server in the background and note the port: `bun run dev` from the repo root (Vite prints the local URL, often `http://localhost:5173/`).
2. Open a preview tab: `preview_open({ url: "http://localhost:<port>/", open: true, reuseExistingTab: false })` (or `target: { kind: "environment-port", port }`). Keep the returned `tabId`.
3. After navigation or actions settle, snapshot: `preview_snapshot({ tabId, includeImage: true, save: true })` for a screenshot (save returns a file path). Use `includeImage: false` when only DOM/text/accessibility data is needed.
4. Interact with `preview_act` (click/type/press/scroll) using `aria-ref` locators from the snapshot; re-snapshot after refs expire (navigation or a new snapshot).
5. Close the tab you opened when done with `t3_preview_close({ tabId })`, and stop the dev server.

For quick non-visual checks, `curl -s -o /dev/null -w "%{http_code}" http://localhost:<port>/` is enough; use the browser preview for rendered UI and animation checks.
