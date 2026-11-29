# mn-sv

The overview page of the MilitärNews tools for editors and customers. Tools (Newsmix, viz, maps,
charts), Games (World War 3) and the Telegram bots each have their own section, followed by the
language channels, community stats and the handbook. Every page has a German and an English URL
(prefixed with `/en`); the switch is in the header.

The projects and their texts are in `src/lib/projects.ts`; pictures are in `static/img/`. The
handbook lives in `src/lib/docs/` with an English translation in `src/lib/docs/en/` and is rendered
by `src/lib/server/docs.ts`.

The header leads to `/settings` (language and appearance) and `/about` (support contact and the four
`/legal/*` pages); the handbook is linked from About and the changelog from Settings. The legal texts live in
`src/lib/legal/{de,en}/`; operator details are still marked as TODO placeholders.

The three tools live in `apps/viz`, `apps/geo` and `apps/charts` as Bun workspaces, with their full
Git history preserved. See `HISTORY.md`. Shared design rules for all sites and bots are in
`STYLEGUIDE.md`; commit messages must follow `AGENTS.md`. Brand source files are in `brand/`; the website login bot lives in `bot/`, the server-side data API in `server/`, and the HTTP MCP server in `mcp/`. The shared Python library for the bots is [ptb-kit](https://github.com/militaernews/ptb-kit).

Appearance follows the system colour scheme in a browser. Inside Telegram, the WebApp colour scheme
and colours are used instead, updates live when Telegram's theme changes, and external links open
through the WebApp. Telegram also gets a compact layout. The relevant code is in `src/app.html`,
`src/lib/prefs.svelte.ts` and `src/lib/telegram.ts`.

```sh
bun install
bun run dev
bun run build
```

## Tests

Unit, e2e and MCP tests run with no secrets or external services. Run `bun run ci` for the exact
checks CI performs (types, formatting, tests, production build). See [TESTING.md](TESTING.md) for
the test layout, conventions and what is intentionally verified outside CI.

## Brand editor

The editor at `/brand` exports editable SVG and PNG. It places the green/white MilitärNews
watermark in the bottom-right corner by default; watermark can be set to none, or to a custom image
by Telegram admins (verified from the session/WebApp data on the server).

## Attributions

Map, imagery and external data providers are listed at `/about/licenses`, driven by
`src/lib/attributions.ts` (based on [MiniMap's attributions](https://minimap.technology/attributions/)).
geo uses adsb.lol for flights and Overpass/OpenStreetMap for infrastructure; the remaining datasets
are linked with their licences rather than fetched.

## Paid apps

In viz, Max subscribers and admins additionally see an **Origin & reposts** timeline in the result
details: every channel that posted the same image, oldest first, with links to each post.

`/geo`, `/viz`, `/charts` and the Newsmix web app require a Telegram admin login or an active
Pro/Max pass. Access is a signed `mn-access` cookie (set when a Stars payment is activated, or by
`/api/telegram/session` for admins). Server hooks redirect unauthenticated requests to `/login`;
Admins and Max users have unlimited use, Pro users get `MN_PRO_DAILY_LIMIT` app opens per rolling
24 hours (default 20), tracked in the database.

## Login

`/login` offers Telegram Login Widget and Google OAuth. Sessions are signed cookies
(`mn-session`), valid for 30 days; no database is required. Environment variables:

- `TELEGRAM_BOT_TOKEN` — also used to verify the Telegram widget signature and to look up the bot username.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` — enable the Google button.
  The redirect URI must exactly match the callback URL configured for the OAuth client.
- `SESSION_SECRET` — optional; signing falls back to `TELEGRAM_BOT_TOKEN` when unset.

All variables for the whole monorepo — site, MCP server, Newsmix web app/bot and the viz backend —
are listed in the single [`.env.example`](.env.example). Copy it locally or paste its values into
the Vercel project. Never commit real secrets. The auth routes set `prerender = false`; the rest of
the site stays static.

Deployed on Vercel from `main` at https://militaernews.vercel.app.
