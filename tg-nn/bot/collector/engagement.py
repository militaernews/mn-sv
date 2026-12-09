"""Post engagement for the Newsmix channel statistics: views, reactions and forwards.

Figures (all in percent, per channel and day of publication):

- ERR: average views of a post / subscribers. Uses the latest view count, which
  the daily crawl refreshes for posts of the last 30 days.
- ERR24: average views a post had 24 hours after publication / subscribers. The
  sampler below reads every channel's posts of the last day every
  SAMPLE_INTERVAL and keeps, per post, the reading closest to 24 hours of age.
- ER: (reactions + forwards) / views, the share of readers who interacted.

Tables:

- `mn_post_engagement`: one row per post, latest and 24-hour readings.
- `mn_source_subscribers_daily`: subscriber count per channel and day, so ERR
  can be divided by the audience a channel had at the time.
- `mn_post_text`: the first TEXT_LIMIT characters of each post's text or caption,
  for the topic and language analysis (`language` and `topics` are filled there).
"""

import asyncio
import logging
import time
from datetime import datetime, timezone

from pyrogram import Client
from pyrogram.errors import FloodWait

from bot.db import DBPool

SAMPLE_INTERVAL = 2 * 3600
# A post read between these ages counts as its 24-hour reading. The window is
# as wide as the interval, so every post is read once inside it.
WINDOW = (23 * 3600, 25 * 3600)
FIRST_RUN_DELAY = 120
TEXT_LIMIT = 1000

SCHEMA = """
CREATE TABLE IF NOT EXISTS mn_post_engagement (
    channel_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    posted_at BIGINT NOT NULL,
    views INT,
    reactions INT,
    forwards INT,
    updated_at BIGINT,
    views_24h INT,
    reactions_24h INT,
    forwards_24h INT,
    age_24h INT,
    PRIMARY KEY (channel_id, message_id)
);
CREATE INDEX IF NOT EXISTS mn_post_engagement_time ON mn_post_engagement (channel_id, posted_at);
ALTER TABLE mn_post_engagement ADD COLUMN IF NOT EXISTS is_forward BOOLEAN;
ALTER TABLE mn_post_engagement ADD COLUMN IF NOT EXISTS media_type TEXT;
CREATE TABLE IF NOT EXISTS mn_post_text (
    channel_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    posted_at BIGINT NOT NULL,
    text TEXT NOT NULL,
    language TEXT,
    topics TEXT[],
    PRIMARY KEY (channel_id, message_id)
);
CREATE INDEX IF NOT EXISTS mn_post_text_time ON mn_post_text (channel_id, posted_at);
CREATE TABLE IF NOT EXISTS mn_source_subscribers_daily (
    channel_id BIGINT NOT NULL,
    day DATE NOT NULL,
    subscribers INT NOT NULL,
    PRIMARY KEY (channel_id, day)
);
"""


async def ensure_schema() -> None:
    async with DBPool.connection() as conn:
        await conn.execute(SCHEMA)


def media_kind(message) -> str:
    """What a post carries, for the history chart: image, video or text."""
    if message.photo or message.sticker:
        return "image"
    if message.video or message.video_note or message.animation:
        return "video"
    document = getattr(message, "document", None)
    mime = str(getattr(document, "mime_type", "") or "") if document else ""
    if mime.startswith("video/"):
        return "video"
    if mime.startswith("image/"):
        return "image"
    return "text"


def reading(message) -> dict | None:
    """Views, reactions and forwards of a channel post, or None without a view count. Pure."""
    if message.service or message.views is None:
        return None
    reactions = getattr(message.reactions, "reactions", None) or []
    text = message.text or message.caption or ""
    return {
        "forward": message.forward_from_chat is not None or message.forward_date is not None,
        "media": media_kind(message),
        "text": str(text)[:TEXT_LIMIT],
        "message_id": message.id,
        "posted_at": int(message.date.replace(tzinfo=message.date.tzinfo or timezone.utc).timestamp()),
        "views": int(message.views or 0),
        "reactions": sum(int(r.count or 0) for r in reactions),
        "forwards": int(message.forwards or 0),
    }


def in_window(posted_at: int, now: int) -> bool:
    return WINDOW[0] <= now - posted_at < WINDOW[1]


async def store_latest(channel_id: int, readings: list[dict], now: int) -> None:
    """Latest readings (daily crawl and history backfill), with the post's text."""
    if not readings:
        return
    async with DBPool.connection() as conn:
        await conn.executemany(
            """INSERT INTO mn_post_engagement (channel_id, message_id, posted_at, views, reactions, forwards,
                   updated_at, is_forward, media_type)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
               ON CONFLICT (channel_id, message_id) DO UPDATE SET views = $4, reactions = $5, forwards = $6,
                   updated_at = $7, is_forward = $8,
                   media_type = coalesce(excluded.media_type, mn_post_engagement.media_type)""",
            [(channel_id, r["message_id"], r["posted_at"], r["views"], r["reactions"], r["forwards"], now,
              r.get("forward"), r.get("media")) for r in readings],
        )
        await conn.executemany(
            """INSERT INTO mn_post_text (channel_id, message_id, posted_at, text) VALUES ($1, $2, $3, $4)
               ON CONFLICT (channel_id, message_id) DO NOTHING""",
            [(channel_id, r["message_id"], r["posted_at"], r["text"]) for r in readings if r.get("text")],
        )


