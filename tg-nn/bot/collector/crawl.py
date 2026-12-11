"""Daily crawl of every Newsmix source: profile, activity and links to other channels.

For each row in `sources`, one collector account reads the channel's public
profile and its recent history, then stores:

- `mn_source_profiles`: title, username, description, member count, posts per
  day, the share of forwarded posts and the time of the last post.
- `mn_source_posts_daily`: posts and forwards per day for the last DAYS days.
- `mn_source_links`: which channels a source forwards from or links to
  (t.me links and @mentions of tracked sources). These edges feed the Newsmix
  network and citation figures.

Empty `display_name`, `username` and `description` fields in `sources` are
filled from the profile; values set by editors are never overwritten.

Before each run, every broadcast channel a collector account is in but that is
not in `sources` yet is added as an inactive source of that account. Inactive
sources are crawled (stats, network) but never forwarded into the Newsmix feeds;
editors activate them.

Runs inside the collector, first a few minutes after start and then once a day.
`CRAWL_INTERVAL_HOURS` changes the interval, `CRAWL_OFF=1` disables it.
"""

import asyncio
import logging
import os
import re
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone

from pyrogram import Client, utils
from pyrogram.errors import ChannelInvalid, FloodWait, PeerIdInvalid

from bot.chat_dump import _chat_entry, _dialogs
from bot.db import DBPool
from bot.forwarding import forwarded_chat
from bot.collector.engagement import ensure_schema as engagement_schema, reading, store_latest, store_subscribers
from bot.collector.status import record_run

DAYS = 30  # history window per channel
HISTORY_LIMIT = 400  # at most this many posts per channel and run
PAUSE = 3  # seconds between channels, to stay well inside flood limits
FIRST_RUN_DELAY = 300
RECRAWL_AFTER = 20 * 3600  # seconds; channels crawled more recently are skipped

SCHEMA = """
CREATE TABLE IF NOT EXISTS mn_source_profiles (
    channel_id BIGINT PRIMARY KEY,
    title TEXT,
    username TEXT,
    description TEXT,
    subscribers INT,
    posts_per_day REAL,
    forward_share REAL,
    last_post_at BIGINT,
    crawled_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS mn_source_links (
    from_channel_id BIGINT NOT NULL,
    to_channel_id BIGINT NOT NULL,
    to_username TEXT,
    to_title TEXT,
    forwards INT NOT NULL DEFAULT 0,
    mentions INT NOT NULL DEFAULT 0,
    last_seen BIGINT,
    PRIMARY KEY (from_channel_id, to_channel_id)
);
CREATE INDEX IF NOT EXISTS mn_source_links_to ON mn_source_links (to_channel_id);
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS verified BOOLEAN;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS scam BOOLEAN;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS fake BOOLEAN;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS created_at BIGINT;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS invite_link TEXT;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS invite_fetched_at BIGINT;
CREATE TABLE IF NOT EXISTS mn_source_posts_daily (
    channel_id BIGINT NOT NULL,
    day DATE NOT NULL,
    posts INT NOT NULL,
    forwards INT NOT NULL,
    PRIMARY KEY (channel_id, day)
);
"""

LINK = re.compile(r"(?:https?://)?t\.me/(?:s/)?([A-Za-z][A-Za-z0-9_]{3,31})", re.IGNORECASE)
MENTION = re.compile(r"(?<![\w@])@([A-Za-z][A-Za-z0-9_]{3,31})")


def utc(moment: datetime) -> datetime:
    return moment.replace(tzinfo=timezone.utc) if moment.tzinfo is None else moment


INVITE = re.compile(r"(?:t\.me|telegram\.me|telegram\.dog)/(?:\+|joinchat/)([A-Za-z0-9_-]{10,40})")
INVITE_RECHECK = 7 * 86400


def invite_hashes(text: str) -> list[str]:
    """Invite link hashes (t.me/+HASH or t.me/joinchat/HASH) in a text. Pure."""
    return INVITE.findall(text or "")


def message_invites(message) -> list[str]:
    """Invite hashes in a post's text and in its hidden text links."""
    found = invite_hashes(str(message.text or message.caption or ""))
    for entity in (message.entities or []) + (message.caption_entities or []):
        if getattr(entity, "url", None):
            found += invite_hashes(entity.url)
    return found


def mentioned_usernames(text: str) -> set[str]:
    """Lower-cased channel usernames referenced by t.me links or @mentions."""
    return {name.lower() for name in LINK.findall(text) + MENTION.findall(text)}


