"""Collector account status, source assignment and post counts for the admin page.

Every STATUS_INTERVAL seconds, for each collector account:

- count its dialogs (channels, supergroups, groups) against Telegram's join limit,
- re-read the sources assigned to it (`sources.api_id`), so a source an admin
  moved to this account is monitored without a restart,
- join active assigned channels it is not in yet (public ones only, a few per
  run, always keeping MIN_FREE_SLOTS free),
- write one row to `mn_collector_status`.

`count_post` adds collected posts to `mn_collector_daily`.
"""

import asyncio
import logging
import time
from datetime import datetime, timezone

from pyrogram import Client, filters, utils
from pyrogram.errors import FloodWait

from bot.chat_dump import CHANNEL_LIMIT, MIN_FREE_SLOTS, _chat_entry, _dialogs
from bot.db import DBPool

STATUS_INTERVAL = 15 * 60
JOINS_PER_RUN = 5
FIRST_RUN_DELAY = 90

SCHEMA = """
-- Channels to collect that are known only by username; the status loop resolves
-- them to an id and adds them as statistics-only sources of that account.
CREATE TABLE IF NOT EXISTS mn_collect_requests (
    username TEXT PRIMARY KEY,
    api_id BIGINT NOT NULL,
    channel_id BIGINT,
    error TEXT,
    updated_at BIGINT
);
-- Channels collected for statistics only (not forwarded to a feed) are joined too.
ALTER TABLE sources ADD COLUMN IF NOT EXISTS collect BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS mn_collector_status (
    api_id BIGINT PRIMARY KEY,
    name TEXT,
    user_id BIGINT,
    username TEXT,
    premium BOOLEAN,
    channels INT,
    supergroups INT,
    groups INT,
    slot_limit INT,
    sources_assigned INT,
    sources_active INT,
    sources_missing INT,
    missing_sample TEXT,
    last_error TEXT,
    updated_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS mn_collector_daily (
    api_id BIGINT NOT NULL,
    day DATE NOT NULL,
    posts INT NOT NULL DEFAULT 0,
    PRIMARY KEY (api_id, day)
);
CREATE TABLE IF NOT EXISTS mn_collector_runs (
    kind TEXT NOT NULL,
    started_at BIGINT NOT NULL,
    finished_at BIGINT,
    done INT,
    failed INT,
    added INT,
    PRIMARY KEY (kind, started_at)
);
"""

_api_ids: dict[str, int] = {}  # client name -> api_id, for count_post


def register(client: Client, api_id: int) -> None:
    _api_ids[client.name] = api_id


async def ensure_schema() -> None:
    async with DBPool.connection() as conn:
        await conn.execute(SCHEMA)


async def count_post(client: Client) -> None:
    """Add one collected post to today's count for the client's account. Never raises."""
    api_id = _api_ids.get(client.name)
    if api_id is None:
        return
    try:
        async with DBPool.connection() as conn:
            await conn.execute(
                """INSERT INTO mn_collector_daily (api_id, day, posts) VALUES ($1, $2, 1)
                   ON CONFLICT (api_id, day) DO UPDATE SET posts = mn_collector_daily.posts + 1""",
                api_id, datetime.now(timezone.utc).date(),
            )
    except Exception as e:
        logging.debug(f"count_post failed: {e}")


async def record_run(kind: str, started: int, done: int, failed: int, added: int) -> None:
    async with DBPool.connection() as conn:
        await conn.execute(
            """INSERT INTO mn_collector_runs (kind, started_at, finished_at, done, failed, added)
               VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING""",
            kind, started, int(time.time()), done, failed, added,
        )


def plan(entries: list[dict], assigned: list[dict], premium: bool) -> dict:
    """Counts, missing channels and which of them to join now. Pure.

    `entries` come from the dialog dump, `assigned` are source rows
    ({channel_id, username, channel_name, is_active, collect}). Active sources are
    joined first, then the ones collected for statistics only."""
    joined = {e["id"] for e in entries if e.get("type") in ("channel", "supergroup") and not e.get("left")}
    count = lambda kind: sum(e.get("type") == kind and not e.get("left") for e in entries)
    limit = CHANNEL_LIMIT * 2 if premium else CHANNEL_LIMIT
    active = [row for row in assigned if row["is_active"]]
    wanted = active + [row for row in assigned if not row["is_active"] and row.get("collect")]
    missing = [row for row in wanted if row["channel_id"] not in joined]
    free = limit - len(joined) - MIN_FREE_SLOTS
    joinable = [row for row in missing if row.get("username")][: max(0, min(free, JOINS_PER_RUN))]
    return {
        "channels": count("channel"),
        "supergroups": count("supergroup"),
        "groups": count("group"),
        "slot_limit": limit,
        "active_ids": {row["channel_id"] for row in active},
        "missing": missing,
        "join": joinable,
    }


