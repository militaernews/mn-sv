# Rust backend workspace

One Cargo workspace, one build cache, one JSON log format. Every service is a separate binary so
it can be restarted independently.

| Crate              | Binary          | Replaces                                                                         |
| ------------------ | --------------- | -------------------------------------------------------------------------------- |
| `crates/core`      | library         | shared config, bearer/HMAC auth, Postgres pool, host metrics, request-id tracing |
| `crates/data-api`  | `mn-data-api`   | the old Python data API                                                          |
| `crates/gateway`   | `mn-gateway`    | one URL/port routing to both the data API and viz-rs                             |
| `crates/mcp`       | `mn-mcp`        | `backend/mcp` (TypeScript MCP server)                                            |
| `crates/bot`       | `mn-bot`        | `bot/` (python-telegram-bot login bot)                                           |
| `crates/collector` | `mn-collector`  | `tg-nn/bot/collector` (Newsmix collector, one process per Telegram account)      |
| `viz/crates/*`     | `api`, `ingest` | the standalone viz-rs repository, now built here                                 |

## Logging

`mn_core::logging::init` installs one JSON `tracing` subscriber for every binary and logs a
`starting` line with service name and version. Set `RUST_LOG` (`info` by default) to control
verbosity, e.g. `RUST_LOG=mn_data_api=debug,info`; Postgres notices are capped at `warn` unless
`RUST_LOG` mentions `sqlx`.

`mn_core::http::serve` wraps every HTTP service in the `trace_request` middleware: it takes a
caller-supplied `x-request-id` (or generates one), runs the handler inside a `req{request_id}` span
and writes exactly one access line per request with `method`, `path`, `status` and `ms`. 5xx
responses log at `error`, health checks at `debug`, everything else at `info`. The id is passed on
to upstreams by the gateway and echoed in the response header, so one id follows a request through
site, gateway and data API. `serve` also drains open requests on SIGTERM/SIGINT before exiting.

## Compatibility

HTTP paths, JSON shapes and cookie signing are unchanged, so the SvelteKit site and Telegram
WebApp keep working without code changes. The data API still applies its idempotent schema on
startup. `MN_DATA_API_TOKENS` is a comma-separated bearer-key allowlist.

## MCP server settings

`mn-mcp` reads the shared settings (`TELEGRAM_BOT_TOKEN`, `ADMIN_TELEGRAM_IDS`, `MN_SITE_URL`) plus:

| Variable                                     | Default                     | Used for                                                                                     |
| -------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------- |
| `MN_DATA_API_URL`, else `API_BASE_URL`       | `http://mn-data:3793`       | Newsmix and fwd tools, telemetry                                                             |
| `BACKEND_API_KEY`, else `TELEGRAM_BOT_TOKEN` | –                           | bearer key for the data API (one of the keys it accepts)                                     |
| `FWD_BASE_URL`                               | `<MN_SITE_URL>/s`           | short URLs returned by the fwd tools                                                         |
| `LITFASS_API_ORIGIN`, `LITFASS_SITE_TOKEN`   | unset (litfass tools off)   | litfass tools; the same values as on the site                                                |
| `MCP_USAGE_FILE`                             | `.mcp-usage.json`           | persisted hourly usage                                                                       |
| `MCP_MAX_CALLS`, `MCP_MAX_EXPORTS`           | `60`, `10`                  | hourly limits for Max-plan callers (admins and editors are unlimited)                        |

fwd links created through MCP are filed under the author `mcp:<pass uid>`; callers authenticated
with Telegram Mini App data use their Telegram id, like a Telegram sign-in on the site. The litfass
tools only act for Telegram-signed ids, because a site pass does not prove which Telegram account it
belongs to.

## Build and test

```sh
cd backend/rust
cargo build --release --workspace
cargo test --workspace
```

Quadlets in `quadlets/` build the binaries from source into a shared `mn-rust-target` volume and
then exec them. Copy them to `~/.config/containers/systemd/`, run `systemctl --user
daemon-reload`, and restart the services.

## CI-built images

`.github/workflows/images.yml` builds one image per binary and pushes it to GHCR as
`ghcr.io/militaernews/mn-sv/<name>:latest`. Use the units in `quadlets/images/` to run those
images instead of compiling during container start. The GHCR packages must be public (or the host
must authenticate) before switching the units over.
