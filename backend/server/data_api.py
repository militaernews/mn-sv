"""Small HTTP API for mn-sv data (usage counters and referrals).

Runs on the server next to Postgres. The Vercel app calls it with the shared
TELEGRAM_BOT_TOKEN as a bearer token, so no database URL is needed in Vercel.
"""

from __future__ import annotations

import hmac
import json
import os
import time
import traceback
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import psycopg2

import newsmix_routes
from host_metrics import host_metrics

DATABASE_URL = os.environ["DATABASE_URL"]
TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
# Extra shared keys (comma separated) accepted from hosted callers. Lets the
# deployment rotate its bot token without taking the data API offline.
TOKENS = {TOKEN, *{value.strip() for value in os.getenv("MN_DATA_API_TOKENS", "").split(",") if value.strip()}}
PORT = int(os.getenv("PORT", "3793"))
DAY = timedelta(days=1)

SCHEMA = (
    """create table if not exists mn_usage (
         uid bigint primary key, used bigint[] not null default '{}', exported bigint[] not null default '{}')""",
    """create table if not exists mn_referrals (
         referrer bigint not null, invited bigint not null, converted boolean not null default false,
         primary key (referrer, invited))""",
    """create table if not exists mn_events (
         id bigserial primary key, at bigint not null, uid bigint not null default 0,
         role text not null default 'free', kind text not null, target text not null default '',
         detail jsonb not null default '{}'::jsonb)""",
    "create index if not exists mn_events_at_idx on mn_events (at desc)",
    "create index if not exists mn_events_kind_idx on mn_events (kind, at desc)",
    """create table if not exists mn_editor_invites (
         code text primary key, telegram_id bigint not null, created_by bigint not null,
         created_at bigint not null, expires_at bigint not null,
         used_at bigint, revoked_at bigint)""",
    "alter table mn_editor_invites add column if not exists username text",
    """create table if not exists mn_favorites (
         user_id text not null, channel_id bigint not null,
         primary key (user_id, channel_id))""",
    """create table if not exists mn_channel_stats (
         username text not null, recorded_at bigint not null,
         subscribers integer, err real, err24 real,
         primary key (username, recorded_at))""",
    """create table if not exists mn_push_subscriptions (
         user_id text not null, endpoint text not null,
         p256dh text not null, auth text not null,
         plan text not null default 'free', created_at bigint not null,
         primary key (user_id, endpoint))""",
    """create table if not exists mn_gift_codes (
         code text primary key, kind text not null, days integer not null default 1,
         created_at bigint not null, redeemed_by text, redeemed_at bigint)""",
    """create table if not exists mn_rewards (
         uid bigint not null, kind text not null, granted_at bigint not null,
         primary key (uid, kind))""",
    """create table if not exists mn_roles (
         subject text primary key, role text not null check (role in ('admin', 'editor')),
         granted_at bigint not null)""",
)


def ensure_schema() -> None:
    """Create the tables on startup so a fresh database needs no manual setup."""
    with open(os.path.join(os.path.dirname(__file__), "schema_newsmix.sql")) as handle:
        newsmix = tuple(
            statement.strip()
            for statement in handle.read().split(";")
            if statement.strip()
        )
    conn = psycopg2.connect(DATABASE_URL)
    try:
        with conn.cursor() as cur:
            for statement in SCHEMA + newsmix:
                cur.execute(statement)
        conn.commit()
    finally:
        conn.close()


def authorize(handler: BaseHTTPRequestHandler) -> bool:
    header = handler.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return False
    supplied = header[7:].strip()
    return any(hmac.compare_digest(supplied, known) for known in TOKENS)


def payload(handler: BaseHTTPRequestHandler) -> dict:
    length = int(handler.headers.get("Content-Length", "0"))
    if not length:
        return {}
    try:
        return json.loads(handler.rfile.read(length))
    except ValueError:
        return {}


def event_seconds(at: int) -> float:
    """Event timestamps are written in milliseconds; tolerate legacy seconds."""
    return at / 1000 if at > 10**12 else at


