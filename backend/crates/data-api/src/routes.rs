//! Site endpoints. Every query is fixed and parameterised; no client SQL.

use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::{Query, State};
use axum::response::Response;
use axum::Json;
use chrono::{Duration, Utc};
use serde_json::{json, Value};
use sqlx::Row;
use sqlx::postgres::PgRow;

use crate::dbutil::{self, all, execute, ApiResult, Param};
use crate::AppState;
use mn_core::http;

type Params = HashMap<String, String>;

fn now() -> i64 { Utc::now().timestamp() }

fn now_millis() -> i64 { Utc::now().timestamp_millis() }

/// Pass times are stored in unix milliseconds. Older rows written by the bot
/// arrived in seconds; convert them on read and write so both units stay usable.
fn pass_exp_millis(exp: i64) -> i64 {
    if exp > 0 && exp < 100_000_000_000 { exp * 1000 } else { exp }
}

fn one<'a>(query: &'a Params, key: &str) -> Option<&'a str> {
    query.get(key).map(String::as_str)
}

fn uid(query: &Params) -> i64 {
    one(query, "uid").and_then(|v| v.parse().ok()).unwrap_or(0)
}



/// Unauthenticated liveness for the gateway's status probe: only whether the
/// database answers, no details.
pub async fn livez(State(state): State<Arc<AppState>>) -> Response {
    match sqlx::query("select 1").execute(&state.pool).await {
        Ok(_) => http::ok(json!({"ok": true})),
        Err(error) => {
            tracing::warn!(%error, "liveness check failed");
            http::error(axum::http::StatusCode::SERVICE_UNAVAILABLE, "database unavailable")
        }
    }
}

pub async fn health(State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let row = sqlx::query(
        "select pg_database_size(current_database()), pg_size_pretty(pg_database_size(current_database())), version()",
    ).fetch_one(&state.pool).await?;
    let tables = sqlx::query(
        "select c.relname::text, pg_total_relation_size(c.oid) from pg_class c
         join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind in ('r', 'm')
         order by pg_total_relation_size(c.oid) desc limit 12",
    ).fetch_all(&state.pool).await?;
    let connections: i64 = sqlx::query("select count(*) from pg_stat_activity")
        .fetch_one(&state.pool).await?.get(0);
    let table_values: Vec<Value> = tables.iter().map(|row| {
        json!([row.get::<String, _>(0), row.get::<i64, _>(1)])
    }).collect();
    Ok(http::ok(json!({
        "dbBytes": row.get::<i64, _>(0),
        "dbPretty": row.get::<String, _>(1),
        "postgresVersion": row.get::<String, _>(2),
        "tables": table_values,
        "connections": connections,
        // Sampling CPU sleeps briefly; keep it off the async workers.
        "host": tokio::task::spawn_blocking(mn_core::metrics::host_metrics).await.unwrap_or(Value::Null),
        "at": now()
    })))
}

pub async fn get_usage(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let rows = all(&state, "select used, exported from mn_usage where uid=$1", vec![json!(uid(&query))]).await?;
    let cutoff = (Utc::now() - Duration::days(1)).timestamp();
    let (used, exported) = rows.first().map(|row| {
        let used: Vec<i64> = row.get(0);
        let exported: Vec<i64> = row.get(1);
        (used, exported)
    }).unwrap_or_default();
    let recent: Vec<i64> = used.into_iter().filter(|time| *time > cutoff).collect();
    Ok(http::ok(json!({
        "used": recent.len(), "exported": exported.len(), "usedAt": recent
    })))
}

