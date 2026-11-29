"""Small HTTP API for mn-sv data (usage counters and referrals).

Runs on the server next to Postgres. The Vercel app calls it with the shared
TELEGRAM_BOT_TOKEN as a bearer token, so no database URL is needed in Vercel.
"""

from __future__ import annotations

import hmac
import json
import os
import traceback
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import psycopg2

DATABASE_URL = os.environ["DATABASE_URL"]
TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
PORT = int(os.getenv("PORT", "3793"))
DAY = timedelta(days=1)


def authorize(handler: BaseHTTPRequestHandler) -> bool:
    header = handler.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return False
    return hmac.compare_digest(header[7:].strip(), TOKEN)


def payload(handler: BaseHTTPRequestHandler) -> dict:
    length = int(handler.headers.get("Content-Length", "0"))
    if not length:
        return {}
    try:
        return json.loads(handler.rfile.read(length))
    except ValueError:
        return {}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status: int, data):
        body = json.dumps(data).encode()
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
                if url.path == "/usage":
                    cur.execute(
                        "select used, exported from mn_usage where uid=%s", (uid,)
                    )
                    row = cur.fetchone()
                    used = [t for t in (row[0] or []) if t > (datetime.now(timezone.utc) - DAY).timestamp()]
                    return self.reply(200, {"used": len(used), "exported": len(row[1] or [])})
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

    def handle_post(self):
        data = payload(self)
        url = urlparse(self.path)
        conn = psycopg2.connect(DATABASE_URL)
        try:
            with conn.cursor() as cur:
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
        finally:
            conn.close()
        return self.reply(404, {"error": "not found"})


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
