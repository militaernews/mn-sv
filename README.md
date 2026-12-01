# mn-sv

The overview page of the MilitärNews tools for editors and customers. Tools (Newsmix, viz, maps,
chart tools), Games (World War 3) and the Telegram bots each have their own section, followed by the
language channels, community stats and the docs. Every page is available in German and English; the
language switch is in the header.

The projects and their texts are in `frontend/src/lib/projects.ts`; pictures are in `frontend/static/img/`. The
docs live in `docs/site/de/` and `docs/site/en/` (one markdown file per page, same slug in both
languages, with frontmatter for title, description, section and order) and are rendered by
`frontend/src/lib/server/content/docs.ts` at `/docs`.

The header leads to `/settings` (language and appearance) and `/about` (support contact and the four
`/legal/*` pages); the docs are linked from the header and footer and the changelog from Settings. The legal texts live in
`frontend/src/lib/legal/{de,en}/`; operator details are still marked as TODO placeholders.

The tools (viz, geo, chart, Newsmix, SocMed) used to be separate apps and are now ordinary SvelteKit
pages: their UI lives in `frontend/src/lib/<tool>/` and any server code in `frontend/src/lib/server/<tool>/`;
where they came from is in `HISTORY.md`. Shared design rules for all sites and bots are in
`STYLEGUIDE.md`; commit messages must follow `AGENTS.md`. Brand source files are in `brand/`; all backend services live in the Rust workspace at `backend/rust/` (data API, MCP server and the login bot; viz is built there too). See `docs/README.md` for the full repository map.

Appearance follows the system colour scheme in a browser. Inside Telegram, the WebApp colour scheme
and colours are used instead, updates live when Telegram's theme changes, and external links open
through the WebApp. Telegram also gets a compact layout. The relevant code is in `frontend/src/app.html`,
`frontend/src/lib/prefs.svelte.ts` and `frontend/src/lib/telegram.ts`.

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

`/brand` lists every brand asset (wordmarks, posters, logos, social images, channel avatars and app
icons) with previews on light, dark and transparent backgrounds. The editor changes colours,
background, size, padding, text and the poster watermark, and downloads SVG (text stays editable)
or PNG at 512, 1024, 2048 px or a custom width. PNGs are rendered in the browser; if that fails the
page falls back to `/api/brand/render`. "Download all" saves each asset as a separate file.

The same page sets the watermark that Chart and Geo draw (asset, corner and opacity). It is stored
in the data API under the `chart_watermark` setting (`GET`/`POST /setting`) and served through
`/api/brand/config`; everyone reads it, only users with the brand right can change it. Without a
stored value or a reachable backend the tools use the green/white wordmark in the bottom-left corner.

## Attributions

Map, imagery and external data providers are listed at `/about/licenses`, driven by
`frontend/src/lib/attributions.ts` (based on [MiniMap's attributions](https://minimap.technology/attributions/)).
geo uses adsb.lol for flights and Overpass/OpenStreetMap for infrastructure; the remaining datasets
are linked with their licences rather than fetched.

## Access levels

The levels are ordered **admin → editor → max → pro → unauthorized**. The single source of truth
is `frontend/src/lib/server/roles.ts`; all gates use it.

| Level              | Apps                                  | Brand tools | Telemetry / users | How it is granted                           |
| ------------------ | ------------------------------------- | ----------- | ----------------- | ------------------------------------------- |
| admin              | unlimited                             | yes         | yes               | role grant in the database, set on `/admin` |
| editor (Redakteur) | unlimited                             | yes         | **no**            | one-time invite bound to a Telegram id      |
| max                | unlimited                             | yes         | no                | Stars subscription                          |
| pro                | `MN_PRO_DAILY_LIMIT` per rolling 24 h | no          | no                | Stars subscription                          |
| unauthorized       | no access to apps                     | no          | no                | –                                           |

Editors are created by an admin on `/admin`: enter the target Telegram user id and an optional
display name (used in the invite greeting and on the account), then share the generated
one-time `/invite/<code>` link. The user signs in with **that** Telegram account and accepts.
The invite is bound to the id, expires (7 days by default), can be revoked, and cannot be redeemed
twice. Editors intentionally cannot see telemetry, user management or Newsmix moderation.

## Telemetry

`/admin` is strictly admin-only. It shows events from the last 14 days (app opens, logins, brand
renders, invite actions), per-day counts, breakdowns by type/role/target and the 50 most recent
events, plus MCP call/export counters when the MCP machine's file is available. Events are written
through the server-side data API (`mn_events` in Postgres); telemetry is best-effort and never
breaks a request. Editors get a signed unlimited pass but no telemetry or invite management.
`GET /api/admin/telemetry?days=14` exposes the same data as JSON for admin clients.

## Paid apps

In viz, Max subscribers, editors and admins additionally see an **Origin & reposts** timeline in
the result details: every channel that posted the same image, oldest first, with links to each post.

`/geo`, `/viz`, `/chart` and the Newsmix web app require a login at one of the levels above.
Access is a signed `mn-access` cookie (set when a Stars payment is activated, by
`/api/telegram/session` for admins, or when an editor invite is accepted). Server hooks redirect
unauthenticated requests to `/login`; Pro users get `MN_PRO_DAILY_LIMIT` app opens per rolling 24
hours (default 20), tracked in the database.

## Login

`/login` offers Telegram Login Widget and Google OAuth. Sessions are signed cookies
(`mn-session`), valid for 30 days; no database is required. Environment variables:

- `TELEGRAM_BOT_TOKEN` — also used to verify the Telegram widget signature and to look up the bot username.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` — enable the Google button.
  The redirect URI must exactly match the callback URL configured for the OAuth client.
- `SESSION_SECRET` — optional; signing falls back to `TELEGRAM_BOT_TOKEN` when unset.

Telemetry and editor invites use the same `API_BASE_URL`; the server API creates its tables
(`mn_events`, `mn_editor_invites`, plus Newsmix's tables) on startup, so no manual database setup is
needed. Newsmix uses **concrete REST endpoints** (`/newsmix/sources`, `/newsmix/pending`,
`/newsmix/session`, …) that run fixed parameterised queries against the server database; the site
never sends SQL and has no database driver of its own.

All variables for the whole monorepo — site, MCP server, Newsmix web app/bot and the viz backend —
are listed in the single [`.env.example`](.env.example). Copy it locally or paste its values into
the Vercel project. Never commit real secrets. The auth routes set `prerender = false`; the rest of
the site stays static.

Deployed on Vercel from `main` at https://militaernews.vercel.app.
