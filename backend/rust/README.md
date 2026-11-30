# Rust backend workspace

One Cargo workspace, one build cache, one JSON log format. Every service is a separate binary so
it can be restarted independently.

| Crate             | Binary          | Replaces                                                                         |
| ----------------- | --------------- | -------------------------------------------------------------------------------- |
| `crates/core`     | library         | shared config, bearer/HMAC auth, Postgres pool, host metrics, request-id tracing |
| `crates/data-api` | `mn-data-api`   | the old Python data API                                                          |
| `crates/gateway`  | `mn-gateway`    | one URL/port routing to both the data API and viz-rs                             |
| `crates/mcp`      | `mn-mcp`        | `backend/mcp` (TypeScript MCP server)                                            |
| `crates/bot`      | `mn-bot`        | `bot/` (python-telegram-bot login bot)                                           |
| `viz/crates/*`    | `api`, `ingest` | the standalone viz-rs repository, now built here                                 |

## Logging

`mn_core::logging::init` installs one JSON `tracing` subscriber for every binary. Set `RUST_LOG`
(`info` by default) to control verbosity, e.g. `RUST_LOG=mn_data_api=debug,info`. The
`trace_request` middleware reads a caller-supplied `x-request-id` or generates one, logs every
request with method/path/status via a span, and echoes it back in the response header.

## Compatibility

HTTP paths, JSON shapes and cookie signing are unchanged, so the SvelteKit site and Telegram
WebApp keep working without code changes. The data API still applies its idempotent schema on
startup. `MN_DATA_API_TOKENS` is a comma-separated bearer-key allowlist.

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
