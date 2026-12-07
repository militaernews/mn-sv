"""History backfill: read each source's older posts once, back to BACKFILL_DAYS.

The daily crawl only covers the last 30 days. This loop walks every source's
history backwards from the oldest post it has reached so far, BATCH posts per
visit and channel, round robin so all channels advance together, and stores
each post with `engagement.store_latest` (views, reactions, forwards, forward
flag and text). Progress lives in `mn_source_backfill`, so a restart resumes.

Runs only for channels the account has joined (by id, no username lookups) and
slowly (PAUSE between pages of 100), next to the live collector.
`BACKFILL_DAYS` bounds the depth in days (default 0: every source is read
back to its first post), `BACKFILL_OFF=1` disables it.
"""

import asyncio
import logging
import os
import time
from datetime import timezone

from pyrogram import Client
from pyrogram.errors import FloodWait

from bot.collector.engagement import ensure_schema, joined_channels, reading, store_latest
from bot.db import DBPool

BATCH = 500  # posts per channel and visit
PAGE = 100  # Telegram returns history in pages of this size
PAUSE = 2.0  # seconds after each page
FIRST_RUN_DELAY = 600

SCHEMA = """
CREATE TABLE IF NOT EXISTS mn_source_backfill (
    channel_id BIGINT PRIMARY KEY,
    oldest_id BIGINT,
    oldest_at BIGINT,
    posts INT NOT NULL DEFAULT 0,
    done BOOLEAN NOT NULL DEFAULT FALSE,
    error TEXT,
    updated_at BIGINT NOT NULL
);
"""


def horizon(now: int, days: float) -> int:
    """Oldest post timestamp the backfill still reads. 0 or less days reads everything."""
    return 0 if days <= 0 else int(now - days * 86400)


def stops_at(posted_at: int, horizon: int) -> bool:
    """Whether a post is older than the backfill horizon. Pure."""
    return posted_at < horizon


async def backfill_channel(client: Client, channel_id: int, oldest_id: int | None, horizon: int) -> dict:
    """Read up to BATCH posts older than `oldest_id` (newest first). Returns the new state."""
    found, albums, seen = [], set(), 0
    last_id, last_at, done = oldest_id, None, False
    # offset_id=0 starts at the newest post; otherwise history continues below oldest_id.
    async for message in client.get_chat_history(channel_id, limit=BATCH, offset_id=oldest_id or 0):
        seen += 1
        posted = int(message.date.replace(tzinfo=message.date.tzinfo or timezone.utc).timestamp())
        last_id, last_at = message.id, posted
        if stops_at(posted, horizon):
            done = True
            break
        if message.media_group_id:
            if message.media_group_id in albums:
                continue
            albums.add(message.media_group_id)
        item = reading(message)
        if item:
            found.append(item)
        if seen % PAGE == 0:
            await asyncio.sleep(PAUSE)
    if seen < BATCH:
        done = True  # reached the start of the channel
    await store_latest(channel_id, found, int(time.time()))
    return {"oldest_id": last_id, "oldest_at": last_at, "posts": len(found), "done": done}


async def save_state(channel_id: int, state: dict | None, error: str | None = None) -> None:
    async with DBPool.connection() as conn:
        if state is None:
            await conn.execute(
                """INSERT INTO mn_source_backfill (channel_id, error, updated_at) VALUES ($1, $2, $3)
                   ON CONFLICT (channel_id) DO UPDATE SET error = $2, updated_at = $3""",
                channel_id, error, int(time.time()))
            return
        await conn.execute(
            """INSERT INTO mn_source_backfill (channel_id, oldest_id, oldest_at, posts, done, error, updated_at)
               VALUES ($1, $2, $3, $4, $5, NULL, $6)
               ON CONFLICT (channel_id) DO UPDATE SET
                   oldest_id = COALESCE($2, mn_source_backfill.oldest_id),
                   oldest_at = COALESCE($3, mn_source_backfill.oldest_at),
                   posts = mn_source_backfill.posts + $4, done = $5, error = NULL, updated_at = $6""",
            channel_id, state["oldest_id"], state["oldest_at"], state["posts"], state["done"], int(time.time()))


async def backfill_round(clients: dict[int, Client], joined: dict[int, set[int]], horizon: int) -> tuple[int, int]:
    """One visit to every unfinished channel. Returns (channels visited, posts stored)."""
    async with DBPool.connection() as conn:
        rows = await conn.fetch(
            """SELECT s.channel_id, s.api_id, b.oldest_id FROM sources s
               LEFT JOIN mn_source_backfill b ON b.channel_id = s.channel_id
               WHERE NOT COALESCE(b.done, FALSE)
               ORDER BY s.is_active DESC, s.channel_id""")
    visited = stored = 0
    for row in rows:
        client = clients.get(row["api_id"])
        if client is None or row["channel_id"] not in joined.get(row["api_id"], set()):
            continue
        try:
            state = await backfill_channel(client, row["channel_id"], row["oldest_id"], horizon)
            await save_state(row["channel_id"], state)
            visited += 1
            stored += state["posts"]
        except FloodWait as wait:
            logging.info(f"Backfill: flood wait {wait.value}s")
            await asyncio.sleep(int(wait.value) + 5)
        except Exception as e:
            await save_state(row["channel_id"], None, f"{type(e).__name__}: {e}"[:500])
        await asyncio.sleep(PAUSE)
    return visited, stored


async def backfill_loop(clients: dict[int, Client]) -> None:
    """Backfill until every joined source reaches the horizon, then check daily for new sources."""
    if os.getenv("BACKFILL_OFF") == "1":
        logging.info("History backfill off: BACKFILL_OFF=1")
        return
    days = float(os.getenv("BACKFILL_DAYS", "0"))
    # 0 or less reads every source back to its first post; a positive value
    # bounds the depth in days.
    depth = horizon(int(time.time()), days)
    try:
        await ensure_schema()
        async with DBPool.connection() as conn:
            await conn.execute(SCHEMA)
    except Exception as e:
        logging.error(f"Backfill schema failed: {e}")
        return
    await asyncio.sleep(FIRST_RUN_DELAY)
    joined: dict[int, set[int]] = {}
    refreshed = 0.0
    while True:
        if time.monotonic() - refreshed > 6 * 3600 or not joined:
            for api_id, client in clients.items():
                try:
                    joined[api_id] = await joined_channels(client)
                except Exception as e:
                    logging.warning(f"Backfill: listing {client.name}'s channels failed: {e}")
            refreshed = time.monotonic()
        started = time.monotonic()
        try:
            visited, stored = await backfill_round(clients, joined, depth)
            if visited:
                logging.info(f"Backfill: {stored} posts from {visited} channels in {time.monotonic() - started:.0f}s")
        except Exception as e:
            logging.error(f"Backfill round failed: {e}")
            visited = 0
        # Nothing left to read: look again tomorrow (new sources start their backfill then).
        await asyncio.sleep(60 if visited else 86400)
