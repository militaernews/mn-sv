"""Hourly channel statistics for the MilitärNews and Newsmix channels.

One collector account reads each public channel's subscriber count and the
view counts of its recent posts, and posts the figures to the site's data API
(`POST /channel-stats`), which keeps them as an hourly time series. The site
reads the latest sample instead of asking Telegram on every page view.

- `subscribers`: the channel's member count.
- `err`: average views of the last posts (at most POSTS_SAMPLE, skipping posts
  younger than a day whose views are still growing) per subscriber, in percent.
- `err24`: average views of the posts from the last 24 hours per subscriber,
  in percent (0 when nothing was posted).

Configured through the environment (keep the values in `.env`, not in Git):
`MN_DATA_API_URL` (base URL of the data API) and `MN_DATA_API_TOKEN`. Without
them the job logs once and stays off. `STATS_CHANNELS` overrides the default
channel list (comma-separated usernames).
"""

import asyncio
import logging
import os
from datetime import datetime, timedelta, timezone

import httpx
from pyrogram import Client

INTERVAL = 3600  # seconds between runs
POSTS_SAMPLE = 50  # recent posts read per channel
PAUSE = 2  # seconds between channels, to stay well inside flood limits

DEFAULT_CHANNELS = [
    "MilitaerNews", "MilitaryNewsEN", "MilitaryNewsTR", "MilitaryNewsFA", "MilitaryNewsRU",
    "MilitaryNewsBR", "MilitaryNewsES", "MilitaryNewsFR", "MilitaryNewsITA", "MilitaryNewsAR",
    "MilitaryNewsIDN", "MilitaerMemes", "newsmix_ukraine", "newsmix_kaukasus", "newsmix_afrika",
    "newsmix_israel", "newsmix_suedamerika", "newsmix_asien", "blog_itisinteresting",
    "FinanzPionier",
]


def channels() -> list[str]:
    raw = os.getenv("STATS_CHANNELS", "")
    names = [name.strip().lstrip("@") for name in raw.split(",") if name.strip()]
    return names or DEFAULT_CHANNELS


def percent(views: list[int], subscribers: int) -> float:
    if not views or subscribers <= 0:
        return 0.0
    return round(sum(views) / len(views) / subscribers * 100, 2)


async def channel_figures(client: Client, username: str) -> dict:
    chat = await client.get_chat(username)
    subscribers = chat.members_count or 0
    now = datetime.now(timezone.utc)
    day_ago = now - timedelta(days=1)
    settled, recent = [], []
    async for message in client.get_chat_history(username, limit=POSTS_SAMPLE):
        if message.views is None or message.service:
            continue
        # A media group counts once: only its first part carries the caption.
        if message.media_group_id and not message.caption:
            continue
        posted = message.date.replace(tzinfo=timezone.utc) if message.date.tzinfo is None else message.date
        (recent if posted >= day_ago else settled).append(message.views)
    return {
        "username": username,
        "subscribers": subscribers,
        "err": percent(settled, subscribers),
        "err24": percent(recent, subscribers),
    }


async def collect_once(client: Client, http: httpx.AsyncClient, base: str) -> tuple[int, list[str]]:
    stored, failed = 0, []
    for username in channels():
        try:
            figures = await channel_figures(client, username)
            if figures["subscribers"] <= 0:
                raise ValueError("no member count")
            response = await http.post(f"{base}/channel-stats", json=figures)
            response.raise_for_status()
            stored += 1
        except Exception as e:
            failed.append(f"{username}: {e}")
        await asyncio.sleep(PAUSE)
    return stored, failed


async def channel_stats_loop(client: Client) -> None:
    """Collect every hour, forever; one bad run never stops the next."""
    base = os.getenv("MN_DATA_API_URL", "").rstrip("/")
    token = os.getenv("MN_DATA_API_TOKEN", "")
    if not base or not token:
        logging.info("Channel stats off: MN_DATA_API_URL or MN_DATA_API_TOKEN not set")
        return

    # Let the clients connect before the first run.
    await asyncio.sleep(60)
    headers = {"Authorization": f"Bearer {token}"}
    async with httpx.AsyncClient(headers=headers, timeout=15) as http:
        while True:
            started = asyncio.get_running_loop().time()
            try:
                stored, failed = await collect_once(client, http, base)
                logging.info(f"Channel stats: stored {stored}, failed {len(failed)}")
                for line in failed[:5]:
                    logging.warning(f"Channel stats failed - {line}")
            except Exception as e:
                logging.error(f"Channel stats run failed: {e}")
            elapsed = asyncio.get_running_loop().time() - started
            await asyncio.sleep(max(60, INTERVAL - elapsed))
