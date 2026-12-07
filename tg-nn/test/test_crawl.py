from datetime import datetime, timedelta, timezone

from bot.collector.crawl import mentioned_usernames, summarise


def test_mentioned_usernames_reads_links_and_mentions():
    text = "via @MilitaerNews and https://t.me/BasedIMINT/123, see t.me/s/GEOIMINT; mail a@b.de"
    assert mentioned_usernames(text) == {"militaernews", "basedimint", "geoimint"}


def test_summarise_counts_days_forwards_and_last_post():
    now = datetime(2026, 12, 1, 12, tzinfo=timezone.utc)
    posts = [
        {"at": now - timedelta(hours=1), "forward": True},
        {"at": now - timedelta(hours=2), "forward": False},
        {"at": now - timedelta(days=3), "forward": False},
        {"at": now - timedelta(days=40), "forward": True},
    ]
    result = summarise(posts, now)
    assert result["forward_share"] == 0.5
    assert result["last_post_at"] == int((now - timedelta(hours=1)).timestamp())
    assert result["daily"][now.date()] == (2, 1)
    assert sum(posts for posts, _ in result["daily"].values()) == 3
    assert result["posts_per_day"] == 1.0


def test_summarise_without_posts():
    result = summarise([], datetime.now(timezone.utc))
    assert result["posts_per_day"] == 0.0 and result["daily"] == {}


def test_new_channels_keeps_joined_unknown_broadcasts():
    from bot.collector.crawl import new_channels

    entries = [
        {"id": -1001, "type": "channel"},
        {"id": -1002, "type": "channel", "left": True},
        {"id": -1003, "type": "supergroup"},
        {"id": -1004, "type": "channel"},
        {"id": 5, "type": "private"},
    ]
    assert [entry["id"] for entry in new_channels(entries, {-1004})] == [-1001]


def test_status_plan_counts_and_picks_joins():
    from bot.collector.status import plan

    entries = [
        {"id": -1, "type": "channel"},
        {"id": -2, "type": "supergroup"},
        {"id": -3, "type": "channel", "left": True},
        {"id": 7, "type": "private"},
    ]
    assigned = [
        {"channel_id": -1, "username": "a", "channel_name": "A", "is_active": True},
        {"channel_id": -4, "username": "d", "channel_name": "D", "is_active": True},
        {"channel_id": -5, "username": None, "channel_name": "E", "is_active": True},
        {"channel_id": -6, "username": "f", "channel_name": "F", "is_active": False},
        {"channel_id": -7, "username": "g", "channel_name": "G", "is_active": False, "collect": True},
    ]
    result = plan(entries, assigned, premium=False)
    assert (result["channels"], result["supergroups"], result["slot_limit"]) == (1, 1, 500)
    assert result["active_ids"] == {-1, -4, -5}
    assert [row["channel_id"] for row in result["missing"]] == [-4, -5, -7]
    assert [row["channel_id"] for row in result["join"]] == [-4, -7]


def test_engagement_reading_and_window():
    from types import SimpleNamespace
    from bot.collector.engagement import in_window, reading

    date = datetime(2026, 12, 1, 12, tzinfo=timezone.utc)
    reactions = SimpleNamespace(reactions=[SimpleNamespace(count=3), SimpleNamespace(count=4)])
    post = SimpleNamespace(id=7, service=None, views=120, forwards=5, reactions=reactions, date=date,
                           text="Hello", caption=None, forward_from_chat=None, forward_date=None)
    assert reading(post) == {"forward": False, "text": "Hello", "message_id": 7,
                             "posted_at": int(date.timestamp()), "views": 120, "reactions": 7, "forwards": 5}
    forwarded = SimpleNamespace(**{**vars(post), "text": None, "caption": "x" * 1500,
                                   "forward_from_chat": SimpleNamespace(id=1)})
    assert reading(forwarded)["forward"] is True
    assert len(reading(forwarded)["text"]) == 1000
    assert reading(SimpleNamespace(id=8, service=None, views=None, forwards=0, reactions=None, date=date)) is None
    posted = int(date.timestamp())
    assert in_window(posted, posted + 24 * 3600)
    assert not in_window(posted, posted + 22 * 3600)
    assert not in_window(posted, posted + 25 * 3600)


def test_backfill_horizon():
    from bot.collector.backfill import horizon, stops_at

    assert stops_at(100, 200)
    assert not stops_at(200, 200)
    # The default reads every source back to its first post.
    assert horizon(1_000_000, 0) == 0
    assert horizon(1_000_000, -1) == 0
    assert horizon(1_000_000, 2) == 1_000_000 - 2 * 86400


def test_badges():
    from types import SimpleNamespace
    from bot.collector.crawl import badges

    status = SimpleNamespace(is_verified=True, is_scam=False, is_fake=None)
    assert badges(SimpleNamespace(verification_status=status)) == (True, False, False)
    assert badges(SimpleNamespace()) == (False, False, False)


def test_same_channel_rejects_reused_username():
    from bot.collector.crawl import same_channel
    assert same_channel(-1001, -1001)
    assert not same_channel(-1002, -1001)


def test_invite_hashes():
    from bot.collector.crawl import invite_hashes
    text = "Join https://t.me/+AbCdEfGhIjK12345 or t.me/joinchat/ZYXWVUTSRQ_-98 but not t.me/+short"
    assert invite_hashes(text) == ["AbCdEfGhIjK12345", "ZYXWVUTSRQ_-98"]
    assert invite_hashes("") == []
