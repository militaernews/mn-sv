# viz-rs

Reverse media search over Telegram channels: upload a photo or video (or type text) and get
the earliest post of that media in an origin channel and in a backup channel.

| Crate | Binary | Purpose |
|---|---|---|
| `crates/core` (`viz-core`) | – | CLIP ONNX embeddings, dhash + BK-tree, ffmpeg frames (scene cuts plus one every 90 s), S3 thumbnails, Qdrant, Postgres (migrations in `migrations/`) |
| `crates/ingest` (`viz-ingest`) | `ingest` | Telegram (MTProto via grammers) watcher and backfill |
| `crates/api` (`viz-api`) | `api` | axum search API used by viz-sv |

## Setup

1. Infrastructure: `podman compose up -d` (Postgres 17, Qdrant, RustFS + a public-read `thumbs` bucket).
2. `cp .env.example .env` and fill in the blanks (`BACKEND_API_KEY`, Telegram credentials).
3. Models: the Xenova `clip-vit-base-patch32` ONNX exports (512-dim), saved as
   ```
   models/clip-vision.onnx     <- onnx/vision_model.onnx
   models/clip-text.onnx       <- onnx/text_model.onnx
   models/clip-tokenizer.json  <- tokenizer.json
   ```
   from https://huggingface.co/Xenova/clip-vit-base-patch32. `models/` is gitignored.
4. ffmpeg on `PATH` (or `FFMPEG_BIN`); tesseract optional for OCR (`TESSERACT_BIN`).

## Ingest

```sh
cargo run --release --bin ingest -- --login                 # once, needs TG_PHONE; stores TG_SESSION_PATH
cp channels.example.toml channels.toml                      # and set CHANNELS_FILE=./channels.toml
cargo run --release --bin ingest -- --backfill @channel     # history, oldest first, resumable
cargo run --release --bin ingest                            # watch all enabled channels
cargo run --release --bin ingest -- --import-legacy memes    # one-off: old viz-rs Qdrant collection, no Telegram
```

Log in from a residential connection: Telegram often silently withholds login codes for
datacenter IPs. Copy the session file to the server afterwards; treat it like a password.

Downloads are paced across all workers (`INGEST_DOWNLOADS_PER_MINUTE`, default 10, at most
`INGEST_CONCURRENT_DOWNLOADS`, default 2, at once). A flood wait from Telegram pauses and halves
the rate, and each success creeps back up, so the ingest settles at what the account supports
instead of a fixed guess; the item is retried after the wait instead of being written off.

Every photo, and the frames of a video -- scene changes plus at least one frame every 90 s, max 40 -- becomes a `media_items` row
(deduplicated by dhash + frame offset) with a CLIP vector in Qdrant and a WebP thumbnail in S3.
Each post it appears in is a `media_sightings` row. Failures land in `failed_items`.

## Collections

Each sighting belongs to a collection: `memes` for the watched channels (`INGEST_COLLECTION`),
`newsmix` for media the Newsmix collectors send to `POST /api/ingest`. An item belongs to every
collection one of its posts is in, so a meme reposted in a Newsmix channel is found in both.
Items without any sighting count as `memes`. The search routes take `?collection=`; without it
they search everything. The Qdrant points carry the item's collections in a `collections`
payload (points without it count as `memes`), so CLIP searches are filtered inside Qdrant.

## API

All `/api/search/*` routes need the `x-api-key: $BACKEND_API_KEY` header and are rate limited
per client IP (2/s, burst 10). Behind viz-sv, the client IP is taken from `X-Forwarded-For`.

```
POST /api/search/image   multipart field "file"  [?max_distance=8, max 16]
POST /api/search/video   multipart field "file"  [?max_distance=8]
POST /api/search/text    {"q": "..."}  (1-200 chars)
GET  /api/collections    [{"name": "memes", "count": 123}, ...]
GET  /healthz            {"status":"ok"}
GET  /thumbs/{key}       thumbnail WebP, public; only with API_SERVE_THUMBS=true

-> [SearchHit], at most 50, best first
SearchHit = { thumb_url, score, origin: Link | null, backup: Link | null }
Link      = { channel_id, channel_username, message_id, posted_at }
```

Image and video search return perceptual-hash matches (score = 1 - distance/64) and fall back
to CLIP similarity only when nothing matches by hash. Text search ranks caption/OCR full-text
matches (score 1.0) above CLIP text-to-image matches. Errors are `{"error": "..."}` with 400,
401, 413, 422, 429 or 500; internal details are only logged.

Every search route also takes `?collection=<name>`.

### Ingest

With `API_INGEST=true`, `POST /api/ingest` (same `x-api-key`, no per-IP limit, body at most
`API_MAX_UPLOAD_BYTES`) indexes media another service saw in a Telegram post:

```
multipart fields:
  file                photo (JPEG/PNG/WebP/GIF) or video (MP4/MOV/WebM/AVI), by magic bytes
  channel_id          Bot API id of the channel, e.g. -1001234567890      required
  message_id          id of the post in that channel                       required
  posted_at           RFC 3339 or Unix seconds                             required
  channel_username    public username, with or without @                  optional
  caption             post text, cut at 4096 characters                    optional
  collection          one of API_INGEST_COLLECTIONS (default: the first)   optional
  is_backup           true when the post itself is in a backup channel     optional
  backup_channel_id   a copy of the post in a backup channel, recorded     optional, together
  backup_message_id   as a second sighting (the result's `backup` link)

200 {"status":"skipped","reason":"already_indexed"}  this post was recorded before
200 {"status":"known","item_ids":[17]}               known photo (same dhash), post added to it
202 {"status":"queued"}                              new photo or a video, indexed in the background
400 / 401 / 413 / 422                                invalid fields / key / too large / not a photo or video
503 {"error":"ingest queue is full"}                 retry later (Retry-After: 30)
```

Everything that needs CLIP goes into a queue of `API_INGEST_QUEUE` uploads (default 64), kept
as temp files, which `API_INGEST_WORKERS` workers (default 1) drain, each upload within
`API_INGEST_JOB_TIMEOUT_SECS` (default 180). New items are added to the hash index at once.
Failed uploads land in `failed_items`. `API_INGEST_COLLECTIONS` (default `newsmix`) lists the
collections clients may write to. Ingest needs the `S3_*` settings, plus `TESSERACT_BIN` for OCR.

Thumbnails live in the S3 bucket. If the bucket is public, point `S3_PUBLIC_BASE_URL` at it.
Otherwise set `API_SERVE_THUMBS=true` (plus the `S3_*` credentials) and point
`S3_PUBLIC_BASE_URL` at `<api>/thumbs`, so the API serves them itself.

## Container

```sh
podman build -t viz-rs .
podman compose --profile app up -d     # api + ingest from that image, models mounted read-only
```

The image contains both binaries plus ffmpeg and tesseract; `api` is the default command, run
`/usr/local/bin/ingest` for the watcher.

## Tests

```sh
cargo test --workspace                      # unit tests
cargo test --workspace -- --ignored         # CLIP models + Postgres/Qdrant/RustFS from compose
```
