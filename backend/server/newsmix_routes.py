"""Concrete REST operations for the Newsmix app.

Every endpoint runs a fixed, parameterized query. The site never sends SQL.
"""

from __future__ import annotations

SOURCE_FIELDS = """
    s.channel_id AS channelId, s.channel_name AS channelName, s.display_name AS displayName,
    s.username, s.bias, s.invite, s.avatar AS avatarFileId, s.description, s.rating,
    s.is_active AS isActive, s.is_spread AS isSpread,
    d.name AS destinationName, a.name AS accountName
"""
SOURCE_JOINS = """
    from sources s
    left join destinations d on s.destination = d.channel_id
    left join accounts a on s.api_id = a.account_id
"""


def fetch(cur, sql, params=()):
    cur.execute(sql, params)
    if not cur.description:
        return []
    columns = [description[0] for description in cur.description]
    return [dict(zip(columns, row)) for row in cur.fetchall()]


def first(cur, sql, params=()):
    rows = fetch(cur, sql, params)
    return rows[0] if rows else None


# Only these columns may be written through the REST endpoints. Anything else
# in a request is ignored instead of being interpolated into SQL.
WRITABLE = {
    "sources": {
        "channel_id", "channel_name", "display_name", "username", "bias", "language", "invite",
        "api_id", "description", "rating", "destination", "detail_id", "is_active",
        "is_spread", "avatar",
    },
    "users": {"id", "email", "telegram_id", "username", "picture", "is_admin", "created_at"},
    "sessions": {"id", "user_id", "expires_at"},
    "files": {"id", "key", "file_name", "content_type", "size_bytes", "uploaded_by", "uploaded_at"},
    "pending_edits": {
        "id", "channel_id", "user_id", "channel_name", "username", "bias", "invite",
        "avatar", "bloats", "status", "created_at", "reviewed_at", "reviewed_by",
    },
    "pending_creations": {
        "id", "user_id", "channel_id", "channel_name", "username", "bias", "invite",
        "avatar", "bloats", "status", "created_at", "reviewed_at", "reviewed_by",
    },
}


def writable(table: str, values: dict) -> dict:
    return {key: value for key, value in values.items() if key in WRITABLE.get(table, set())}


def insert(cur, table, values, conn):
    values = writable(table, values)
    if not values:
        return
    columns = list(values)
    placeholders = ", ".join(["%s"] * len(columns))
    cur.execute(
        f"insert into {table} ({', '.join(columns)}) values ({placeholders})",
        [values[column] for column in columns],
    )
    conn.commit()


def update(cur, table, values, where, key, conn):
    values = writable(table, values)
    if not values:
        return
    assignments = ", ".join(f"{column}=%s" for column in values)
    cur.execute(
        f"update {table} set {assignments} where {where}=%s",
        [*values.values(), key],
    )
    conn.commit()


