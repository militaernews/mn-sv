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
