---
title: MCP server
description: Maps, charts, Newsmix, fwd and litfass straight from your AI assistant
section: developers
order: 1
icon: plug
---

The MCP server offers the MilitärNews tools through the Model Context Protocol (MCP). An AI assistant such as Claude, or any other MCP client, can draw a situation map, create a chart in the channel style, look up Newsmix channels and their figures, shorten links with fwd and read your litfass adverts without you opening the website.

## Who can use it

| Level      | Access | Limits                                |
| ---------- | ------ | ------------------------------------- |
| Guest, Pro | no     | –                                     |
| Max        | yes    | 60 tool calls and 10 exports per hour |
| Editor     | yes    | unlimited                             |
| Admin      | yes    | unlimited                             |

## Quick start

1. Sign in on the site with an active Max pass or as an editor.
2. Copy your access token (valid for 30 days): use the button below, or open your browser's developer tools and copy the value of the `mn-access` cookie.

   <div data-mcp-token></div>

3. Add the server to your MCP client:

```json
{
	"mcpServers": {
		"militaernews": {
			"url": "https://militaernews.vercel.app/mcp",
			"headers": {
				"Authorization": "Bearer <mn-access value>"
			}
		}
	}
}
```

4. Ask your assistant, for example: "Draw a map with a marker at Pokrovsk."

> [!WARNING]
> The `mn-access` value is as good as your sign-in. Do not share it or put it in public repositories.

## Connection

The server speaks **Streamable HTTP with JSON-RPC** (protocol version `2025-06-18`):

```text
POST https://militaernews.vercel.app/mcp
```

There are two ways to authenticate:

- **Site pass (recommended):** `Authorization: Bearer <mn-access value>`
- **Telegram Mini App data** (Telegram admins only): `x-telegram-init-data: <initData>`

Without valid credentials the server replies with `401` and `WWW-Authenticate: Bearer`.

> [!NOTE]
> If your client only supports STDIO, put a small HTTP proxy in front of it. The server itself only offers HTTP.

## Tools

### `geo_draw`

Draws markers, circles, lines and areas on a MilitärNews map and returns a link to the [map tool](maps.md).

```json
{
	"name": "geo_draw",
	"arguments": {
		"center": { "lat": 48.1, "lng": 37.8 },
		"zoom": 8,
		"shapes": [
			{ "type": "marker", "lat": 48.1, "lng": 37.8, "label": "Front" },
			{ "type": "circle", "lat": 48.2, "lng": 37.9, "radius": 5000 },
			{
				"type": "polyline",
				"points": [
					[48.0, 37.6],
					[48.2, 37.9]
				]
			}
		]
	}
}
```

- `type`: `marker`, `circle`, `polyline` or `polygon`. Lines and areas take `points` as a list of `[lat, lng]`.
- At most 50 shapes per call; `zoom` from 1 to 20.
- Without `center`, the first shape sets the centre.

### `chart_create`

Creates a bar or line chart in the MilitärNews style and returns it as an SVG data URL (a PNG data URL with `"format": "png"`).

```json
{
	"name": "chart_create",
	"arguments": {
		"title": "Deliveries by quarter",
		"subtitle": "2026",
		"type": "bar",
		"orientation": "landscape",
		"labels": ["Q1", "Q2", "Q3", "Q4"],
		"series": [{ "name": "Vehicles", "values": [12, 19, 24, 31] }]
	}
}
```

- `type`: `bar` or `line`; `orientation`: `landscape` or `portrait`.
- Title up to 120 characters, subtitle up to 160, up to 40 labels and 8 series.
- `paper` is an optional publication name in the top left corner (up to 40 characters).
- The MilitärNews watermark sits in the top right; `watermark` replaces its text (up to 40 characters), an empty value hides it.
- `theme`: `dark` (default, the MilitärNews look) or `light` (white paper with dark ink for print and PDF).
- `source`: source line in small print at the bottom right (e.g. `Source: https://t.me/mnchat`).
- `stacked`: `true` stacks the series per group into one bar (only `bar`); the scale follows the sum.
- `format`: `svg` (default) or `png` — with `png` the chart comes back as a PNG data URL, ready to use as a photo or attachment.