def summarise(posts: list[dict], now: datetime, days: int = DAYS) -> dict:
    """Posts per day, forward share and last post time from crawled posts.

    Each post is {"at": datetime, "forward": bool}. Albums are counted once by the
    caller. Pure, so it is easy to test."""
    if not posts:
        return {"posts_per_day": 0.0, "forward_share": None, "last_post_at": None, "daily": {}}
    window = [post for post in posts if (now - post["at"]).days < days]
    daily: dict = defaultdict(lambda: [0, 0])
    for post in window:
        day = post["at"].date()
        daily[day][0] += 1
        daily[day][1] += int(post["forward"])
    span = max(1.0, min(days, (now - min(post["at"] for post in window)).total_seconds() / 86400)) if window else days
    return {
        "posts_per_day": round(len(window) / span, 2),
        "forward_share": round(sum(post["forward"] for post in posts) / len(posts), 3),
        "last_post_at": int(max(post["at"] for post in posts).timestamp()),
        "daily": {day: tuple(counts) for day, counts in daily.items()},
    }


async def crawl_channel(client: Client, ref: int | str, tracked: dict[str, int], now: datetime) -> dict:
    chat = await client.get_chat(ref)
    posts, forwards, mentions, readings, invites = [], Counter(), Counter(), [], Counter()
    titles: dict[int, tuple[str | None, str | None]] = {}
    seen_albums = set()
    async for message in client.get_chat_history(chat.id, limit=HISTORY_LIMIT):
        if message.service:
            continue
        at = utc(message.date)
        if (now - at).days >= DAYS and posts:
            break
        if message.media_group_id:
            if message.media_group_id in seen_albums:
                continue
            seen_albums.add(message.media_group_id)
        item = reading(message)
        if item:
            readings.append(item)
        origin = forwarded_chat(message)
        posts.append({"at": at, "forward": origin is not None})
        if origin is not None and origin.id != chat.id:
            forwards[origin.id] += 1
            titles[origin.id] = (origin.username, origin.title)
        invites.update(message_invites(message))
        text = message.text or message.caption or ""
        for name in mentioned_usernames(str(text)):
            target = tracked.get(name)
            if target and target != chat.id:
                mentions[target] += 1
                titles.setdefault(target, (name, None))
    return {
        "chat": chat,
        "summary": summarise(posts, now),
        "forwards": forwards,
        "mentions": mentions,
        "titles": titles,
        "readings": readings,
        "invites": invites,
    }


async def crawl_by_refs(client: Client, refs: list, tracked: dict[str, int], now: datetime) -> dict:
    for ref in refs[:-1]:
        try:
            return await crawl_channel(client, ref, tracked, now)
        except (KeyError, ValueError, PeerIdInvalid, ChannelInvalid):
            continue
    return await crawl_channel(client, refs[-1], tracked, now)


def same_channel(found_id: int, source_id: int) -> bool:
    """Whether a crawled chat is the source itself. Pure."""
    return found_id == source_id


def badges(chat) -> tuple[bool, bool, bool]:
    """Telegram's verified, scam and fake marks of a chat. Pure."""
    status = getattr(chat, "verification_status", None)
    return (bool(getattr(status, "is_verified", False)), bool(getattr(status, "is_scam", False)),
            bool(getattr(status, "is_fake", False)))


async def first_post_at(client: Client, chat_id: int) -> int | None:
    """When a channel started: the date of its first message that still exists
    (message 1 is the "channel created" service message unless it was deleted)."""
    messages = await client.get_messages(chat_id, list(range(1, 21)))
    dates = [int(utc(m.date).timestamp()) for m in messages if m and not m.empty and m.date]
    return min(dates) if dates else None


async def store_created(client: Client, source_id: int) -> None:
    """Fill a profile's creation date once."""
    async with DBPool.connection() as conn:
        known = await conn.fetchval(
            "SELECT created_at FROM mn_source_profiles WHERE channel_id = $1", source_id)
    if known is not None:
        return
    created = await first_post_at(client, source_id)
    if created is not None:
        async with DBPool.connection() as conn:
            await conn.execute("UPDATE mn_source_profiles SET created_at = $2 WHERE channel_id = $1",
                               source_id, created)


