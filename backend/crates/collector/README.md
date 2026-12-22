# mn-collector

The Newsmix collector in Rust ([grammers](https://github.com/Lonami/grammers) MTProto client). One process runs **one Telegram account**. Run one instance per row of
`accounts` that should collect.

Each instance:

- **Listener**: forwards every new post of the account's active sources (`sources.api_id` = this
  account, `is_active`) to the backup channel and records it in `posts`. Forwarded and outgoing
  messages, service messages and stickers are skipped. An album is buffered until all of its parts have
  arrived (2 s of quiet, at most 10 s) and forwarded in one call, so it stays grouped. Each part
  gets its own `posts` row, but `mn_collector_daily` counts the album once. Posts already in `posts`
  are not forwarded again, so the updates replayed after a restart do not create duplicates.
- **Status** (every 15 min): reloads the source filter, counts the account's dialogs against the
  join limit (500, or 1000 with Premium, keeping 10 slots free) and joins at most 5 missing public
  sources per run: active sources first, then sources collected for statistics only
  (`sources.collect`). If a username now leads to another channel, the account leaves that channel
  again and records an error. Before that it resolves up to 5 pending usernames from
  `mn_collect_requests` into statistics-only sources (`collect = true`). Writes
  `mn_collector_status`.
- **Daily crawl** of the account's own sources (`CRAWL_INTERVAL_HOURS`). It skips channels that were
  crawled less than 20 h ago, adds joined broadcast channels that are not sources yet as inactive
  sources, and writes `mn_source_profiles` (including the verified, scam and fake marks),
  `mn_source_posts_daily`, `mn_source_links`, `mn_post_engagement`, `mn_post_text` and
  `mn_source_subscribers_daily`. If a source's username now belongs to another channel, the crawl
  drops that source's crawl data instead of storing the other channel's profile. It also fills each
  profile's creation date once (the earliest existing message among ids 1–20) and, for private
  channels, an invite link: Telegram's own when visible, else the most-posted `t.me/+…` link that
  opens to the same channel, rechecked weekly. Each run is recorded in `mn_collector_runs`.
- **Linked-channel expansion** (every 6 h): queues the channels the crawled sources link to,
  most-linked first, as collection requests while the account is below `COLLECT_LIMIT`
  statistics-only sources. A queued channel is only joined when it has at least
  `COLLECT_MIN_SUBSCRIBERS` subscribers.
- **Engagement sampler** (every 2 h): the 24-hour reading of every post of the last day in the
  account's joined sources.
- **History backfill**: reads each joined source back to its first post (`BACKFILL_DAYS`
  bounds the depth), 500 posts per visit and channel, round robin. It resumes from
  `mn_source_backfill` after a restart.
- **viz ingest** (optional, `VIZ_*`): the photo or video of every new post (and of each album
  part) goes to viz's `POST /api/ingest` once the post is stored, so it can be found in viz's
  `newsmix` collection. Stickers, GIFs and files are skipped. One background worker downloads at
  most `VIZ_PER_MINUTE` media and retries failed uploads twice; when its queue is full, media is
  dropped instead of slowing the listener.
- **`/chats`** in the log group: an admin gets a JSON file with every chat of the account.
- **Heartbeat**: if Telegram stops answering, the process exits so the service manager restarts
  it. Errors go to the log and, at most one every 10 s, to the log group topic. A single failure
  never stops the process. A flood wait is slept out and the call is retried once.

The tables and columns are the same as in the Python collector. The DDL is idempotent
(`CREATE … IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`), so both versions can share a database.

## Configuration

| Variable                                | Default          | Meaning                                                                         |
| --------------------------------------- | ---------------- | ------------------------------------------------------------------------------- |
| `DATABASE_URL`                          | required         | Postgres with the Newsmix schema                                                |
| `COLLECTOR_ACCOUNT`                     | required         | `accounts.name` or `accounts.api_id`. The API hash and phone come from the row  |
| `COLLECTOR_SESSION_DIR`                 | `sessions`       | holds `collector_<name>.grammers.session`                                       |
| `COLLECTOR_SESSION`                     |                  | explicit session file path, overrides the directory                             |
| `BACKUP_CHANNEL_ID`                     | `-1001861018052` | channel that receives the forwards                                              |
| `LOG_GROUP_ID` / `THREAD_ID`            | Newsmix defaults | error reports and `/chats`                                                      |
| `ADMIN_TELEGRAM_IDS`                    |                  | comma-separated user ids allowed to use `/chats`                                |
| `COLLECTOR_CATCH_UP`                    | `1`              | replay updates missed while the process was down                                |
| `CRAWL_OFF`                             | `0`              | `1` disables the daily crawl                                                    |
| `CRAWL_INTERVAL_HOURS`                  | `24`             | time between crawl runs                                                         |
| `BACKFILL_OFF`                          | `0`              | `1` disables the history backfill                                               |
| `BACKFILL_DAYS`                         | `0`              | how far back the backfill reads; `0` reads the whole history                    |
| `COLLECT_LIMIT`                         | `100`            | statistics-only sources one account joins for linked channels; `0` turns it off |
| `COLLECT_MIN_SUBSCRIBERS`               | `30000`          | a linked channel is only collected when it has at least this many subscribers   |
| `COLLECTOR_CRAWL_UNASSIGNED`            | `0`              | **one instance only**: also crawl sources with no running account               |
| `COLLECTOR_CHANNEL_STATS`               | `0`              | **one instance only**: hourly channel stats to the data API                     |
| `MN_DATA_API_URL` / `MN_DATA_API_TOKEN` |                  | data API for the channel stats                                                  |
| `COLLECTOR_PROCESSOR`                   | `0`              | `1` runs the processor loop here; turn the Python processor off then            |
| `GIVEAWAY_DESTINATION`                  |                  | where giveaways are forwarded; unset disables that handling                     |
| `ROUTE_MODELS`                          | free models      | OpenRouter models tried for region routing, comma separated                     |
| `OPENROUTER_API_KEY`                    |                  | key for routing; unset keeps every source's destination                         |
| `STATS_CHANNELS`                        | built-in list    | comma-separated usernames for the channel stats                                 |
| `VIZ_API_URL` / `VIZ_API_KEY`           |                  | viz API base URL and an `x-api-key` it accepts; viz ingest is off without them  |
| `VIZ_INGEST`                            | auto             | `0` turns viz ingest off, `1` requires URL and key; auto: on when both are set  |
| `VIZ_COLLECTION`                        | `newsmix`        | viz collection the media is recorded in                                         |
| `VIZ_MAX_BYTES`                         | `20971520`       | photos and videos above this size are skipped                                   |
| `VIZ_PER_MINUTE`                        | `20`             | media downloads per minute at most                                              |
| `VIZ_QUEUE`                             | `200`            | media waiting for upload; more are dropped                                      |
| `RUST_LOG`                              | `info`           | log level                                                                       |

The Python collector ran every account in one process, so a few jobs ran once globally. Here they
are opt-in. Set `COLLECTOR_CHANNEL_STATS=1`, and `COLLECTOR_CRAWL_UNASSIGNED=1` if some sources
have no `api_id` or an account that no instance runs, on exactly one instance.

## Sessions

Each instance needs a logged-in grammers session file. There are two ways to get one.

**Import the existing Pyrogram session.** No login code is needed and the account stays logged in:

```sh
mn-collector import-pyrogram path/to/<account>.session sessions/collector_<name>.grammers.session
```

This copies the home datacenter, its authorization key and the cached peers with their access
hashes. The Pyrogram file is only read. The command refuses to overwrite an existing target.

Stop the Python collector before you start the Rust instance on the imported session. Two clients
must not use the same authorization key at the same time. When they do, Telegram can revoke the
key, and the account then has to log in again.

**Log in interactively:**

```sh
COLLECTOR_ACCOUNT=<name> DATABASE_URL=… mn-collector login
```

The command asks for the login code and, if 2FA is on, for the password (or reads it from
`PASSWORD`). Without a terminal, for example inside a container, set `TG_CODE_FILE=/sessions/code`
and write the code (then the password) into that file. After the login, the command loads the
dialogs once so that the session caches every peer.

## Running

Build the image with `docker/Dockerfile` and `BIN=mn-collector`. CI publishes it as `mn-collector`.
`quadlets/images/mn-collector@.container` is a systemd template whose instance name is the account,
for example `mn-collector@main`. It reads shared settings from an env file and mounts the session
directory at `/sessions`. Put one-instance settings in a drop-in for that instance.

Locally:

```sh
COLLECTOR_ACCOUNT=<name> DATABASE_URL=postgres://… cargo run -p mn-collector
```

## Cutover from the Python collector

1. Deploy the image and the quadlet template, but do not start any instance yet.
2. Stop the Python collector. From now on no client may use the Pyrogram sessions.
3. For each collecting account, run `mn-collector import-pyrogram` on its Pyrogram session file into
   the session directory as `collector_<name>.grammers.session`. If a session cannot be imported,
   use `mn-collector login` instead.
4. Choose one account for the global jobs. Give its instance `COLLECTOR_CHANNEL_STATS=1` and, if
   needed, `COLLECTOR_CRAWL_UNASSIGNED=1`.
5. Start `mn-collector@<name>` for each account. Check the `collector started` log line (sources
   and dialogs > 0), then check that new posts arrive in the backup channel and in `posts`.
   `mn_collector_status.updated_at` should advance within 2 minutes.
6. Keep the Python collector and its sessions until the Rust instances have run cleanly for a few
   days. To roll back, stop every `mn-collector@` instance first, then start the Python collector.