async def store_24h(channel_id: int, readings: list[dict], now: int) -> None:
    """24-hour readings; a reading closer to 24 hours replaces an earlier one."""
    if not readings:
        return
    async with DBPool.connection() as conn:
        await conn.executemany(
            """INSERT INTO mn_post_engagement (channel_id, message_id, posted_at, views, reactions, forwards,
                   updated_at, views_24h, reactions_24h, forwards_24h, age_24h, media_type)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $4, $5, $6, $8, $9)
               ON CONFLICT (channel_id, message_id) DO UPDATE SET
                   views = $4, reactions = $5, forwards = $6, updated_at = $7,
                   views_24h = $4, reactions_24h = $5, forwards_24h = $6, age_24h = $8,
                   media_type = coalesce(excluded.media_type, mn_post_engagement.media_type)
               WHERE mn_post_engagement.age_24h IS NULL
                  OR abs($8 - 86400) < abs(mn_post_engagement.age_24h - 86400)""",
            [(channel_id, r["message_id"], r["posted_at"], r["views"], r["reactions"], r["forwards"], now,
              now - r["posted_at"], r.get("media")) for r in readings],
        )


async def store_subscribers(channel_id: int, subscribers: int | None) -> None:
    if subscribers is None:
        return
    async with DBPool.connection() as conn:
        await conn.execute(
            """INSERT INTO mn_source_subscribers_daily (channel_id, day, subscribers) VALUES ($1, $2, $3)
               ON CONFLICT (channel_id, day) DO UPDATE SET subscribers = $3""",
            channel_id, datetime.now(timezone.utc).date(), subscribers,
        )


async def sample_channel(client: Client, channel_id: int) -> int:
    """Store 24-hour readings of one channel's posts; returns how many."""
    now = int(time.time())
    found, albums = [], set()
    async for message in client.get_chat_history(channel_id, limit=100):
        posted = int(message.date.replace(tzinfo=message.date.tzinfo or timezone.utc).timestamp())
        if now - posted >= WINDOW[1]:
            break
        if message.media_group_id:
            if message.media_group_id in albums:
                continue
            albums.add(message.media_group_id)
        item = reading(message)
        if item and in_window(item["posted_at"], now):
            found.append(item)
    await store_24h(channel_id, found, now)
    return len(found)


async def sample_once(clients: dict[int, Client], joined: dict[int, set[int]]) -> tuple[int, int]:
    """One pass over every source an account has joined. Uses channel ids only,
    so no username lookups (those are rate limited hard)."""
    async with DBPool.connection() as conn:
        rows = await conn.fetch("SELECT channel_id, api_id FROM sources ORDER BY channel_id")
    plan = [(row["channel_id"], clients[row["api_id"]]) for row in rows
            if row["api_id"] in clients and row["channel_id"] in joined.get(row["api_id"], set())]
    if not plan:
        return 0, 0
    pause = max(1.0, min(6.0, SAMPLE_INTERVAL * 0.5 / len(plan)))
    channels = posts = 0
    for channel_id, client in plan:
        try:
            posts += await sample_channel(client, channel_id)
            channels += 1
        except FloodWait as wait:
            await asyncio.sleep(int(wait.value) + 5)
        except Exception as e:
            logging.debug(f"Engagement sample of {channel_id} failed: {e}")
        await asyncio.sleep(pause)
    return channels, posts


async def joined_channels(client: Client) -> set[int]:
    ids = set()
    async for dialog in client.get_dialogs():
        chat = dialog.chat
        if chat and str(getattr(chat.type, "value", chat.type)) == "channel":
            ids.add(chat.id)
    return ids


async def sample_loop(clients: dict[int, Client]) -> None:
    """Sample 24-hour readings forever; one failure never stops the loop."""
    try:
        await ensure_schema()
    except Exception as e:
        logging.error(f"Engagement schema failed: {e}")
        return
    await asyncio.sleep(FIRST_RUN_DELAY)
    joined: dict[int, set[int]] = {}
    refreshed = 0.0
    while True:
        started = time.monotonic()
        if time.monotonic() - refreshed > 6 * 3600 or not joined:
            for api_id, client in clients.items():
                try:
                    joined[api_id] = await joined_channels(client)
                except Exception as e:
                    logging.warning(f"Engagement: listing {client.name}'s channels failed: {e}")
            refreshed = time.monotonic()
        try:
            channels, posts = await sample_once(clients, joined)
            logging.info(f"Engagement: 24h readings of {posts} posts from {channels} channels "
                         f"in {time.monotonic() - started:.0f}s")
        except Exception as e:
            logging.error(f"Engagement sample run failed: {e}")
        await asyncio.sleep(max(300, SAMPLE_INTERVAL - (time.monotonic() - started)))