async def store_invite(client: Client, source_id: int, chat, invites: Counter) -> None:
    """For a private channel, keep an invite link that leads to it: Telegram's own
    (when the account may see it) or the one the channel posts most, checked by
    opening it. Rechecked weekly."""
    async with DBPool.connection() as conn:
        fetched = await conn.fetchval(
            "SELECT invite_fetched_at FROM mn_source_profiles WHERE channel_id = $1", source_id)
    if fetched and time.time() - fetched < INVITE_RECHECK:
        return
    link = chat.invite_link
    if not link:
        for invite, _ in invites.most_common(3):
            candidate = f"https://t.me/+{invite}"
            try:
                found = await client.get_chat(candidate)
            except FloodWait:
                raise
            except Exception:
                continue
            # A member gets the chat itself, anyone else a preview with its title.
            if getattr(found, "id", None) == source_id or (
                    getattr(found, "id", None) is None and getattr(found, "title", None) == chat.title):
                link = candidate
                break
            await asyncio.sleep(2)
    async with DBPool.connection() as conn:
        await conn.execute(
            """UPDATE mn_source_profiles SET invite_link = COALESCE($2, invite_link), invite_fetched_at = $3
               WHERE channel_id = $1""", source_id, link, int(time.time()))


async def forget(source_id: int) -> None:
    """Drop a source's crawled profile, daily counts and links (they may belong to another channel)."""
    async with DBPool.connection() as conn:
        async with conn.transaction():
            await conn.execute("DELETE FROM mn_source_profiles WHERE channel_id = $1", source_id)
            await conn.execute("DELETE FROM mn_source_posts_daily WHERE channel_id = $1", source_id)
            await conn.execute("DELETE FROM mn_source_links WHERE from_channel_id = $1", source_id)


async def store(result: dict, source_id: int, now: datetime) -> None:
    chat, summary = result["chat"], result["summary"]
    verified, scam, fake = badges(chat)
    stamp = int(now.timestamp())
    async with DBPool.connection() as conn:
        async with conn.transaction():
            await conn.execute(
                """INSERT INTO mn_source_profiles (channel_id, title, username, description, subscribers,
                       posts_per_day, forward_share, last_post_at, crawled_at, verified, scam, fake)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                   ON CONFLICT (channel_id) DO UPDATE SET title = $2, username = $3, description = $4,
                       subscribers = $5, posts_per_day = $6, forward_share = $7, last_post_at = $8, crawled_at = $9,
                       verified = $10, scam = $11, fake = $12""",
                source_id, chat.title, chat.username, chat.description, chat.members_count,
                summary["posts_per_day"], summary["forward_share"], summary["last_post_at"], stamp,
                verified, scam, fake,
            )
            if chat.username:
                # Renamed channels: later lookups by username must find this channel, not a newcomer.
                await conn.execute(
                    "UPDATE sources SET username = $2 WHERE channel_id = $1 AND username IS DISTINCT FROM $2",
                    source_id, chat.username)
            for day, (count, forwarded) in summary["daily"].items():
                await conn.execute(
                    """INSERT INTO mn_source_posts_daily (channel_id, day, posts, forwards) VALUES ($1, $2, $3, $4)
                       ON CONFLICT (channel_id, day) DO UPDATE SET posts = $3, forwards = $4""",
                    source_id, day, count, forwarded,
                )
            # Links describe the current window, so replace this source's edges.
            await conn.execute("DELETE FROM mn_source_links WHERE from_channel_id = $1", source_id)
            targets = set(result["forwards"]) | set(result["mentions"])
            for target in targets:
                username, title = result["titles"].get(target, (None, None))
                await conn.execute(
                    """INSERT INTO mn_source_links (from_channel_id, to_channel_id, to_username, to_title,
                           forwards, mentions, last_seen) VALUES ($1, $2, $3, $4, $5, $6, $7)""",
                    source_id, target, username, title,
                    result["forwards"].get(target, 0), result["mentions"].get(target, 0), stamp,
                )
            # Fill gaps only; editors' values stay.
            await conn.execute(
                """UPDATE sources SET display_name = COALESCE(NULLIF(display_name, ''), $2),
                       username = COALESCE(NULLIF(username, ''), $3),
                       description = COALESCE(NULLIF(description, ''), $4)
                   WHERE channel_id = $1""",
                source_id, (chat.title or "")[:128] or None, chat.username, chat.description,
            )
    await store_latest(source_id, result.get("readings", []), stamp)
    await store_subscribers(source_id, chat.members_count)


def new_channels(entries: list[dict], known: set[int]) -> list[dict]:
    """Joined broadcast channels from a dialog dump that are not sources yet. Pure."""
    return [
        entry for entry in entries
        if entry.get("type") == "channel" and not entry.get("left") and entry["id"] not in known
    ]


