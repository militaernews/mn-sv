# Speed todo

Ideas for making the site faster for visitors and quicker to build and deploy. Keep Vite: SvelteKit
builds on it, and Vite 8 already bundles with Rolldown, which is written in Rust.

## For visitors

- [ ] **Edge-cache the dynamic pages.** Give public dynamic routes (the Newsmix feed, channel pages,
      stats, about) `Cache-Control: public, s-maxage=…, stale-while-revalidate=…` so Vercel's CDN
      answers repeat requests without running a function. Use `publicCache()` from
      `lib/server/core/cache.ts` and check the `x-vercel-cache` header.
- [ ] **ISR for slow pages that rarely change.** Newsmix stats and the network graph can use
      `config.isr = { expiration: 900 }` instead of rendering on every request.
- [ ] **Load mermaid only where it is used.** Import it dynamically on docs pages that contain a
      diagram, or render the diagrams to SVG at build time and drop the dependency from the client.
- [ ] **Lazy-load the heavy app libraries.** Leaflet, html2canvas-pro and the d3 modules should
      only load with Geo, Chart and Viz, and html2canvas only on the first screenshot or export.
- [ ] **Audit the client bundle.** Build with a bundle visualiser and list the largest chunks per
      route. Look for icon sets pulled in whole (`@iconify/svelte` fetches at runtime;
      `unplugin-icons` compiles only what is used) and move remaining runtime icons to
      `~icons/...`.
- [ ] **Preload on intent.** Set `data-sveltekit-preload-data="hover"` on the body and
      `data-sveltekit-preload-code="viewport"` on the main navigation, so app pages start loading
      before the click.
- [ ] **Images.** Serve channel avatars and brand images as AVIF/WebP in the sizes actually shown,
      and add `fetchpriority="high"` to the one image above the fold on each landing page.
- [ ] **Fonts.** Preload only the weights the first screen uses, and subset the self-hosted fonts
      to Latin plus German.
- [ ] **Measure first.** Turn on Vercel Speed Insights or record Web Vitals through the existing
      telemetry, so every item above can be checked against real LCP, INP and CLS numbers.

## On the server

- [ ] **Run server functions close to the data.** Pin the Vercel function region to the one
      nearest the data API, since every uncached load makes at least one backend call.
- [ ] **Cut repeated backend calls.** With `LOG_LEVEL=debug`, look for loads that call the
      same backend path several times per request, and for misses on the `cached()` keys.
- [ ] **Stream slow sections.** Return slow, non-critical data from `load` as promises and use
      `{#await}`, so the page shell paints before the slow part arrives.
- [ ] **Keep the AWS SDK off the hot path.** Import `@aws-sdk/*` dynamically only in the routes
      that talk to Backblaze, to shorten cold starts for every other function.
- [ ] **Smaller backend responses.** Add pagination or field selection to the data API wherever
      the site fetches whole lists and then filters them itself.

## Build and deploy

- [ ] **Stop formatting on Vercel.** `buildCommand` runs `bun fmt && bun run build`; formatting
      belongs in CI (`fmt:check`), not in every deploy.
- [ ] **Skip unrelated deploys.** Add an `ignoreCommand` so commits that only touch
      `backend/` or `tg-nn/` do not rebuild the website.
- [ ] **Faster local checks.** Run `svelte-check` with `--incremental` (or only on changed files)
      in pre-commit, and keep the full run in CI.
- [ ] **Faster e2e tests.** Start the dev server once for both e2e files instead of once each, and
      run them against `vite preview` of the production build where possible.
- [ ] **Rust build cache.** Use `sccache` or a shared target directory for the Rust workspaces, so
      viz and data-api stop compiling the same dependencies twice.

## Logging

- [x] Leveled site logger: `LOG_LEVEL` = `error`, `warn`, `info` or `debug`. The default is `warn`
      in production, and debug detail is only built when enabled. Debug shows backend timings and
      cache hits and misses.
- [x] `RUST_LOG` for the Rust services and `LOG_LEVEL` for the tg-nn collector and processor.

