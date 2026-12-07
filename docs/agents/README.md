# Notes for AI agents

Entry point for AI assistants working in this repository. It points at the existing documentation
instead of repeating it.

## Read these first

1. [AGENTS.md](../../AGENTS.md) – binding rules: commit message format, formatting, changelog,
   pushing, SvelteKit notes.
2. This folder:
   - [workflow.md](workflow.md) – how to change, verify and ship work here.
3. As needed:
   - [TESTING.md](../../TESTING.md) – test layers and conventions.
   - [docs/README.md](../README.md) – the repository map and deployment environment.
   - [STYLEGUIDE.md](../../STYLEGUIDE.md) – brand, tone and design rules for apps and bots.
   - [HISTORY.md](../../HISTORY.md) – where merged repositories came from.

## At a glance

- One SvelteKit site at the repo root: sources in `frontend/src`, assets in `frontend/static`,
  configuration in `vite.config.ts` / `tsconfig.json`.
- Rust backend workspace in `backend/rust/` (data API, MCP server, login bot, viz). The site only
  talks to it over HTTP through `API_BASE_URL`.
- Telegram bots in `bot/` and `tg-nn/`; the advert stack in `litfass/`.
- Docs you read on the site are markdown in `docs/site/{de,en}/` (same slug in both languages).
- History is fully preserved in git – use `git log` before assuming something never existed.

## Ground rules

- Never touch secrets: `.env*` files, tokens, cookies. `.env.example` is the only env file in git.
- Keep public-repo content free of private infrastructure details (host names, SSH commands, IPs).
- User-facing text is bilingual; German lives only in `messages/de.json`, German docs and the
  German legal pages.
- Commit small and logical, in the `type(scope): Description` format from AGENTS.md.