def handle(method: str, path: str, query: dict, data: dict, cur, conn):
    """Return (status, payload) for a /newsmix/... request."""
    one = lambda name: (query.get(name) or [None])[0]

    if method == "GET" and path == "/newsmix/sources":
        clauses, params = [], []
        name, bias = one("name"), one("bias")
        if name:
            clauses.append("s.channel_name ilike %s")
            params.append(f"%{name}%")
        if bias:
            clauses.append("s.bias = %s")
            params.append(bias)
        if one("active") == "true":
            clauses.append("s.is_active = true")
        if one("id"):
            clauses.append("s.channel_id = %s")
            params.append(int(one("id")))
        where = " where " + " and ".join(clauses) if clauses else ""
        rows = fetch(
            cur,
            f"select {SOURCE_FIELDS} {SOURCE_JOINS} {where} order by s.channel_name",
            params,
        )
        return 200, {"sources": rows}

    if method == "GET" and path == "/newsmix/network":
        channels = fetch(
            cur,
            f"""select s.channel_id AS channelId, s.channel_name AS channelName,
                       s.display_name AS displayName, s.username, s.bias, s.rating
                from sources s where s.is_active = true""",
        )
        edges = fetch(cur, "select citing_id, cited_id, weight from citation_edges")
        stats = fetch(cur, "select channel_id, posts from channel_stats")
        return 200, {"channels": channels, "edges": edges, "stats": stats}

    if method == "GET" and path == "/newsmix/destinations":
        return 200, {
            "destinations": fetch(
                cur, "select channel_id AS channelId, name, group_id AS groupId, footer from destinations"
            )
        }

    if method == "GET" and path == "/newsmix/account":
        return 200, {
            "account": first(
                cur,
                "select account_id AS accountId, api_id AS apiId, name from accounts where account_id=%s",
                (int(one("id")),),
            )
        }

    if method == "GET" and path == "/newsmix/bloats":
        return 200, {
            "patterns": [
                row["pattern"]
                for row in fetch(
                    cur,
                    "select pattern from bloats where channel_id=%s order by pattern",
                    (int(one("channelId")),),
                )
            ]
        }

    if method == "GET" and path == "/newsmix/files":
        if one("key"):
            return 200, {
                "files": fetch(cur, "select * from files where key=%s", (one("key"),))
            }
        if one("ids"):
            ids = [int(value) for value in one("ids").split(",") if value]
            if not ids:
                return 200, {"files": []}
            placeholders = ",".join(["%s"] * len(ids))
            return 200, {
                "files": fetch(
                    cur, f"select * from files where id in ({placeholders})", ids
                )
            }
        return 200, {"files": []}

    if method == "GET" and path == "/newsmix/user":
        field = "telegram_id" if one("telegramId") else ("email" if one("email") else "id")
        value = one("telegramId") or one("email") or one("id")
        return 200, {"user": first(cur, f"select * from users where {field}=%s", (value,))}

    if method == "GET" and path == "/newsmix/session":
        session = first(cur, "select * from sessions where id=%s", (one("id"),))
        if not session:
            return 200, {"session": None, "user": None}
        user = first(cur, "select * from users where id=%s", (session["user_id"],))
        return 200, {"session": session, "user": user}

    if method == "GET" and path == "/newsmix/submissions":
        uid = one("userId")
        creations = fetch(
            cur,
            """select c.*, f.id as avatar_file_id, f.key as avatar_file_key
               from pending_creations c left join files f on c.avatar = f.id
               where c.user_id=%s order by c.created_at""",
            (uid,),
        )
        edits = fetch(
            cur,
            """select e.*, f.id as avatar_file_id, f.key as avatar_file_key
               from pending_edits e left join files f on e.avatar = f.id
               where e.user_id=%s order by e.created_at""",
            (uid,),
        )
        return 200, {"creations": creations, "edits": edits}

    if method == "GET" and path == "/newsmix/pending":
        uid, status = one("userId"), one("status") or "pending"
        clauses, params = [], []
        if status != "all":
            clauses.append("e.status = %s")
            params.append(status)
        if uid:
            clauses.append("e.user_id = %s")
            params.append(uid)
        edits = fetch(
            cur,
            f"""select e.*, s.channel_name as source_channel_name, s.avatar as source_avatar,
                       u.username as user_username, f.id as avatar_file_id, f.key as avatar_file_key
                from pending_edits e
                join sources s on e.channel_id = s.channel_id
                join users u on e.user_id = u.id
                left join files f on e.avatar = f.id
                {('where ' + ' and '.join(clauses)) if clauses else ''} order by e.created_at""",
            params,
        )
        creation_clauses, creation_params = [], []
        if status != "all":
            creation_clauses.append("c.status = %s")
            creation_params.append(status)
        if uid:
            creation_clauses.append("c.user_id = %s")
            creation_params.append(uid)
        creations = fetch(
            cur,
            f"""select c.*, u.username as user_username, f.id as avatar_file_id, f.key as avatar_file_key
                from pending_creations c
                join users u on c.user_id = u.id
                left join files f on c.avatar = f.id
                {('where ' + ' and '.join(creation_clauses)) if creation_clauses else ''} order by c.created_at""",
            creation_params,
        )
        return 200, {"edits": edits, "creations": creations}

    if method == "POST":
        if path == "/newsmix/source":
            insert(cur, "sources", data, conn)
            return 200, {"ok": True}
        if path == "/newsmix/bloats":
            channel_id = int(data["channelId"])
            cur.execute("delete from bloats where channel_id=%s", (channel_id,))
            for pattern in data.get("patterns") or []:
                cur.execute(
                    "insert into bloats (channel_id, pattern) values (%s, %s)",
                    (channel_id, str(pattern)),
                )
            conn.commit()
            return 200, {"ok": True}
        if path == "/newsmix/file":
            insert(cur, "files", data, conn)
            return 200, {"ok": True}
        if path == "/newsmix/user":
            insert(cur, "users", data, conn)
            return 200, {"ok": True}
        if path == "/newsmix/session":
            insert(cur, "sessions", data, conn)
            return 200, {"ok": True}
        if path in ("/newsmix/pending-edit", "/newsmix/pending-creation"):
            table = "pending_edits" if path.endswith("edit") else "pending_creations"
            insert(cur, table, data, conn)
            return 200, {"ok": True}

    if method == "PATCH":
        table = {
            "/newsmix/source": "sources",
            "/newsmix/user": "users",
            "/newsmix/pending-edit": "pending_edits",
            "/newsmix/pending-creation": "pending_creations",
        }.get(path)
        if table:
            key_column = {
                "sources": "channel_id",
                "users": "id",
                "pending_edits": "id",
                "pending_creations": "id",
            }[table]
            key = data.pop("id")
            update(cur, table, data, key_column, key, conn)
            return 200, {"ok": True}

    if method == "DELETE":
        target = {
            "/newsmix/file": ("files", "id"),
            "/newsmix/session": ("sessions", "id"),
            "/newsmix/pending-edit": ("pending_edits", "id"),
            "/newsmix/pending-creation": ("pending_creations", "id"),
        }.get(path)
        if target:
            cur.execute(f"delete from {target[0]} where {target[1]}=%s", (one("id"),))
            conn.commit()
            return 200, {"ok": True}

    return 404, {"error": "not found"}
