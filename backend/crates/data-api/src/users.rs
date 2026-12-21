//! Read-only user overviews for the admin console, built from the site tables.
//!
//! The site has no user table: a user is the `uid` that events, usage, gifts and
//! rewards are keyed by. Login events carry the identity (subject and name) in
//! their detail, so the latest one tells the admin who a uid belongs to.

use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::{Query, State};
use axum::response::Response;
use chrono::{Duration, Utc};
use serde_json::{json, Value};
use sqlx::Row;

use crate::dbutil::{all, ApiResult};
use crate::AppState;
use mn_core::http;

type Params = HashMap<String, String>;

/// Default and maximum number of users in one list.
pub const DEFAULT_LIMIT: i64 = 100;
pub const MAX_LIMIT: i64 = 500;
/// How many of a user's latest events the detail view returns.
pub const EVENT_LIMIT: i64 = 100;

/// Clamp a requested list size to `1..=MAX_LIMIT`.
pub fn limit(raw: Option<&str>) -> i64 {
    raw.and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(DEFAULT_LIMIT).clamp(1, MAX_LIMIT)
}

/// A `like` pattern for a free-text search, with `%`, `_` and `\` escaped.
/// Empty input matches everything.
pub fn search_pattern(raw: Option<&str>) -> String {
    let text = raw.unwrap_or("").trim();
    let mut escaped = String::with_capacity(text.len() + 2);
    for ch in text.chars().take(100) {
        if matches!(ch, '%' | '_' | '\\') {
            escaped.push('\\');
        }
        escaped.push(ch);
    }
    format!("%{escaped}%")
}

/// A positive uid from the query, or `None`.
pub fn parse_uid(raw: Option<&str>) -> Option<i64> {
    raw.and_then(|v| v.trim().parse::<i64>().ok()).filter(|uid| *uid > 0)
}

/// Seconds or milliseconds → milliseconds (events and usage use both).
pub fn millis(at: i64) -> i64 {
    if at > 1_000_000_000_000 { at } else { at * 1000 }
}

const LIST_SQL: &str = "
    with seen as (
        select uid, min(at) as first_at, max(at) as last_at, count(*) as events
        from mn_events where uid <> 0 group by uid),
    latest as (
        select distinct on (uid) uid, role from mn_events where uid <> 0 order by uid, at desc),
    logins as (
        select distinct on (uid) uid, detail from mn_events
        where uid <> 0 and kind = 'login' order by uid, at desc)
    select u.uid, u.first_at, u.last_at, u.events, l.role, coalesce(g.detail, '{}'::jsonb),
        coalesce(p.first_name, ''), p.username
    from seen u join latest l using (uid) left join logins g using (uid)
    left join mn_user_profiles p on p.uid = u.uid
    where $1 = '%%' or u.uid::text like $1 or g.detail->>'subject' ilike $1
       or g.detail->>'name' ilike $1 or g.detail->>'username' ilike $1
       or p.first_name ilike $1 or p.username ilike $1
    order by u.last_at desc limit $2";

/// `GET /admin/users?q=&limit=`: users seen in events, most recently active first.
pub async fn list(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let pattern = search_pattern(query.get("q").map(String::as_str));
    let size = limit(query.get("limit").map(String::as_str));
    let rows = all(&state, LIST_SQL, vec![json!(pattern), json!(size)]).await?;
    let users: Vec<Value> = rows.iter().map(|row| {
        json!({
            "uid": row.get::<i64, _>(0),
            "firstAt": millis(row.get::<i64, _>(1)),
            "lastAt": millis(row.get::<i64, _>(2)),
            "events": row.get::<i64, _>(3),
            "role": row.get::<String, _>(4),
            "login": row.get::<Value, _>(5),
            "firstName": row.get::<String, _>(6),
            "username": row.get::<Option<String>, _>(7),
        })
    }).collect();
    Ok(http::ok(json!({"users": users})))
}

