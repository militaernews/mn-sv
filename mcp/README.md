# mn-mcp

HTTP-only MCP server for MilitärNews. It exposes two tools:

- `geo_draw` — markers, circles, polylines and polygons; returns a `geo?draw=…` link that the geo app renders on its map.
- `charts_create` — bar/line charts from labels and series; returns an SVG data URL in the MilitärNews palette.
- `mcp_usage` — remaining quota.

## Access

Every request to `/mcp` needs one of:

- `Authorization: Bearer <token>` — an admin, editor or Max access token (HMAC-signed).
- `X-Telegram-Init-Data: <initData>` — for Telegram admins listed in `ADMIN_TELEGRAM_IDS`.

Free, Pro, expired and forged tokens are rejected with 401. The server reads `TELEGRAM_BOT_TOKEN`
to verify both. Editor tokens are issued when an admin's one-time invite is accepted on the site.

## Limits

Admins and editors are unlimited. Max users get `MCP_MAX_CALLS` tool calls and `MCP_MAX_EXPORTS` drawing/chart
exports per hour (defaults 60 and 10). Usage is stored in `MCP_USAGE_FILE` (default `.mcp-usage.json`,
git-ignored). For multi-instance hosting, point that file at shared storage.

## Run

```sh
bun install
bun run dev      # http://localhost:3099/mcp
bun test
bun run check
```

Endpoints: `POST /mcp` (JSON-RPC: `initialize`, `tools/list`, `tools/call`) and `GET /health`.
Environment: `PORT`, `TELEGRAM_BOT_TOKEN`, `ADMIN_TELEGRAM_IDS`, `MN_SITE_URL`,
`MCP_MAX_CALLS`, `MCP_MAX_EXPORTS`, `MCP_USAGE_FILE`. Set `MN_DATA_API_URL` to also report
`mcp_call`/`mcp_export` events to the shared admin telemetry store.