pub async fn post_usage(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let user = data.get("uid").and_then(Value::as_i64).unwrap_or(0);
    let at = now();
    execute(&state,
        "insert into mn_usage (uid, used) values ($1, array[$2]::bigint[])
         on conflict (uid) do update set used = array_append(mn_usage.used, $2)",
        vec![json!(user), json!(at)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn usage_reset(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let user = data.get("uid").and_then(Value::as_i64).unwrap_or(0);
    execute(&state, "update mn_usage set used='{}'::bigint[] where uid=$1", vec![json!(user)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn get_referrals(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let rows = all(&state, "select converted from mn_referrals where referrer=$1", vec![json!(uid(&query))]).await?;
    Ok(http::ok(json!({
        "invited": rows.len(),
        "converted": rows.iter().filter(|row| row.get::<bool, _>(0)).count()
    })))
}

pub async fn referral_invite(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let referrer = data.get("referrer").and_then(Value::as_i64).unwrap_or(0);
    let visitor = data.get("visitor").and_then(Value::as_i64).unwrap_or(0);
    if referrer != 0 && referrer != visitor {
        execute(&state,
            "insert into mn_referrals (referrer, invited) values ($1, $2) on conflict do nothing",
            vec![json!(referrer), json!(visitor)]).await?;
    }
    Ok(http::ok(json!({"ok": true})))
}

pub async fn referral_convert(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let referrer = data.get("referrer").and_then(Value::as_i64).unwrap_or(0);
    let buyer = data.get("buyer").and_then(Value::as_i64).unwrap_or(0);
    if referrer != 0 && referrer != buyer {
        execute(&state,
            "insert into mn_referrals (referrer, invited, converted) values ($1, $2, true)
             on conflict (referrer, invited) do update set converted = true",
            vec![json!(referrer), json!(buyer)]).await?;
    }
    Ok(http::ok(json!({"ok": true})))
}

pub async fn reward_referral(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let user = data.get("uid").and_then(Value::as_i64).unwrap_or(0);
    if user <= 0 { return Ok(http::bad_request("missing uid")); }
    let count = execute(&state,
        "insert into mn_rewards (uid, kind, granted_at)
         select $1, 'referral10', $2
         where (select count(*) from mn_referrals where referrer = $1 and converted) >= 10
         on conflict do nothing",
        vec![json!(user), json!(now())]).await?;
    Ok(http::ok(json!({"granted": count > 0})))
}

pub async fn telemetry(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let days = one(&query, "days").and_then(|v| v.parse::<i64>().ok())
        .unwrap_or(14).clamp(1, 90);
    let cutoff_seconds = (Utc::now() - Duration::days(days)).timestamp();
    // Only the window is read: `at` holds seconds or milliseconds, so both
    // ranges are asked for (the `at` index serves each).
    let rows = all(&state,
        "select at, uid, role, kind, target, detail from mn_events
         where (at >= $1 and at < 1000000000000) or at >= $1 * 1000
         order by at desc limit 5000",
        vec![json!(cutoff_seconds)]).await?;
    let events: Vec<crate::telemetry::Event> = rows.iter().map(|row| crate::telemetry::Event {
        at: row.get(0),
        uid: row.get(1),
        role: row.get(2),
        kind: row.get(3),
        target: row.get(4),
        detail: row.get(5),
    }).collect();
    Ok(http::ok(crate::telemetry::summarise(&events, days, Utc::now())))
}

pub async fn event(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let kind = data.get("kind").and_then(Value::as_str).unwrap_or("");
    if kind.is_empty() { return Ok(http::bad_request("missing kind")); }
    let at = data.get("at").and_then(Value::as_i64).unwrap_or_else(now);
    let detail = data.get("detail").cloned().unwrap_or_else(|| json!({}));
    execute(&state,
        "insert into mn_events (at, uid, role, kind, target, detail) values ($1,$2,$3,$4,$5,$6::jsonb)",
        vec![json!(at), json!(data.get("uid").and_then(Value::as_i64).unwrap_or(0)),
             json!(data.get("role").and_then(Value::as_str).unwrap_or("free")),
             json!(kind), json!(data.get("target").and_then(Value::as_str).unwrap_or("")), detail])
        .await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn channel_stats_get(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let username = one(&query, "username").unwrap_or("");
    if username.is_empty() { return Ok(http::bad_request("missing username")); }
    let hours = one(&query, "hours").and_then(|v| v.parse::<i64>().ok()).unwrap_or(24).clamp(1, 168);
    let rows = all(&state,
        "select recorded_at, subscribers, err, err24 from mn_channel_stats
         where username=$1 and recorded_at>=$2 order by recorded_at",
        vec![json!(username), json!(now() - hours * 3600)]).await?;
    // The figures are nullable columns: a NULL must not fail the request.
    let samples: Vec<Value> = rows.iter().map(|row| {
        json!({"at": row.get::<i64, _>(0), "subscribers": row.get::<Option<i32>, _>(1),
               "err": row.get::<Option<f32>, _>(2), "err24": row.get::<Option<f32>, _>(3)})
    }).collect();
    Ok(http::ok(json!({"samples": samples})))
}

pub async fn channel_stats_post(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let username = data.get("username").and_then(Value::as_str).unwrap_or("");
    let subscribers = data.get("subscribers").and_then(Value::as_i64).unwrap_or(0);
    if username.is_empty() || subscribers <= 0 {
        return Ok(http::bad_request("missing fields"));
    }
    let at = now();
    execute(&state,
        "insert into mn_channel_stats (username, recorded_at, subscribers, err, err24)
         values ($1,$2,$3::bigint,$4::real,$5::real) on conflict (username, recorded_at) do update set
         subscribers=excluded.subscribers, err=excluded.err, err24=excluded.err24",
        vec![json!(username), json!(at), json!(subscribers),
             json!(data.get("err").and_then(Value::as_f64).unwrap_or(0.0)),
             json!(data.get("err24").and_then(Value::as_f64).unwrap_or(0.0))]).await?;
    Ok(http::ok(json!({"ok": true, "at": at})))
}

pub async fn role_get(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let subject = one(&query, "subject").unwrap_or("").trim().to_lowercase();
    if subject.is_empty() { return Ok(http::bad_request("missing subject")); }
    let rows = all(&state, "select role from mn_roles where subject=$1", vec![json!(subject)]).await?;
    let mut role = rows.first().map(|row| row.get::<String, _>(0));
    // A redeemed editor invite grants the role on every device and ends with the
    // invite (or 30 days after redemption), so revoking it also revokes access.
    if role.is_none() {
        if let Some(telegram) = subject.strip_prefix("tg:").and_then(|value| value.parse::<i64>().ok()) {
            let invited = all(&state,
                "select 1 from mn_editor_invites
                 where telegram_id=$1 and used_at is not null and revoked_at is null
                   and expires_at > $2 and used_at + 30 * 86400 > $2 limit 1",
                vec![json!(telegram), json!(now())]).await?;
            if !invited.is_empty() {
                role = Some("editor".to_string());
            }
        }
    }
    Ok(http::ok(json!({"role": role})))
}

pub async fn role_post(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let subject = data.get("subject").and_then(Value::as_str).unwrap_or("").trim().to_lowercase();
    let role = data.get("role").and_then(Value::as_str).unwrap_or("").to_lowercase();
    if !(subject.starts_with("email:") || subject.starts_with("tg:")) || !["admin", "editor", ""].contains(&role.as_str()) {
        return Ok(http::bad_request("invalid role grant"));
    }
    if role.is_empty() {
        execute(&state, "delete from mn_roles where subject=$1", vec![json!(subject)]).await?;
    } else {
        execute(&state,
            "insert into mn_roles (subject, role, granted_at) values ($1,$2,$3)
             on conflict (subject) do update set role=excluded.role, granted_at=excluded.granted_at",
            vec![json!(subject), json!(role), json!(now())]).await?;
    }
    Ok(http::ok(json!({"ok": true})))
}

pub async fn roles(State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let rows = all(&state, "select subject, role, granted_at from mn_roles order by granted_at desc", vec![]).await?;
    let values: Vec<Value> = rows.iter().map(|row| {
        json!({"subject": row.get::<String, _>(0), "role": row.get::<String, _>(1),
               "grantedAt": row.get::<i64, _>(2)})
    }).collect();
    Ok(http::ok(json!({"roles": values})))
}

/// `GET /pass?uid=`: the paid pass stored for a Telegram account, if any.
pub async fn pass_get(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let uid = uid(&query);
    if uid <= 0 { return Ok(http::bad_request("missing uid")); }
    let rows = all(&state,
        "select plan, exp, source, updated_at from mn_passes where uid=$1", vec![json!(uid)]).await?;
    let pass = rows.first().map(|row| json!({
        "plan": row.get::<String, _>(0), "exp": pass_exp_millis(row.get::<i64, _>(1)),
        "source": row.get::<String, _>(2), "updatedAt": row.get::<i64, _>(3) * 1000
    }));
    Ok(http::ok(json!({"pass": pass})))
}

/// `POST /pass`: store the pass a Stars payment bought. The longest expiry wins,
/// so a repeated or out-of-order payment never shortens a running pass.
pub async fn pass_post(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let uid = data.get("uid").and_then(Value::as_i64).unwrap_or(0);
    let plan = data.get("plan").and_then(Value::as_str).unwrap_or("");
    let exp = pass_exp_millis(data.get("exp").and_then(Value::as_i64).unwrap_or(0));
    let source = data.get("source").and_then(Value::as_str).unwrap_or("stars");
    let now = now();
    if uid <= 0 || !["pro", "max"].contains(&plan) || exp <= now_millis() {
        return Ok(http::bad_request("invalid pass"));
    }
    execute(&state,
        "insert into mn_passes (uid, plan, exp, source, updated_at) values ($1,$2,$3,$4,$5)
         on conflict (uid) do update set
           plan = case when excluded.exp > mn_passes.exp and (excluded.plan = 'max' or mn_passes.plan = 'pro') then excluded.plan else mn_passes.plan end,
           exp = greatest(mn_passes.exp, excluded.exp),
           source = case when excluded.exp > mn_passes.exp then excluded.source else mn_passes.source end,
           updated_at = excluded.updated_at",
        vec![json!(uid), json!(plan), json!(exp), json!(source), json!(now)]).await?;
    // A paid pass bought with Stars is recorded once as an admin event; the site
    // reads the admin ledger from here instead of polling Telegram's updates.
    if source == "stars" {
        execute(&state,
            "insert into mn_events (at, uid, role, kind, target, detail) values ($1,$2,$3,'pass_purchase',$4,$5::jsonb)",
            vec![json!(now), json!(uid), json!(plan), json!(plan), json!({"exp": exp})]).await?;
    }
    // A stored paid pass means this invited visitor converted.
    execute(&state, "update mn_referrals set converted = true where invited = $1", vec![json!(uid)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

/// `GET /payments`: Stars purchases recorded when the bot stored a pass, newest first.
pub async fn payments(State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let rows = all(&state,
        "select at, uid, target from mn_events where kind='pass_purchase' order by at desc limit 1000",
        vec![]).await?;
    let values: Vec<Value> = rows.iter().map(|row| {
        let at: i64 = row.get(0);
        let date = if at > 1_000_000_000_000 { at } else { at * 1000 };
        json!({
            "payload": format!("mn:{}:{}", row.get::<String, _>(2), row.get::<i64, _>(1)),
            "date": date
        })
    }).collect();
    Ok(http::ok(json!({"payments": values})))
}

pub async fn editor_invite_get(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let code = one(&query, "code").unwrap_or("");
    let rows = all(&state,
        "select telegram_id, created_by, created_at, expires_at, used_at, revoked_at, username
         from mn_editor_invites where code=$1", vec![json!(code)]).await?;
    let Some(row) = rows.first() else {
        return Ok(http::not_found());
    };
    Ok(http::ok(json!({
        "telegramId": row.get::<i64, _>(0), "createdBy": row.get::<i64, _>(1),
        "createdAt": row.get::<i64, _>(2), "expiresAt": row.get::<i64, _>(3),
        "usedAt": row.get::<Option<i64>, _>(4), "revokedAt": row.get::<Option<i64>, _>(5),
        "username": row.get::<Option<String>, _>(6)
    })))
}

pub async fn editor_invite_post(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let code = data.get("code").and_then(Value::as_str).unwrap_or("");
    let telegram = data.get("telegramId").and_then(Value::as_i64).unwrap_or(0);
    let created_by = data.get("createdBy").and_then(Value::as_i64).unwrap_or(0);
    if code.is_empty() || telegram == 0 || created_by == 0 {
        return Ok(http::bad_request("missing fields"));
    }
    let days = data.get("days").and_then(Value::as_i64).unwrap_or(7).clamp(1, 90);
    let username = data.get("username").and_then(Value::as_str).unwrap_or("").trim();
    let username = if username.is_empty() { None } else { Some(username) };
    let time = now();
    execute(&state,
        "insert into mn_editor_invites (code, telegram_id, created_by, created_at, expires_at, username)
         values ($1,$2,$3,$4,$5,$6) on conflict (code) do update set
         telegram_id=excluded.telegram_id, created_by=excluded.created_by,
         created_at=excluded.created_at, expires_at=excluded.expires_at,
         username=excluded.username, used_at=null, revoked_at=null",
        vec![json!(code), json!(telegram), json!(created_by), json!(time),
             json!(time + days * 86400), json!(username)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn editor_invites(State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let rows = all(&state,
        "select code, telegram_id, created_by, created_at, expires_at, used_at, revoked_at, username
         from mn_editor_invites order by created_at desc limit 100", vec![]).await?;
    let values: Vec<Value> = rows.iter().map(|row| json!({
        "code": row.get::<String, _>(0), "telegramId": row.get::<i64, _>(1),
        "createdBy": row.get::<i64, _>(2), "createdAt": row.get::<i64, _>(3),
        "expiresAt": row.get::<i64, _>(4), "usedAt": row.get::<Option<i64>, _>(5),
        "revokedAt": row.get::<Option<i64>, _>(6), "username": row.get::<Option<String>, _>(7)
    })).collect();
    Ok(http::ok(json!({"invites": values})))
}

pub async fn editor_invite_redeem(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let code = data.get("code").and_then(Value::as_str).unwrap_or("");
    let telegram = data.get("telegramId").and_then(Value::as_i64).unwrap_or(0);
    let count = execute(&state,
        "update mn_editor_invites set used_at=$1 where code=$2 and telegram_id=$3
         and used_at is null and revoked_at is null and expires_at > $1",
        vec![json!(now()), json!(code), json!(telegram)]).await?;
    if count == 0 { return Ok(http::conflict("invite unavailable")); }
    Ok(http::ok(json!({"ok": true})))
}

pub async fn editor_invite_revoke(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let code = data.get("code").and_then(Value::as_str).unwrap_or("");
    execute(&state,
        "update mn_editor_invites set revoked_at=$1 where code=$2 and revoked_at is null",
        vec![json!(now()), json!(code)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

/// Epoch seconds as a JSON timestamp in milliseconds, or null when open.
fn stamp(seconds: i64) -> Value {
    if seconds > 0 { json!(seconds * 1000) } else { Value::Null }
}

/// A gift definition from a create/edit body. Times arrive in milliseconds and
/// are stored in seconds, like every other gift timestamp; 0 means "open".
struct GiftInput {
    code: String,
    kind: String,
    days: i64,
    max_uses: i64,
    valid_from: i64,
    valid_until: i64,
}

fn gift_input(data: &Value) -> Option<GiftInput> {
    let code = data.get("code").and_then(Value::as_str).unwrap_or("").trim().to_string();
    let kind = data.get("kind").and_then(Value::as_str).unwrap_or("pro").to_string();
    let code_ok = (4..=64).contains(&code.len())
        && code.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if !code_ok || !["pro", "max", "reset"].contains(&kind.as_str()) {
        return None;
    }
    let days = data.get("days").and_then(Value::as_i64).unwrap_or(1).clamp(1, 90);
    let max_uses = data.get("maxUses").and_then(Value::as_i64).unwrap_or(1).clamp(0, 1_000_000);
    let seconds = |key: &str| {
        data.get(key).and_then(Value::as_i64).filter(|v| *v > 0).map(|ms| ms / 1000).unwrap_or(0)
    };
    let (valid_from, valid_until) = (seconds("validFrom"), seconds("validUntil"));
    if valid_from > 0 && valid_until > 0 && valid_until <= valid_from {
        return None;
    }
    Some(GiftInput { code, kind, days, max_uses, valid_from, valid_until })
}

pub async fn gift_get(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let rows = all(&state,
        "select c.kind, c.days, c.max_uses, c.valid_from, c.valid_until,
           (select count(*) from mn_gift_claims cl where cl.code = c.code)
         from mn_gift_codes c where c.code=$1",
        vec![json!(one(&query, "code").unwrap_or(""))]).await?;
    let Some(row) = rows.first() else {
        return Ok(http::not_found());
    };
    Ok(http::ok(json!({
        "kind": row.get::<String, _>(0),
        "days": row.get::<i32, _>(1),
        "maxUses": row.get::<i32, _>(2),
        "validFrom": stamp(row.get::<i64, _>(3)),
        "validUntil": stamp(row.get::<i64, _>(4)),
        "uses": row.get::<i64, _>(5)
    })))
}

pub async fn gift_create(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let Some(gift) = gift_input(&data) else {
        return Ok(http::bad_request("invalid gift"));
    };
    let created = execute(&state,
        "insert into mn_gift_codes (code, kind, days, created_at, max_uses, valid_from, valid_until)
         values ($1,$2,$3::integer,$4,$5::integer,$6::bigint,$7::bigint)
         on conflict (code) do nothing",
        vec![json!(gift.code), json!(gift.kind), json!(gift.days), json!(now()),
             json!(gift.max_uses), json!(gift.valid_from), json!(gift.valid_until)]).await?;
    Ok(if created == 0 { http::conflict("gift exists") } else { http::ok(json!({"ok": true})) })
}

/// Change a code's gift, days, claim limit or validity window without touching its claims.
pub async fn gift_update(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let Some(gift) = gift_input(&data) else {
        return Ok(http::bad_request("invalid gift"));
    };
    let updated = execute(&state,
        "update mn_gift_codes set kind=$2, days=$3::integer, max_uses=$4::integer,
           valid_from=$5::bigint, valid_until=$6::bigint where code=$1",
        vec![json!(gift.code), json!(gift.kind), json!(gift.days),
             json!(gift.max_uses), json!(gift.valid_from), json!(gift.valid_until)]).await?;
    Ok(if updated == 0 { http::not_found() } else { http::ok(json!({"ok": true})) })
}

/// Claim one use of a code: checked inside a row lock, so the last use cannot go to two people.
pub async fn gift_redeem(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let code = data.get("code").and_then(Value::as_str).unwrap_or("").to_string();
    let uid = data.get("uid").and_then(Value::as_str).unwrap_or("").to_string();
    if code.is_empty() || uid.is_empty() {
        return Ok(http::bad_request("missing fields"));
    }
    let at = now();
    let mut tx = state.pool.begin().await?;
    let row = dbutil::query(
        "select kind, days, max_uses, valid_from, valid_until from mn_gift_codes where code=$1 for update",
        vec![Param::Text(code.clone())],
    ).fetch_optional(&mut *tx).await?;
    let Some(row) = row else {
        return Ok(http::not_found());
    };
    let kind: String = row.get(0);
    let days: i32 = row.get(1);
    let max_uses: i32 = row.get(2);
    let (from, until): (i64, i64) = (row.get(3), row.get(4));
    if from > 0 && at < from {
        return Ok(http::conflict("not-started"));
    }
    if until > 0 && at > until {
        return Ok(http::conflict("expired"));
    }
    let claimed: i64 = dbutil::query(
        "select count(*) from mn_gift_claims where code=$1 and uid=$2",
        vec![Param::Text(code.clone()), Param::Text(uid.clone())],
    ).fetch_one(&mut *tx).await?.get(0);
    if claimed > 0 {
        return Ok(http::conflict("claimed"));
    }
    if max_uses > 0 {
        let used: i64 = dbutil::query(
            "select count(*) from mn_gift_claims where code=$1",
            vec![Param::Text(code.clone())],
        ).fetch_one(&mut *tx).await?.get(0);
        if used >= i64::from(max_uses) {
            return Ok(http::conflict("exhausted"));
        }
    }
    dbutil::query(
        "insert into mn_gift_claims (code, uid, claimed_at) values ($1,$2,$3)",
        vec![Param::Text(code), Param::Text(uid), Param::I64(at)],
    ).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(http::ok(json!({"kind": kind, "days": days})))
}

/// Admin gift list: every code with its claim count, newest first.
pub async fn gift_list(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let pattern = crate::users::search_pattern(one(&query, "q"));
    let rows = all(&state,
        "select c.code, c.kind, c.days, c.max_uses, c.valid_from, c.valid_until, c.created_at,
           count(cl.id), max(cl.claimed_at)
         from mn_gift_codes c left join mn_gift_claims cl on cl.code = c.code
         where $1 = '%%' or c.code ilike $1
         group by c.code order by c.created_at desc limit 500",
        vec![json!(pattern)]).await?;
    let gifts: Vec<Value> = rows.iter().map(|row| json!({
        "code": row.get::<String, _>(0),
        "kind": row.get::<String, _>(1),
        "days": row.get::<i32, _>(2),
        "maxUses": row.get::<i32, _>(3),
        "validFrom": stamp(row.get::<i64, _>(4)),
        "validUntil": stamp(row.get::<i64, _>(5)),
        "createdAt": row.get::<i64, _>(6) * 1000,
        "uses": row.get::<i64, _>(7),
        "lastClaimAt": row.get::<Option<i64>, _>(8).map(|at| at * 1000)
    })).collect();
    Ok(http::ok(json!({"gifts": gifts})))
}

/// Admin detail of one gift: its definition, every claim with an account name
/// where one is known, and the claims per day for the chart.
pub async fn gift_detail(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let code = one(&query, "code").unwrap_or("").to_string();
    let rows = all(&state,
        "select c.code, c.kind, c.days, c.max_uses, c.valid_from, c.valid_until, c.created_at,
           (select count(*) from mn_gift_claims cl where cl.code = c.code),
           (select max(claimed_at) from mn_gift_claims cl where cl.code = c.code)
         from mn_gift_codes c where c.code=$1",
        vec![json!(code)]).await?;
    let Some(row) = rows.first() else {
        return Ok(http::not_found());
    };
    let claims = all(&state,
        "select uid, claimed_at from mn_gift_claims where code=$1 order by claimed_at desc limit 1000",
        vec![json!(code)]).await?;
    // The latest login event names each numeric account; text ids stay as they are.
    let numeric: Vec<String> = claims.iter()
        .filter_map(|claim| claim.get::<String, _>(0).parse::<i64>().ok().map(|id| id.to_string()))
        .collect();
    let mut names: HashMap<i64, String> = HashMap::new();
    if !numeric.is_empty() {
        let logins = dbutil::query(
            "select distinct on (uid) uid, detail from mn_events
             where kind='login' and uid::text = any($1) order by uid, at desc",
            vec![Param::TextArray(numeric)],
        ).fetch_all(&state.pool).await?;
        for login in &logins {
            if let Some(name) = login.get::<Value, _>(1).get("name").and_then(Value::as_str) {
                names.insert(login.get(0), name.to_string());
            }
        }
    }
    let claims: Vec<Value> = claims.iter().map(|claim| {
        let uid: String = claim.get(0);
        let name = uid.parse::<i64>().ok().and_then(|id| names.get(&id).cloned());
        json!({"uid": uid, "name": name, "claimedAt": claim.get::<i64, _>(1) * 1000})
    }).collect();
    let daily = all(&state,
        "select (claimed_at / 86400) * 86400, count(*) from mn_gift_claims
         where code=$1 group by 1 order by 1", vec![json!(code)]).await?;
    Ok(http::ok(json!({
        "gift": {
            "code": row.get::<String, _>(0),
            "kind": row.get::<String, _>(1),
            "days": row.get::<i32, _>(2),
            "maxUses": row.get::<i32, _>(3),
            "validFrom": stamp(row.get::<i64, _>(4)),
            "validUntil": stamp(row.get::<i64, _>(5)),
            "createdAt": row.get::<i64, _>(6) * 1000,
            "uses": row.get::<i64, _>(7),
            "lastClaimAt": row.get::<Option<i64>, _>(8).map(|at| json!(at * 1000)).unwrap_or(Value::Null)
        },
        "claims": claims,
        "daily": daily.iter().map(|day| json!({
            "day": day.get::<i64, _>(0) * 1000,
            "count": day.get::<i64, _>(1)
        })).collect::<Vec<_>>()
    })))
}

/// Store the account's display identity for the admin overview. Telegram's
/// first name is mandatory there; the username is optional.
pub async fn user_profile(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let uid = data.get("uid").and_then(Value::as_i64).unwrap_or(0);
    if uid <= 0 {
        return Ok(http::bad_request("invalid uid"));
    }
    let first_name = data.get("firstName").and_then(Value::as_str).unwrap_or("").trim();
    let raw_user = data.get("username").and_then(Value::as_str).unwrap_or("").trim();
    let username = raw_user.strip_prefix('@').unwrap_or(raw_user);
    let username_ok = username.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
    if first_name.chars().count() > 64 || username.chars().count() > 64 || !username_ok {
        return Ok(http::bad_request("invalid profile"));
    }
    execute(&state,
        "insert into mn_user_profiles (uid, first_name, username, updated_at) values ($1,$2,$3,$4)
         on conflict (uid) do update set first_name=excluded.first_name,
           username=coalesce(excluded.username, mn_user_profiles.username),
           updated_at=excluded.updated_at",
        vec![json!(uid), json!(first_name),
             if username.is_empty() { Value::Null } else { json!(username) }, json!(now())]).await?;
    Ok(http::ok(json!({"ok": true})))
}

/// Ends an account: the stored subscription (role), sessions, personal rows
/// and authored short links. Gift redemptions are anonymised, not dropped, so
/// the codes stay auditable.
pub async fn account_delete(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let text = |key: &str| data.get(key).and_then(Value::as_str).unwrap_or("").trim().to_string();
    let (subject, user) = (text("subject"), text("userId"));
    let uid = data.get("uid").and_then(Value::as_i64).unwrap_or(0);
    if user.is_empty() && subject.is_empty() {
        return Ok(http::bad_request("missing fields"));
    }
    // Every key the account may appear under: the session subject (tg:<id> or
    // email:<address>), the viewer id and the numeric id.
    let subjects: Vec<String> = [subject, user.clone(), format!("tg:{uid}"), format!("email:{user}")]
        .into_iter()
        .filter(|s| !s.is_empty() && s != "tg:0" && s != "email:")
        .collect();
    let mut tx = state.pool.begin().await?;
    for (sql, params) in account_delete_steps(subjects, &user, uid) {
        dbutil::query(sql, params).execute(&mut *tx).await?;
    }
    tx.commit().await?;
    Ok(http::ok(json!({"ok": true})))
}

/// The statements that end an account, in order, with their parameters. They
/// run in one transaction, so a failing step leaves the account untouched.
fn account_delete_steps(subjects: Vec<String>, user: &str, uid: i64) -> Vec<(&'static str, Vec<Param>)> {
    let text = |value: &str| Param::Text(value.to_string());
    let mut steps: Vec<(&'static str, Vec<Param>)> = vec![
        // A text[]: a JSON array would bind as text and fail the whole deletion.
        ("delete from mn_roles where subject = any($1)", vec![Param::TextArray(subjects.clone())]),
        ("delete from mn_ai_keys where subject = any($1)", vec![Param::TextArray(subjects)]),
        ("delete from sessions where user_id=$1", vec![text(user)]),
        ("delete from mn_favorites where user_id=$1", vec![text(user)]),
        ("delete from mn_push_subscriptions where user_id=$1", vec![text(user)]),
        ("delete from mn_editor_invites where telegram_id=$1", vec![Param::I64(uid)]),
        ("delete from mn_passes where uid=$1", vec![Param::I64(uid)]),
        ("delete from mn_fwd_clicks where link_id in (select id from mn_fwd_links where author=$1)",
         vec![text(user)]),
        ("delete from mn_fwd_links where author=$1", vec![text(user)]),
        ("update mn_gift_codes set redeemed_by='deleted' where redeemed_by in ($1, $2)",
         vec![text(user), Param::Text(uid.to_string())]),
        ("update mn_gift_claims set uid='deleted' where uid in ($1, $2)",
         vec![text(user), Param::Text(uid.to_string())]),
    ];
    if uid > 0 {
        // Never touch the uid-0 rows that belong to no one.
        steps.extend([
            ("delete from mn_usage where uid=$1", vec![Param::I64(uid)]),
            ("delete from mn_user_profiles where uid=$1", vec![Param::I64(uid)]),
            ("delete from mn_rewards where uid=$1", vec![Param::I64(uid)]),
            ("delete from mn_events where uid=$1", vec![Param::I64(uid)]),
            ("delete from mn_referrals where referrer=$1 or invited=$1", vec![Param::I64(uid)]),
            ("delete from users where id=$1 or telegram_id=$2", vec![text(user), Param::I64(uid)]),
        ]);
    } else {
        steps.push(("delete from users where id=$1", vec![text(user)]));
    }
    steps
}

fn subscription_json(row: &PgRow, with_user: bool) -> Value {
    let mut map = serde_json::Map::new();
    if with_user { map.insert("userId".into(), json!(row.get::<String, _>(0))); }
    let offset = if with_user { 1 } else { 0 };
    map.insert("endpoint".into(), json!(row.get::<String, _>(offset)));
    map.insert("p256dh".into(), json!(row.get::<String, _>(offset + 1)));
    map.insert("auth".into(), json!(row.get::<String, _>(offset + 2)));
    map.insert("plan".into(), json!(row.get::<String, _>(offset + 3)));
    Value::Object(map)
}

pub async fn push_all(State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let rows = all(&state,
        "select user_id, endpoint, p256dh, auth, plan from mn_push_subscriptions order by created_at",
        vec![]).await?;
    let values: Vec<Value> = rows.iter().map(|row| subscription_json(row, true)).collect();
    Ok(http::ok(json!({"subscriptions": values})))
}

pub async fn push_get(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let user = one(&query, "userId").unwrap_or("");
    if user.is_empty() { return Ok(http::bad_request("missing userId")); }
    let rows = all(&state,
        "select endpoint, p256dh, auth, plan from mn_push_subscriptions where user_id=$1 order by created_at",
        vec![json!(user)]).await?;
    let values: Vec<Value> = rows.iter().map(|row| subscription_json(row, false)).collect();
    Ok(http::ok(json!({"subscriptions": values})))
}

pub async fn push_post(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let field = |name: &str| data.get(name).and_then(Value::as_str).unwrap_or("");
    if field("userId").is_empty() || field("endpoint").is_empty()
        || field("p256dh").is_empty() || field("auth").is_empty() {
        return Ok(http::bad_request("missing fields"));
    }
    execute(&state,
        "insert into mn_push_subscriptions (user_id, endpoint, p256dh, auth, plan, created_at)
         values ($1,$2,$3,$4,$5,$6) on conflict (user_id, endpoint) do update set
         p256dh=excluded.p256dh, auth=excluded.auth, plan=excluded.plan",
        vec![json!(field("userId")), json!(field("endpoint")), json!(field("p256dh")),
             json!(field("auth")), json!(field("plan")), json!(now())]).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn push_plan(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let user = data.get("userId").and_then(Value::as_str).unwrap_or("");
    let plan = data.get("plan").and_then(Value::as_str).unwrap_or("");
    if user.is_empty() || plan.is_empty() { return Ok(http::bad_request("missing fields")); }
    execute(&state,
        "update mn_push_subscriptions set plan=$2 where user_id=$1 and plan <> $2",
        vec![json!(user), json!(plan)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn push_delete(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let endpoint = one(&query, "endpoint").unwrap_or("");
    execute(&state, "delete from mn_push_subscriptions where endpoint=$1", vec![json!(endpoint)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn favorites_get(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let user = one(&query, "userId").unwrap_or("");
    if user.is_empty() { return Ok(http::bad_request("missing userId")); }
    let rows = all(&state, "select channel_id from mn_favorites where user_id=$1 order by channel_id",
        vec![json!(user)]).await?;
    let ids: Vec<i64> = rows.iter().map(|row| row.get(0)).collect();
    Ok(http::ok(json!({"ids": ids})))
}

pub async fn favorite_post(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let user = data.get("userId").and_then(Value::as_str).unwrap_or("");
    let channel = data.get("channelId").and_then(Value::as_i64).unwrap_or(0);
    if user.is_empty() || channel == 0 {
        return Ok(http::bad_request("missing fields"));
    }
    execute(&state, "insert into mn_favorites (user_id, channel_id) values ($1,$2) on conflict do nothing",
        vec![json!(user), json!(channel)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn favorite_delete(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let user = one(&query, "userId").unwrap_or("");
    let channel = one(&query, "channelId").and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
    execute(&state, "delete from mn_favorites where user_id=$1 and channel_id=$2",
        vec![json!(user), json!(channel)]).await?;
    Ok(http::ok(json!({"ok": true})))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pass_expiries_from_both_units_become_millis() {
        assert_eq!(pass_exp_millis(1_800_000_000), 1_800_000_000_000);
        assert_eq!(pass_exp_millis(1_800_000_000_000), 1_800_000_000_000);
        assert_eq!(pass_exp_millis(0), 0);
        let now = chrono::Utc::now().timestamp_millis();
        let converted = pass_exp_millis(now / 1000);
        assert!(converted <= now && now - converted < 1000);
    }

    #[test]
    fn account_deletion_binds_subject_lists_as_arrays() {
        let subjects = vec!["tg:7".to_string(), "u1".to_string()];
        let steps = account_delete_steps(subjects.clone(), "u1", 7);
        for (sql, params) in &steps {
            if sql.contains("any($1)") {
                assert!(matches!(&params[0], Param::TextArray(list) if *list == subjects), "{sql}");
            }
            // Every placeholder has a parameter.
            let highest = (1..=params.len()).rev().find(|n| sql.contains(&format!("${n}")));
            assert_eq!(highest, Some(params.len()), "{sql}");
        }
        assert!(steps.iter().any(|(sql, _)| sql.starts_with("delete from users where id=$1 or")));
        // Stored AI provider keys end with the account.
        assert!(steps.iter().any(|(sql, _)| sql.contains("mn_ai_keys")));
    }

    #[test]
    fn account_deletion_without_uid_keeps_the_shared_rows() {
        let steps = account_delete_steps(vec!["u1".to_string()], "u1", 0);
        assert!(!steps.iter().any(|(sql, _)| sql.contains("mn_usage") || sql.contains("mn_events")));
        assert_eq!(steps.last().map(|(sql, _)| *sql), Some("delete from users where id=$1"));
    }
}