## Infrastructure

- [ ] **Move the Newsmix database and the viz object storage to the app server.** Dump the
      database, copy the S3 bucket, repoint the `.env` files and restart the services. Waiting on
      operator access (an SSH key or a sudo password) to be provisioned.

## Python migration

The bot's Python moves out: long-running workers to Rust, small scripts to TypeScript.

- [x] Worker code in Rust: `backend/rust/crates/collector` runs the crawl, sampler, backfill, status
      and channel-stats loops, the processor runtime, the listener and extension posting, and
      `regions.py`'s flag display already lives in its `format.rs`.
- [ ] Cut the bot over to the Rust collector and retire `tg-nn/bot`. Needs a live-account
      end-to-end run before the switch.
- [ ] Remaining dev scripts (`tg-nn/tools/genjson.py`, `get_emojis.py`, `input.py`,
      `chat_dump.py`): port to TypeScript or Rust, or delete when unused, with their tests.

## New tools

Ideas for the tools page, each doable fully client-side without external APIs.

- [ ] **Photo metadata scrubber.** Drop an image, show its EXIF (camera, date, GPS) and strip it
      before posting. Channel admins leak coordinates by accident all the time.
- [ ] **Homoglyph / spoof detector.** Paste a channel name, flag mixed scripts and look-alikes
      (`Аlpһa` with a Cyrillic А), warn about impersonation.
- [ ] **MGRS / UTM to lat-lon converter.** Military grid coordinates are standard on this beat and
      pair with the existing distance and bearing converter.
- [ ] **Telegram link toolkit.** Normalise `t.me/c/<id>/<msg>` and `t.me/<name>/<msg>`, extract the
      channel and message ids, show the post time in UTC.
- [ ] **Military DTG parser.** Decode date-time groups like `071430ZDEC2026`, with a UTC/local
      toggle.
- [ ] **Post checker.** Count characters against Telegram's message and caption limits, clean
      tracking parameters from URLs, warn about invisible characters.
- [ ] **Transcript cleaner.** `.vtt` in, clean plain text out (timestamps dropped, repeats merged).

## Knowledge RAG

A retrieval-augmented knowledge base for mn-sv: deep military knowledge plus the news already
collected, queryable by the bots and agents.

**Sources**

- [ ] News from Postgres: `mn_post_text` (~484k texts) and the related tables (`posts`, `sources`,
      `mn_source_profiles`, `mn_channel_analysis`).
- [ ] The datasources behind the power index - **where do they live?** Not found in mn-sv,
      psyops-sv, ww3-sv or words-sv yet.
- [ ] Public-domain military documents (US Army/DoD publications and similar, which are public
      domain) downloaded into a `rag/docs/` folder; also accept PDFs and Markdown dropped in by hand.

**Storage**

- [ ] A new Qdrant collection `knowledge` on the Qdrant instance running on `apps`
      (`100.116.152.38:6333`, already used by viz for `media` and `memes`).
- [ ] Text embeddings from the local Ollama on `mn` (`http://ollama:11434` on pgnet). It currently
      only has `qwen2.5:3b`, so an embedding model has to be pulled first.

**Service**

- [ ] `mn-rag` service on `pgnet`: chunking with overlap, metadata per chunk (source, channel,
      date, language, doc title), idempotent ingest keyed by content hash.
- [ ] HTTP API: `POST /ingest` (documents or a news query), `POST /search`
      (`{query, k, filters}`), `GET /health`.
- [ ] MCP tools for the bots/agents: `knowledge_search`, `knowledge_ingest` (see the `mn-mcp` tool
      registry in `backend/rust/crates/mcp`).
- [ ] Quadlet `mn-rag.container` on `pgnet`, with a memory cap like the other side services.

**Open questions**

- [ ] Where do the power-index datasources live?
- [ ] Which embedding model to standardise on (multilingual matters: de/en/ru/uk at least).
- [ ] How much history to index first (all 484k texts or the last N months)?
