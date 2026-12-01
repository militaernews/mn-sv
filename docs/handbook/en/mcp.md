# MCP server — maps and charts from the chat

The MCP server (`mn-mcp`) exposes the **Maps** and **Charts** tools through the Model Context Protocol (MCP). An AI assistant can draw a MilitärNews situation map or create a chart in the channel style without you opening the website.

## Who can use it

| Level       | Access | Limits                              |
| ----------- | ------ | ----------------------------------- |
| Guest / Pro | none   | —                                   |
| Max         | yes    | 60 tool calls + 10 exports per hour |
| Editor      | yes    | unlimited                           |
| Admin       | yes    | unlimited                           |

## Connection

The server speaks **Streamable HTTP JSON-RPC** (protocol `2025-06-18`) at:

```
POST https://mn.tail865185.ts.net:10000/mcp
```

The `/health` endpoint is public and returns `{"ok":true,"service":"mn-mcp"}`.

### Authentication

There are two ways:

1. **Signed site pass (recommended).** Sign in at [MilitärNews](https://militaernews.vercel.app) and copy the value of the `mn-access` cookie. It is valid for 30 days. Send it as a header:

   ```
   Authorization: Bearer <mn-access value>
   ```

2. **Telegram WebApp data.** Telegram admins can send the mini app's init string instead:

   ```
   x-telegram-init-data: <Telegram WebApp initData>
   ```

Everyone else gets `401` with `WWW-Authenticate: Bearer`.

### Setting up an MCP client

Most clients support HTTP transport. Example `mcp.json`:

```json
{
	"mcpServers": {
		"militaernews": {
			"url": "https://mn.tail865185.ts.net:10000/mcp",
			"headers": {
				"Authorization": "Bearer <mn-access value>"
			}
		}
	}
}
```

If your client only supports STDIO, put a small HTTP proxy in front; the server deliberately offers HTTP only.

## Tools

### `geo_draw`

Draws markers, circles, polylines and polygons on a MilitärNews map and returns a shareable URL.

```json
{
	"name": "geo_draw",
	"arguments": {
		"center": { "lat": 48.1, "lng": 37.8 },
		"zoom": 8,
		"shapes": [
			{ "type": "marker", "lat": 48.1, "lng": 37.8, "label": "Front" },
			{ "type": "circle", "lat": 48.2, "lng": 37.9, "radius": 5000 }
		]
	}
}
```

Allowed types: `marker`, `circle`, `polyline`, `polygon`. At most 50 shapes per call. Without `center`, the first shape determines the centre.

### `chart_create`

Creates a bar or line chart in the MilitärNews style as an SVG data URL.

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

`type` is `bar` or `line`; `orientation` is `landscape` or `portrait`. Up to 40 labels and 8 series.

### `mcp_usage`

Shows the remaining calls and exports in the current hour. Takes no arguments.

## Request flow

The client sends, in order:

1. `initialize` — replies with protocol version and server name `mn-mcp`.
2. `notifications/initialized` — acknowledgement (HTTP `202`).
3. `tools/list` — lists the three tools with their JSON schemas.
4. `tools/call` — runs a tool.

Minimal `curl` example:

```sh
curl -s https://mn.tail865185.ts.net:10000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <mn-access value>' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Limits and errors

- Counters are per hour and identity. Max passes get 60 calls and 10 exports; editors and admins are unlimited.
- `mcp_usage` shows the current state; an export (map or chart) counts in addition to the call.
- When the limit is reached, the tool replies with `isError: true` and a hint.
- Unknown tools or invalid arguments produce a JSON-RPC error `-32602`.

## Troubleshooting

| Problem                                       | Cause / fix                                                                   |
| --------------------------------------------- | ----------------------------------------------------------------------------- |
| `401 Admin or an active Max pass is required` | Pass expired or wrong: sign in again and copy `mn-access`.                    |
| Tool replies `Usage limit reached`            | Wait an hour or check `mcp_usage`.                                            |
| Map/chart will not open                       | Open the returned URL in a browser; for SVG copy the `data:` URL into a file. |
| Client cannot connect                         | Check the HTTPS URL and headers; the server only accepts `POST /mcp`.         |