async def resolve_requests(client: Client, api_id: int) -> None:
    """Turn this account's pending username requests into statistics-only sources."""
    async with DBPool.connection() as conn:
        pending = await conn.fetch(
            "SELECT username FROM mn_collect_requests WHERE api_id = $1 AND channel_id IS NULL AND error IS NULL "
            "LIMIT $2", api_id, JOINS_PER_RUN)
    for row in pending:
        try:
            chat = await client.get_chat(row["username"])
            async with DBPool.connection() as conn:
                await conn.execute(
                    """INSERT INTO sources (channel_id, channel_name, display_name, username, api_id, is_active, collect)
                       VALUES ($1, $2, $2, $3, $4, FALSE, TRUE)
                       ON CONFLICT (channel_id) DO UPDATE SET collect = TRUE""",
                    chat.id, (chat.title or row["username"])[:128], chat.username, api_id)
                await conn.execute(
                    "UPDATE mn_collect_requests SET channel_id = $2, updated_at = $3 WHERE username = $1",
                    row["username"], chat.id, int(time.time()))
        except FloodWait:
            return
        except Exception as e:
            async with DBPool.connection() as conn:
                await conn.execute(
                    "UPDATE mn_collect_requests SET error = $2, updated_at = $3 WHERE username = $1",
                    row["username"], f"{type(e).__name__}: {e}"[:300], int(time.time()))
        await asyncio.sleep(5)


async def account_status(client: Client, api_id: int, name: str, chat_filter: filters.chat) -> None:
    error = None
    me = await client.get_me()
    await resolve_requests(client, api_id)
    users, chats, dialogs = await _dialogs(client)
    entries = [_chat_entry(utils.get_peer_id(d.peer), users, chats) for d in dialogs]
    async with DBPool.connection() as conn:
        assigned = [dict(row) for row in await conn.fetch(
            "SELECT channel_id, username, channel_name, is_active, collect FROM sources WHERE api_id = $1", api_id)]
    result = plan(entries, assigned, bool(me.is_premium))

    joined_now = set()
    for row in result["join"]:
        try:
            chat = await client.join_chat(row["username"])
            if chat.id != row["channel_id"]:
                # The username now belongs to another channel: leave it again.
                await client.leave_chat(chat.id)
                error = f"join @{row['username']}: username now points to another channel"
            else:
                joined_now.add(row["channel_id"])
                logging.info(f"{name} joined @{row['username']} (assigned source)")
        except FloodWait as wait:
            error = f"flood wait {wait.value}s while joining"
            break
        except Exception as e:
            error = f"join @{row['username']}: {type(e).__name__}: {e}"
        await asyncio.sleep(5)

    # Monitor exactly the active sources assigned to this account.
    chat_filter.clear()
    chat_filter.update(result["active_ids"])

    missing = [row for row in result["missing"] if row["channel_id"] not in joined_now]
    sample = ", ".join((row["username"] and f"@{row['username']}") or row["channel_name"] for row in missing[:10])
    async with DBPool.connection() as conn:
        await conn.execute(
            """INSERT INTO mn_collector_status (api_id, name, user_id, username, premium, channels, supergroups,
                   groups, slot_limit, sources_assigned, sources_active, sources_missing, missing_sample,
                   last_error, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
               ON CONFLICT (api_id) DO UPDATE SET name = $2, user_id = $3, username = $4, premium = $5,
                   channels = $6, supergroups = $7, groups = $8, slot_limit = $9, sources_assigned = $10,
                   sources_active = $11, sources_missing = $12, missing_sample = $13, last_error = $14,
                   updated_at = $15""",
            api_id, name, me.id, me.username, bool(me.is_premium),
            result["channels"] + len(joined_now), result["supergroups"], result["groups"], result["slot_limit"],
            len(assigned), len(result["active_ids"]), len(missing), sample or None, error, int(time.time()),
        )


async def status_loop(accounts: list[tuple[Client, int, str, filters.chat]], cache=None) -> None:
    """Refresh every account's status forever; one failure never stops the loop."""
    try:
        await ensure_schema()
    except Exception as e:
        logging.error(f"Collector status schema failed: {e}")
    await asyncio.sleep(FIRST_RUN_DELAY)
    while True:
        if cache is not None:
            try:
                # Activated or edited sources take effect without a restart.
                await cache.refresh()
            except Exception as e:
                logging.warning(f"Source cache refresh failed: {e}")
        for client, api_id, name, chat_filter in accounts:
            try:
                await account_status(client, api_id, name, chat_filter)
            except Exception as e:
                logging.warning(f"Collector status for {name} failed: {e}")
                try:
                    async with DBPool.connection() as conn:
                        await conn.execute(
                            "UPDATE mn_collector_status SET last_error = $2 WHERE api_id = $1",
                            api_id, f"{type(e).__name__}: {e}"[:500],
                        )
                except Exception:
                    pass
        await asyncio.sleep(STATUS_INTERVAL)