def aggregate_events(rows, days: int) -> dict:
    """Turn raw event rows into the numbers shown on the admin telemetry page."""
    today = datetime.now(timezone.utc).date()
    series = {
        (today - timedelta(days=offset)).isoformat(): 0 for offset in range(days - 1, -1, -1)
    }
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).timestamp()
    by_kind: dict[str, int] = {}
    by_role: dict[str, int] = {}
    by_target: dict[str, int] = {}
    users: set[int] = set()
    recent = []
    for at, uid, role, kind, target, detail in rows:
        seconds = event_seconds(int(at))
        if seconds < cutoff:
            continue
        day = datetime.fromtimestamp(seconds, timezone.utc).date().isoformat()
        if day in series:
            series[day] += 1
        by_kind[kind] = by_kind.get(kind, 0) + 1
        by_role[role] = by_role.get(role, 0) + 1
        by_target[target] = by_target.get(target, 0) + 1
        if uid:
            users.add(uid)
        if len(recent) < 50:
            recent.append(
                {
                    "at": at,
                    "uid": uid,
                    "role": role,
                    "kind": kind,
                    "target": target,
                    "detail": detail,
                }
            )
    return {
        "total": len(rows),
        "uniqueUsers": len(users),
        "series": [{"date": date, "count": count} for date, count in series.items()],
        "byKind": sorted(by_kind.items(), key=lambda item: -item[1]),
        "byRole": sorted(by_role.items(), key=lambda item: -item[1]),
        "byTarget": sorted(by_target.items(), key=lambda item: -item[1])[:10],
        "recent": recent,
    }


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status: int, data):
        body = json.dumps(data, default=str).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not authorize(self):
            return self.reply(401, {"error": "unauthorized"})
        try:
            return self.handle_get()
        except Exception as error:
            traceback.print_exc()
            return self.reply(500, {"error": str(error)})

    def handle_get(self):
        url = urlparse(self.path)
        query = parse_qs(url.query)
        try:
            uid = int(query.get("uid", ["0"])[0])
        except ValueError:
            return self.reply(400, {"error": "bad uid"})
        conn = psycopg2.connect(DATABASE_URL)
        try:
            with conn.cursor() as cur:
                if url.path == "/channel-stats":
                    username = query.get("username", [""])[0][:128]
                    if not username:
                        return self.reply(400, {"error": "missing username"})
                    try:
                        hours = min(max(int(query.get("hours", ["24"])[0]), 1), 168)
                    except ValueError:
                        hours = 24
                    since = int(datetime.now(timezone.utc).timestamp()) - hours * 3600
                    cur.execute(
                        """select recorded_at, subscribers, err, err24 from mn_channel_stats
                           where username=%s and recorded_at>=%s order by recorded_at""",
                        (username, since),
                    )
                    return self.reply(
                        200,
                        {
                            "samples": [
                                {"at": row[0], "subscribers": row[1], "err": row[2], "err24": row[3]}
                                for row in cur.fetchall()
                            ]
                        },
                    )
                if url.path == "/push/all":
                    cur.execute(
                        """select user_id, endpoint, p256dh, auth, plan
                           from mn_push_subscriptions order by created_at"""
                    )
                    return self.reply(
                        200,
                        {
                            "subscriptions": [
                                {
                                    "userId": r[0],
                                    "endpoint": r[1],
                                    "p256dh": r[2],
                                    "auth": r[3],
                                    "plan": r[4],
                                }
                                for r in cur.fetchall()
                            ]
                        },
                    )
                if url.path == "/push":
                    user_id = query.get("userId", [""])[0][:128]
                    if not user_id:
                        return self.reply(400, {"error": "missing userId"})
                    cur.execute(
                        """select endpoint, p256dh, auth, plan from mn_push_subscriptions
                           where user_id=%s order by created_at""",
                        (user_id,),
                    )
                    return self.reply(
                        200,
                        {
                            "subscriptions": [
                                {"endpoint": r[0], "p256dh": r[1], "auth": r[2], "plan": r[3]}
                                for r in cur.fetchall()
                            ]
                        },
                    )
                if url.path == "/favorites":
                    user_id = query.get("userId", [""])[0][:128]
                    if not user_id:
                        return self.reply(400, {"error": "missing userId"})
                    cur.execute(
                        "select channel_id from mn_favorites where user_id=%s order by channel_id",
                        (user_id,),
                    )
                    return self.reply(200, {"ids": [row[0] for row in cur.fetchall()]})
                if url.path == "/health":
                    cur.execute(
                        """select pg_database_size(current_database()),
                                  pg_size_pretty(pg_database_size(current_database())),
                                  version()"""
                    )
                    size_bytes, size_pretty, version = cur.fetchone()
                    cur.execute(
                        """select c.relname, pg_total_relation_size(c.oid)
                           from pg_class c
                           join pg_namespace n on n.oid = c.relnamespace
                           where n.nspname = 'public' and c.relkind in ('r', 'm')
                           order by pg_total_relation_size(c.oid) desc limit 12"""
                    )
                    tables = [(row[0], row[1]) for row in cur.fetchall()]
                    cur.execute("select count(*) from pg_stat_activity")
                    return self.reply(
                        200,
                        {
                            "dbBytes": int(size_bytes),
                            "dbPretty": size_pretty,
                            "postgresVersion": version,
                            "tables": tables,
                            "connections": int(cur.fetchone()[0]),
                            "host": host_metrics(),
                            "at": int(time.time()),
                        },
                    )
                if url.path.startswith("/newsmix/"):
                    status, payload = newsmix_routes.handle(
                        "GET", url.path, query, {}, cur, conn
                    )
                    return self.reply(status, payload)
                if url.path == "/usage":
                    cur.execute(
                        "select used, exported from mn_usage where uid=%s", (uid,)
                    )
                    row = cur.fetchone()
                    used = [t for t in (row[0] or []) if t > (datetime.now(timezone.utc) - DAY).timestamp()]
                    return self.reply(
                        200,
                        {
                            "used": len(used),
                            "exported": len(row[1] or []),
                            "usedAt": used,
                        },
                    )
                if url.path == "/referrals":
                    cur.execute("select converted from mn_referrals where referrer=%s", (uid,))
                    rows = cur.fetchall()
                    return self.reply(
                        200,
                        {
                            "invited": len(rows),
                            "converted": sum(1 for row in rows if row[0]),
                        },
                    )
                if url.path == "/telemetry":
                    try:
                        days = min(max(int(query.get("days", ["14"])[0]), 1), 90)
                    except ValueError:
                        days = 14
                    cur.execute(
                        """select at, uid, role, kind, target, detail from mn_events
                           order by at desc limit 5000"""
                    )
                    return self.reply(200, aggregate_events(cur.fetchall(), days))
                if url.path == "/editor-invite":
                    code = query.get("code", [""])[0][:64]
                    cur.execute(
                        """select telegram_id, created_by, created_at, expires_at, used_at, revoked_at, username
                           from mn_editor_invites where code=%s""",
                        (code,),
                    )
                    row = cur.fetchone()
                    if not row:
                        return self.reply(404, {"error": "not found"})
                    return self.reply(
                        200,
                        {
                            "telegramId": row[0],
                            "createdBy": row[1],
                            "createdAt": row[2],
                            "expiresAt": row[3],
                            "usedAt": row[4],
                            "revokedAt": row[5],
                            "username": row[6],
                        },
                    )
                if url.path == "/gift":
                    cur.execute(
                        "select kind, days, redeemed_by, redeemed_at from mn_gift_codes where code=%s",
                        (query.get("code", [""])[0][:64],),
                    )
                    row = cur.fetchone()
                    if not row:
                        return self.reply(404, {"error": "not found"})
                    return self.reply(
                        200,
                        {
                            "kind": row[0],
                            "days": row[1],
                            "redeemedBy": row[2],
                            "redeemedAt": row[3],
                        },
                    )
                if url.path == "/role":
                    subject = query.get("subject", [""])[0].strip().lower()[:320]
                    if not subject:
                        return self.reply(400, {"error": "missing subject"})
                    cur.execute(
                        "select role from mn_roles where subject=%s", (subject,)
                    )
                    row = cur.fetchone()
                    return self.reply(200, {"role": row[0] if row else None})
                if url.path == "/roles":
                    cur.execute(
                        "select subject, role, granted_at from mn_roles order by granted_at desc"
                    )
                    return self.reply(
                        200,
                        {
                            "roles": [
                                {"subject": row[0], "role": row[1], "grantedAt": row[2]}
                                for row in cur.fetchall()
                            ]
                        },
                    )
                if url.path == "/editor-invites":
                    cur.execute(
                        """select code, telegram_id, created_by, created_at, expires_at, used_at, revoked_at, username
                           from mn_editor_invites order by created_at desc limit 100"""
                    )
                    return self.reply(
                        200,
                        {
                            "invites": [
                                {
                                    "code": row[0],
                                    "telegramId": row[1],
                                    "createdBy": row[2],
                                    "createdAt": row[3],
                                    "expiresAt": row[4],
                                    "usedAt": row[5],
                                    "revokedAt": row[6],
                                    "username": row[7],
                                }
                                for row in cur.fetchall()
                            ]
                        },
                    )
        finally:
            conn.close()
        return self.reply(404, {"error": "not found"})

    def do_POST(self):
        if not authorize(self):
            return self.reply(401, {"error": "unauthorized"})
        try:
            return self.handle_post()
        except Exception as error:
            traceback.print_exc()
            return self.reply(500, {"error": str(error)})

    def do_PATCH(self):
        return self.mutate("PATCH")

    def do_DELETE(self):
        return self.mutate("DELETE")

    def mutate(self, method: str):
        if not authorize(self):
            return self.reply(401, {"error": "unauthorized"})
        try:
            url = urlparse(self.path)
            query = parse_qs(url.query)
            data = payload(self)
            if url.path == "/push" and method == "DELETE":
                user_id = str(data.get("userId") or "")[:128]
                endpoint = str(data.get("endpoint") or "")[:1000]
                if not user_id or not endpoint:
                    return self.reply(400, {"error": "missing fields"})
                conn = psycopg2.connect(DATABASE_URL)
                try:
                    with conn.cursor() as cur:
                        cur.execute(
                            "delete from mn_push_subscriptions where user_id=%s and endpoint=%s",
                            (user_id, endpoint),
                        )
                        conn.commit()
                    return self.reply(200, {"ok": True})
                finally:
                    conn.close()
            if url.path == "/favorite" and method == "DELETE":
                user_id = str(data.get("userId") or "")[:128]
                channel_id = int(data.get("channelId") or 0)
                if not user_id or not channel_id:
                    return self.reply(400, {"error": "missing fields"})
                conn = psycopg2.connect(DATABASE_URL)
                try:
                    with conn.cursor() as cur:
                        cur.execute(
                            "delete from mn_favorites where user_id=%s and channel_id=%s",
                            (user_id, channel_id),
                        )
                        conn.commit()
                    return self.reply(200, {"ok": True})
                finally:
                    conn.close()
            if not url.path.startswith("/newsmix/"):
                return self.reply(404, {"error": "not found"})
            conn = psycopg2.connect(DATABASE_URL)
            try:
                with conn.cursor() as cur:
                    status, result = newsmix_routes.handle(
                        method, url.path, query, data, cur, conn
                    )
                    return self.reply(status, result)
            finally:
                conn.close()
        except Exception as error:
            traceback.print_exc()
            return self.reply(500, {"error": str(error)})

    def handle_post(self):
        data = payload(self)
        url = urlparse(self.path)
        conn = psycopg2.connect(DATABASE_URL)
        try:
            with conn.cursor() as cur:
                if url.path.startswith("/newsmix/"):
                    status, result = newsmix_routes.handle(
                        "POST", url.path, {}, data, cur, conn
                    )
                    return self.reply(status, result)
                if url.path == "/role":
                    subject = str(data.get("subject") or "").strip().lower()[:320]
                    role = str(data.get("role") or "").strip().lower()
                    valid = subject.startswith("email:") or subject.startswith("tg:")
                    if not valid or role not in ("admin", "editor", ""):
                        return self.reply(400, {"error": "invalid role grant"})
                    if role:
                        now = int(datetime.now(timezone.utc).timestamp())
                        cur.execute(
                            """insert into mn_roles (subject, role, granted_at)
                               values (%s, %s, %s)
                               on conflict (subject) do update set role=excluded.role,
                                 granted_at=excluded.granted_at""",
                            (subject, role, now),
                        )
                    else:
                        cur.execute("delete from mn_roles where subject=%s", (subject,))
                    conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/gift/create":
                    code = str(data.get("code") or "")[:64]
                    kind = str(data.get("kind") or "pro")
                    if not code or kind not in ("pro", "max", "reset"):
                        return self.reply(400, {"error": "invalid gift"})
                    days = min(max(int(data.get("days") or 1), 1), 90)
                    cur.execute(
                        """insert into mn_gift_codes (code, kind, days, created_at)
                           values (%s, %s, %s, %s)
                           on conflict (code) do update set kind=excluded.kind, days=excluded.days""",
                        (code, kind, days, int(datetime.now(timezone.utc).timestamp())),
                    )
                    conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/gift/redeem":
                    code, uid = str(data.get("code") or "")[:64], str(data.get("uid") or "")
                    if not code or not uid:
                        return self.reply(400, {"error": "missing fields"})
                    now = int(datetime.now(timezone.utc).timestamp())
                    cur.execute(
                        """update mn_gift_codes set redeemed_by=%s, redeemed_at=%s
                           where code=%s and redeemed_by is null""",
                        (uid, now, code),
                    )
                    conn.commit()
                    if not cur.rowcount:
                        return self.reply(409, {"error": "already redeemed"})
                    cur.execute("select kind, days from mn_gift_codes where code=%s", (code,))
                    row = cur.fetchone()
                    return self.reply(200, {"kind": row[0], "days": row[1]})
                if url.path == "/usage/reset":
                    uid = int(data["uid"])
                    cur.execute("update mn_usage set used='{}'::bigint[] where uid=%s", (uid,))
                    conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/reward/referral":
                    uid = int(data["uid"])
                    now = int(datetime.now(timezone.utc).timestamp())
                    cur.execute(
                        """insert into mn_rewards (uid, kind, granted_at) values (%s, 'referral10', %s)
                           on conflict do nothing""",
                        (uid, now),
                    )
                    conn.commit()
                    return self.reply(200, {"granted": cur.rowcount > 0})
                if url.path == "/usage":
                    uid, now = int(data["uid"]), int(datetime.now(timezone.utc).timestamp())
                    cur.execute(
                        """insert into mn_usage (uid, used) values (%s, array[%s]::bigint[])
                           on conflict (uid) do update set used = array_append(mn_usage.used, %s)""",
                        (uid, now, now),
                    )
                    conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/referral/invite":
                    referrer, visitor = int(data["referrer"]), int(data["visitor"])
                    if referrer and referrer != visitor:
                        cur.execute(
                            """insert into mn_referrals (referrer, invited) values (%s, %s)
                               on conflict do nothing""",
                            (referrer, visitor),
                        )
                        conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/referral/convert":
                    referrer, buyer = int(data["referrer"]), int(data["buyer"])
                    if referrer and referrer != buyer:
                        cur.execute(
                            """insert into mn_referrals (referrer, invited, converted) values (%s, %s, true)
                               on conflict (referrer, invited) do update set converted = true""",
                            (referrer, buyer),
                        )
                        conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/event":
                    kind = str(data.get("kind") or "")[:40]
                    if not kind:
                        return self.reply(400, {"error": "missing kind"})
                    at = int(data.get("at") or datetime.now(timezone.utc).timestamp())
                    cur.execute(
                        """insert into mn_events (at, uid, role, kind, target, detail)
                           values (%s, %s, %s, %s, %s, %s)""",
                        (
                            at,
                            int(data.get("uid") or 0),
                            str(data.get("role") or "free")[:16],
                            kind,
                            str(data.get("target") or "")[:200],
                            json.dumps(data.get("detail") or {})[:4000],
                        ),
                    )
                    conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/channel-stats":
                    username = str(data.get("username") or "")[:128]
                    subscribers = int(data.get("subscribers") or 0)
                    if not username or subscribers <= 0:
                        return self.reply(400, {"error": "missing fields"})
                    err = float(data.get("err") or 0)
                    err24 = float(data.get("err24") or 0)
                    now = int(datetime.now(timezone.utc).timestamp())
                    cur.execute(
                        """insert into mn_channel_stats (username, recorded_at, subscribers, err, err24)
                           values (%s, %s, %s, %s, %s)
                           on conflict (username, recorded_at) do update set
                             subscribers=excluded.subscribers, err=excluded.err, err24=excluded.err24""",
                        (username, now, subscribers, err, err24),
                    )
                    conn.commit()
                    return self.reply(200, {"ok": True, "at": now})
                if url.path == "/push":
                    user_id = str(data.get("userId") or "")[:128]
                    endpoint = str(data.get("endpoint") or "")[:1000]
                    p256dh = str(data.get("p256dh") or "")[:256]
                    auth = str(data.get("auth") or "")[:256]
                    plan = str(data.get("plan") or "free")[:16]
                    if not user_id or not endpoint or not p256dh or not auth:
                        return self.reply(400, {"error": "missing fields"})
                    cur.execute(
                        """insert into mn_push_subscriptions
                           (user_id, endpoint, p256dh, auth, plan, created_at)
                           values (%s, %s, %s, %s, %s, %s)
                           on conflict (user_id, endpoint) do update set
                             p256dh=excluded.p256dh, auth=excluded.auth, plan=excluded.plan""",
                        (user_id, endpoint, p256dh, auth, plan, int(datetime.now(timezone.utc).timestamp())),
                    )
                    conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/favorite":
                    user_id = str(data.get("userId") or "")[:128]
                    channel_id = int(data.get("channelId") or 0)
                    if not user_id or not channel_id:
                        return self.reply(400, {"error": "missing fields"})
                    cur.execute(
                        """insert into mn_favorites (user_id, channel_id) values (%s, %s)
                           on conflict do nothing""",
                        (user_id, channel_id),
                    )
                    conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/editor-invite":
                    code = str(data.get("code") or "")[:64]
                    telegram_id, created_by = int(data.get("telegramId") or 0), int(
                        data.get("createdBy") or 0
                    )
                    if not code or not telegram_id or not created_by:
                        return self.reply(400, {"error": "missing fields"})
                    days = min(max(int(data.get("days") or 7), 1), 90)
                    username = str(data.get("username") or "").strip()[:64] or None
                    now = int(datetime.now(timezone.utc).timestamp())
                    cur.execute(
                        """insert into mn_editor_invites
                           (code, telegram_id, created_by, created_at, expires_at, username)
                           values (%s, %s, %s, %s, %s, %s)
                           on conflict (code) do update set
                             telegram_id=excluded.telegram_id,
                             created_by=excluded.created_by,
                             created_at=excluded.created_at,
                             expires_at=excluded.expires_at,
                             username=excluded.username,
                             used_at=null, revoked_at=null""",
                        (code, telegram_id, created_by, now, now + days * 86400, username),
                    )
                    conn.commit()
                    return self.reply(200, {"ok": True})
                if url.path == "/editor-invite/redeem":
                    code, telegram_id = str(data.get("code") or "")[:64], int(
                        data.get("telegramId") or 0
                    )
                    now = int(datetime.now(timezone.utc).timestamp())
                    cur.execute(
                        """update mn_editor_invites set used_at=%s
                           where code=%s and telegram_id=%s and used_at is null
                             and revoked_at is null and expires_at > %s""",
                        (now, code, telegram_id, now),
                    )
                    conn.commit()
                    if not cur.rowcount:
                        return self.reply(409, {"error": "invite unavailable"})
                    return self.reply(200, {"ok": True})
                if url.path == "/editor-invite/revoke":
                    code = str(data.get("code") or "")[:64]
                    cur.execute(
                        "update mn_editor_invites set revoked_at=%s where code=%s and revoked_at is null",
                        (int(datetime.now(timezone.utc).timestamp()), code),
                    )
                    conn.commit()
                    return self.reply(200, {"ok": True})
        finally:
            conn.close()
        return self.reply(404, {"error": "not found"})


if __name__ == "__main__":
    ensure_schema()
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