/// `GET /admin/user?uid=`: one user's identity, usage, rewards, gifts and events.
pub async fn detail(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let Some(uid) = parse_uid(query.get("uid").map(String::as_str)) else {
        return Ok(http::bad_request("invalid uid"));
    };
    let events = all(&state,
        "select at, role, kind, target, detail from mn_events where uid=$1 order by at desc limit $2",
        vec![json!(uid), json!(EVENT_LIMIT)]).await?;
    let summary = all(&state,
        "select count(*), min(at), max(at) from mn_events where uid=$1", vec![json!(uid)]).await?;
    let login = all(&state,
        "select detail from mn_events where uid=$1 and kind='login' order by at desc limit 1",
        vec![json!(uid)]).await?;
    let usage = all(&state, "select used, exported from mn_usage where uid=$1", vec![json!(uid)]).await?;
    let referrals = all(&state, "select converted from mn_referrals where referrer=$1", vec![json!(uid)]).await?;
    let rewards = all(&state,
        "select kind, granted_at from mn_rewards where uid=$1 order by granted_at desc", vec![json!(uid)]).await?;
    let gifts = all(&state,
        "select c.code, c.kind, c.days, cl.claimed_at
         from mn_gift_claims cl join mn_gift_codes c on c.code = cl.code
         where cl.uid=$1 order by cl.claimed_at desc",
        vec![json!(uid.to_string())]).await?;
    let profile = all(&state,
        "select first_name, username from mn_user_profiles where uid=$1",
        vec![json!(uid)]).await?;

    let (count, first, last) = summary.first().map(|row| (
        row.get::<i64, _>(0),
        row.get::<Option<i64>, _>(1).map(millis),
        row.get::<Option<i64>, _>(2).map(millis),
    )).unwrap_or((0, None, None));
    let cutoff = (Utc::now() - Duration::days(1)).timestamp();
    let (used, exported) = usage.first().map(|row| {
        (row.get::<Vec<i64>, _>(0), row.get::<Vec<i64>, _>(1))
    }).unwrap_or_default();
    let used_recent: Vec<i64> = used.iter().copied().filter(|at| *at > cutoff).map(millis).collect();
    let last_used = used.iter().copied().max().map(millis);

    Ok(http::ok(json!({
        "uid": uid,
        "login": login.first().map(|row| row.get::<Value, _>(0)).unwrap_or_else(|| json!({})),
        "events": count, "firstAt": first, "lastAt": last,
        "usage": {
            "used24h": used_recent.len(), "usedTotal": used.len(), "exported": exported.len(),
            "usedAt": used_recent, "lastUsedAt": last_used
        },
        "referrals": {
            "invited": referrals.len(),
            "converted": referrals.iter().filter(|row| row.get::<bool, _>(0)).count()
        },
        "rewards": rewards.iter().map(|row| json!({
            "kind": row.get::<String, _>(0), "grantedAt": millis(row.get::<i64, _>(1))
        })).collect::<Vec<_>>(),
        "gifts": gifts.iter().map(|row| json!({
            "code": row.get::<String, _>(0), "kind": row.get::<String, _>(1),
            "days": row.get::<i32, _>(2), "redeemedAt": row.get::<Option<i64>, _>(3).map(millis)
        })).collect::<Vec<_>>(),
        "firstName": profile.first().map(|row| row.get::<String, _>(0)).unwrap_or_default(),
        "username": profile.first().and_then(|row| row.get::<Option<String>, _>(1)),
        "history": events.iter().map(|row| json!({
            "at": millis(row.get::<i64, _>(0)), "role": row.get::<String, _>(1),
            "kind": row.get::<String, _>(2), "target": row.get::<String, _>(3),
            "detail": row.get::<Value, _>(4)
        })).collect::<Vec<_>>(),
    })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clamps_the_list_size() {
        assert_eq!(limit(None), DEFAULT_LIMIT);
        assert_eq!(limit(Some("abc")), DEFAULT_LIMIT);
        assert_eq!(limit(Some("0")), 1);
        assert_eq!(limit(Some("25")), 25);
        assert_eq!(limit(Some("100000")), MAX_LIMIT);
    }

    #[test]
    fn escapes_like_wildcards() {
        assert_eq!(search_pattern(None), "%%");
        assert_eq!(search_pattern(Some("  ")), "%%");
        assert_eq!(search_pattern(Some("a_b%c\\")), "%a\\_b\\%c\\\\%");
        assert_eq!(search_pattern(Some(" mail@example.org ")), "%mail@example.org%");
    }

    #[test]
    fn accepts_only_positive_uids() {
        assert_eq!(parse_uid(Some("42")), Some(42));
        assert_eq!(parse_uid(Some("0")), None);
        assert_eq!(parse_uid(Some("-3")), None);
        assert_eq!(parse_uid(Some("x")), None);
        assert_eq!(parse_uid(None), None);
    }

    #[test]
    fn normalises_timestamps_to_milliseconds() {
        assert_eq!(millis(1_700_000_000), 1_700_000_000_000);
        assert_eq!(millis(1_700_000_000_000), 1_700_000_000_000);
    }
}