### `mcp_usage`

Shows the calls and exports left in the current hour. Takes no arguments.

### Newsmix

The [Newsmix](newsmix.md) tools only read. Their answers are JSON, as text and as `structuredContent`.

| Tool               | Arguments                                                                            | Returns                                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `newsmix_search`   | `query`, `region`, `language`, `active` (default `true`), `limit` (1–50, default 20) | Matching channels: id, name, username, region, language, reliability (1–5) and rating. `query` matches name, display name and username.                                                                           |
| `newsmix_channel`  | `channel_id` **or** `username`; `days` (7–365, default 30)                           | One channel: description, reliability note, engagement (ERR, ERR24, ER) for 7 and 30 days against the period before, a daily series, measured signals and the channels it links to most and that link to it most. |
| `newsmix_overview` | none                                                                                 | Sources, regions, languages, posts, reach, posts per day, feeds, most active channels, much-cited untracked channels and citation totals.                                                                         |
| `newsmix_ranking`  | `region`, `limit` (1–50, default 20)                                                 | Active channels with at least 1,000 subscribers and 5 posts in 30 days, ranked by ERR.                                                                                                                            |

ERR is the average views per post relative to subscribers, ERR24 the same after about 24 hours, ER reactions and forwards relative to views; all in percent.

```json
{ "name": "newsmix_search", "arguments": { "query": "rybar", "region": "ru", "limit": 5 } }
```

### fwd

The [fwd](litfass.md) tools work on **your** short links only.

| Tool         | Arguments                                                                          | Returns                                                                            |
| ------------ | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `fwd_links`  | `query`, `limit` (1–200, default 50)                                               | Your links, newest first, with short URL, target, title, creation time and clicks. |
| `fwd_stats`  | none                                                                               | Your links and clicks, clicks per day, your top ten links and the latest clicks.   |
| `fwd_create` | `target` (required, an http(s) URL or bare domain), `title` (up to 200 characters) | The new short link. Counts as an export.                                           |

Links you create through MCP with your pass also show up on the fwd page when you are signed in with that pass, and you can delete them there.

```json
{ "name": "fwd_create", "arguments": { "target": "example.org/report", "title": "Report" } }
```

### litfass

The [litfass](litfass.md) tools read your adverts. Adverts belong to a Telegram account, and a site pass does not prove which one, so these tools only work when you connect with Telegram Mini App data. With a site pass they answer with a hint instead.

| Tool            | Arguments                              | Returns                                                                                                         |
| --------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `litfass_ads`   | none                                   | Your adverts with texts, link, schedule, placements and status, plus your Stars balance and publisher earnings. |
| `litfass_stats` | `days`: `7`, `30` or `90` (default 30) | Views, clicks and rewards against the previous period, a daily series, breakdowns and per-campaign CTR.         |

## Session flow

1. `initialize`: replies with the protocol version and the server name `mn-mcp`.
2. `notifications/initialized`: acknowledged with HTTP `202`.
3. `tools/list`: all tools with their JSON schemas.
4. `tools/call`: runs a tool.

To try it with `curl`:

```sh
curl -s https://militaernews.vercel.app/mcp \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <mn-access value>' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Limits and errors

- Counters are per hour and account. Maps, charts and new short links count as exports; every other tool call counts as a call.
- When the limit is reached, the tool replies with `isError: true` and a hint.
- Unknown tools or invalid arguments give JSON-RPC error `-32602`, unknown methods `-32601`.
- If the server is briefly unavailable you get `503` with error `-32000`. Try again after 30 seconds.

## Troubleshooting

| Problem                                       | Fix                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------- |
| `401 Admin or an active Max pass is required` | Pass expired or copied wrongly: sign in again and copy `mn-access`.   |
| `Usage limit reached`                         | Wait for the next hour; `mcp_usage` shows where you stand.            |
| A chart will not open                         | Open the `data:` URL in a browser or save it as an `.svg` file.       |
| The client cannot connect                     | Check the HTTPS URL and headers; the server only accepts `POST /mcp`. |