async def discover_sources(clients: dict[int, Client]) -> int:
    """Add every channel the collector accounts are in as an inactive source."""
    async with DBPool.connection() as conn:
        known = {row["channel_id"] for row in await conn.fetch("SELECT channel_id FROM sources")}
    added = 0
    for api_id, client in clients.items():
        try:
            users, chats, dialogs = await _dialogs(client)
        except Exception as e:
            logging.warning(f"Source discovery failed for {client.name}: {e}")
            continue
        entries = [_chat_entry(utils.get_peer_id(d.peer), users, chats) for d in dialogs]
        fresh = new_channels(entries, known)
        async with DBPool.connection() as conn:
            for entry in fresh:
                await conn.execute(
                    """INSERT INTO sources (channel_id, channel_name, display_name, username, api_id, is_active)
                       VALUES ($1, $2, $2, $3, $4, FALSE) ON CONFLICT (channel_id) DO NOTHING""",
                    entry["id"], (entry.get("title") or str(entry["id"]))[:128], entry.get("username"), api_id,
                )
                known.add(entry["id"])
        added += len(fresh)
    return added


async def crawl_once(clients: dict[int, Client], fallback: Client) -> tuple[int, list[str]]:
    async with DBPool.connection() as conn:
        await conn.execute(SCHEMA)
    await engagement_schema()
    added = await discover_sources(clients)
    crawl_once.added = added
    if added:
        logging.info(f"Source crawl: added {added} channels from the collector accounts as inactive sources")
    async with DBPool.connection() as conn:
        rows = await conn.fetch(
            """SELECT s.channel_id, s.username, s.api_id, p.crawled_at FROM sources s
               LEFT JOIN mn_source_profiles p ON p.channel_id = s.channel_id
               ORDER BY s.is_active DESC, s.channel_id""")
    tracked = {row["username"].lower(): row["channel_id"] for row in rows if row["username"]}
    # A restart does not crawl channels again that a recent run already covered.
    fresh = time.time() - RECRAWL_AFTER
    rows = [row for row in rows if not row["crawled_at"] or row["crawled_at"] < fresh]
    done, failed = 0, []
    for row in rows:
        client = clients.get(row["api_id"], fallback)
        # The id works without an API lookup for channels the account has joined;
        # otherwise fall back to the username (those lookups are rate limited hard).
        refs = [row["channel_id"]] + ([row["username"]] if row["username"] else [])
        ref = row["username"] or row["channel_id"]
        now = datetime.now(timezone.utc)
        for attempt in range(2):
            try:
                result = await crawl_by_refs(client, refs, tracked, now)
                if not same_channel(result["chat"].id, row["channel_id"]):
                    # The stored username now belongs to another channel; never file its
                    # profile under this source.
                    failed.append(f"{ref}: username now points to {result['chat'].id}")
                    await forget(row["channel_id"])
                    break
                await store(result, row["channel_id"], now)
                try:
                    await store_created(client, row["channel_id"])
                    if not result["chat"].username:
                        await store_invite(client, row["channel_id"], result["chat"], result["invites"])
                except FloodWait:
                    raise
                except Exception as e:
                    logging.debug(f"Creation date of {ref} failed: {e}")
                done += 1
                break
            except FloodWait as wait:
                if attempt:
                    failed.append(f"{ref}: flood wait")
                    break
                await asyncio.sleep(int(wait.value) + 5)
            except Exception as e:
                failed.append(f"{ref}: {type(e).__name__}: {e}")
                break
        await asyncio.sleep(PAUSE)
    return done, failed


async def crawl_loop(clients: dict[int, Client], fallback: Client) -> None:
    """Crawl once a day, forever; one bad run never stops the next."""
    if os.getenv("CRAWL_OFF") == "1":
        logging.info("Source crawl off: CRAWL_OFF=1")
        return
    interval = float(os.getenv("CRAWL_INTERVAL_HOURS", "24")) * 3600
    await asyncio.sleep(FIRST_RUN_DELAY)
    while True:
        started, wall = time.monotonic(), int(time.time())
        try:
            done, failed = await crawl_once(clients, fallback)
            try:
                await record_run("crawl", wall, done, len(failed),
                                 getattr(crawl_once, "added", 0))
            except Exception as e:
                logging.warning(f"Recording the crawl run failed: {e}")
            logging.info(f"Source crawl: {done} channels, {len(failed)} failed in {time.monotonic() - started:.0f}s")
            for line in failed[:10]:
                logging.warning(f"Source crawl failed - {line}")
        except Exception as e:
            logging.error(f"Source crawl run failed: {e}")
        await asyncio.sleep(max(3600, interval - (time.monotonic() - started)))
