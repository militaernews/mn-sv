---
title: MCP server
description: Maps and charts straight from your AI assistant
section: developers
order: 1
icon: plug
---

The MCP server offers maps and charts through the Model Context Protocol (MCP). An AI assistant such as Claude, or any other MCP client, can draw a MilitärNews situation map or create a chart in the channel style without you opening the website.

## Who can use it

| Level      | Access | Limits                                |
| ---------- | ------ | ------------------------------------- |
| Guest, Pro | no     | –                                     |
| Max        | yes    | 60 tool calls and 10 exports per hour |
| Editor     | yes    | unlimited                             |
| Admin      | yes    | unlimited                             |

## Quick start

1. Sign in on the site with an active Max pass or as an editor.
2. Open your browser's developer tools and copy the value of the `mn-access` cookie. It is valid for 30 days.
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

Creates a bar or line chart in the MilitärNews style and returns it as an SVG data URL.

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

### `mcp_usage`

Shows the calls and exports left in the current hour. Takes no arguments.

## Session flow

1. `initialize`: replies with the protocol version and the server name `mn-mcp`.
2. `notifications/initialized`: acknowledged with HTTP `202`.
3. `tools/list`: the three tools with their JSON schemas.
4. `tools/call`: runs a tool.

To try it with `curl`:

```sh
curl -s https://militaernews.vercel.app/mcp \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <mn-access value>' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Limits and errors

- Counters are per hour and account. Every map and chart counts as a call **and** as an export.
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
