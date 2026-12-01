<p align="center">
  <img src="brand/logo.png" alt="Newsmix logo" width="160" height="160">
</p>

# tg-nn: Newsmix

Newsmix follows news channels from all over the world, translates every report into German and sorts
it into channels by region and topic.

- `bot/collector/`: collector accounts follow the source channels and forward every new post, albums
  kept together, to a backup channel.
- `bot/processor/`: picks the posts up from there, strips promo lines and source bloat, translates
  them and routes each one to its regional or topic channel (an LLM picks the region).
- `brand/`: logo and social image, made with the
  [militaernews/tools](https://github.com/militaernews/tools) brand generator.

## Sources

The collector's source list lives in `tools/sources.json` and `tools/sources.yaml`; `tools/genjson.py`
turns them into SQL for the `sources` table. Production sources are stored in the production Postgres
database, whose connection string is set as `DATABASE_URL` in the git-ignored `.env` next to the
deployment — never commit connection strings or tokens. `compose.yaml` only provides a local Postgres
for development.

## Channel statistics

`bot/collector/channel_stats.py` runs inside the collector: once an hour one collector account reads
the subscriber count and recent view counts of the MilitärNews and Newsmix channels and posts them to
the site's data API (`POST /channel-stats`). It needs `MN_DATA_API_URL` and `MN_DATA_API_TOKEN` in the
`.env`; without them the job stays off. `STATS_CHANNELS` overrides the channel list.

## Logging

`LOG_LEVEL` (`DEBUG`, `INFO`, `WARNING`, `ERROR`) sets how much the collector and processor log.
The default is `INFO`.

## mix (Newsmix web app)

`mix/` is the Newsmix web app, moved here from `PXNX/mix-sv` with its full commit history (see
`HISTORY.md`). Its environment variables are listed in the root [`.env.example`](../.env.example);
keep real values in the deployment environment, not in Git.

## Brand sources

`brand/` holds the generated logo/social images plus the GIMP masters (`*.xcf`) and `nyxnews.csv`
from the original artwork. The PNG/SVG files are the web assets; the XCF files are masters.

## Citation network

The Newsmix web app (`mix/`) has a `/network` page: a bubble chart of channels where links mean one
channel mentioned another in a collected post. Bubble size follows a toggle (times cited, times
citing, post count, rating); click a bubble to open its channel page.

The data lives in two materialized views in the shared `nn` database, defined in
`backend/rust/sql/newsmix.sql`. Refresh them after new posts arrive:

```sh
REFRESH MATERIALIZED VIEW CONCURRENTLY citation_edges;
REFRESH MATERIALIZED VIEW CONCURRENTLY channel_stats;
```
