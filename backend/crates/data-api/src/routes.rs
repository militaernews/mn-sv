//! Site endpoints. Every query is fixed and parameterised; no client SQL.

use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use axum::extract::{Query, State};
use axum::response::Response;
use axum::Json;
use chrono::{DateTime, Duration, Utc};
use serde_json::{json, Value};
use sqlx::Row;
use sqlx::postgres::PgRow;

use crate::dbutil::{self, all, execute, ApiResult, Param};
use crate::AppState;
use mn_core::http;

type Params = HashMap<String, String>;

fn now() -> i64 { Utc::now().timestamp() }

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
    let count = execute(&state,
        "insert into mn_rewards (uid, kind, granted_at) values ($1, 'referral10', $2) on conflict do nothing",
        vec![json!(user), json!(now())]).await?;
    Ok(http::ok(json!({"granted": count > 0})))
}

fn event_seconds(at: i64) -> f64 {
    if at > 1_000_000_000_000 { at as f64 / 1000.0 } else { at as f64 }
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
    let today = Utc::now().date_naive();
    let mut series: Vec<(String, usize)> = (0..days).rev()
        .map(|offset| ((today - Duration::days(offset)).format("%Y-%m-%d").to_string(), 0))
        .collect();
    let cutoff = cutoff_seconds as f64;
    let mut total = 0;
    let mut by_kind: HashMap<String, usize> = HashMap::new();
    let mut by_role: HashMap<String, usize> = HashMap::new();
    let mut by_target: HashMap<String, usize> = HashMap::new();
    let mut users = HashSet::new();
    let mut recent = Vec::new();
    for row in &rows {
        let at: i64 = row.get(0);
        let seconds = event_seconds(at);
        if seconds < cutoff { continue; }
        total += 1;
        let day = DateTime::from_timestamp(seconds as i64, 0)
            .unwrap_or_else(Utc::now).format("%Y-%m-%d").to_string();
        if let Some(entry) = series.iter_mut().find(|(date, _)| *date == day) { entry.1 += 1; }
        let uid: i64 = row.get(1);
        let role: String = row.get(2);
        let kind: String = row.get(3);
        let target: String = row.get(4);
        let detail: Value = row.get(5);
        *by_kind.entry(kind.clone()).or_default() += 1;
        *by_role.entry(role.clone()).or_default() += 1;
        *by_target.entry(target.clone()).or_default() += 1;
        if uid != 0 { users.insert(uid); }
        if recent.len() < 50 {
            recent.push(json!({"at": at, "uid": uid, "role": role, "kind": kind,
                "target": target, "detail": detail}));
        }
    }
    let ranked = |map: HashMap<String, usize>| -> Vec<Value> {
        let mut items: Vec<(String, usize)> = map.into_iter().collect();
        items.sort_by(|a, b| b.1.cmp(&a.1));
        items.into_iter().map(|(name, count)| json!([name, count])).collect()
    };
    let by_kind = ranked(by_kind);
    let by_role = ranked(by_role);
    let mut by_target = ranked(by_target);
    by_target.truncate(10);
    Ok(http::ok(json!({
        // Events of the window, like every other figure here.
        "total": total, "uniqueUsers": users.len(),
        "series": series.into_iter().map(|(date, count)| json!({"date": date, "count": count})).collect::<Vec<_>>(),
        "byKind": by_kind, "byRole": by_role, "byTarget": by_target, "recent": recent
    })))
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
    let role = rows.first().map(|row| row.get::<String, _>(0));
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
        "plan": row.get::<String, _>(0), "exp": row.get::<i64, _>(1),
        "source": row.get::<String, _>(2), "updatedAt": row.get::<i64, _>(3)
    }));
    Ok(http::ok(json!({"pass": pass})))
}

/// `POST /pass`: store the pass a Stars payment bought. The longest expiry wins,
/// so a repeated or out-of-order payment never shortens a running pass.
pub async fn pass_post(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let uid = data.get("uid").and_then(Value::as_i64).unwrap_or(0);
    let plan = data.get("plan").and_then(Value::as_str).unwrap_or("");
    let exp = data.get("exp").and_then(Value::as_i64).unwrap_or(0);
    let source = data.get("source").and_then(Value::as_str).unwrap_or("stars");
    let now = now();
    if uid <= 0 || !["pro", "max"].contains(&plan) || exp <= now {
        return Ok(http::bad_request("invalid pass"));
    }
    execute(&state,
        "insert into mn_passes (uid, plan, exp, source, updated_at) values ($1,$2,$3,$4,$5)
         on conflict (uid) do update set
           plan = case when excluded.exp > mn_passes.exp then excluded.plan else mn_passes.plan end,
           exp = greatest(mn_passes.exp, excluded.exp),
           source = case when excluded.exp > mn_passes.exp then excluded.source else mn_passes.source end,
           updated_at = excluded.updated_at",
        vec![json!(uid), json!(plan), json!(exp), json!(source), json!(now)]).await?;
    Ok(http::ok(json!({"ok": true})))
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

pub async fn gift_get(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let rows = all(&state,
        "select kind, days, redeemed_by, redeemed_at from mn_gift_codes where code=$1",
        vec![json!(one(&query, "code").unwrap_or(""))]).await?;
    let Some(row) = rows.first() else {
        return Ok(http::not_found());
    };
    Ok(http::ok(json!({
        "kind": row.get::<String, _>(0), "days": row.get::<i32, _>(1),
        "redeemedBy": row.get::<Option<String>, _>(2), "redeemedAt": row.get::<Option<i64>, _>(3)
    })))
}

pub async fn gift_create(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let code = data.get("code").and_then(Value::as_str).unwrap_or("");
    let kind = data.get("kind").and_then(Value::as_str).unwrap_or("pro");
    if code.is_empty() || !["pro", "max", "reset"].contains(&kind) {
        return Ok(http::bad_request("invalid gift"));
    }
    let days = data.get("days").and_then(Value::as_i64).unwrap_or(1).clamp(1, 90);
    execute(&state,
        "insert into mn_gift_codes (code, kind, days, created_at) values ($1,$2,$3::bigint,$4)
         on conflict (code) do update set kind=excluded.kind, days=excluded.days",
        vec![json!(code), json!(kind), json!(days), json!(now())]).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn gift_redeem(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let code = data.get("code").and_then(Value::as_str).unwrap_or("");
    let uid = data.get("uid").and_then(Value::as_str).unwrap_or("");
    if code.is_empty() || uid.is_empty() {
        return Ok(http::bad_request("missing fields"));
    }
    // One statement claims the code and reads it back, so there is no window
    // in which the row could change between the two.
    let rows = all(&state,
        "update mn_gift_codes set redeemed_by=$1, redeemed_at=$2 where code=$3 and redeemed_by is null
         returning kind, days",
        vec![json!(uid), json!(now()), json!(code)]).await?;
    let Some(row) = rows.first() else { return Ok(http::conflict("already redeemed")); };
    Ok(http::ok(json!({
        "kind": row.get::<String, _>(0), "days": row.get::<i32, _>(1)
    })))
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
        ("delete from mn_roles where subject = any($1)", vec![Param::TextArray(subjects)]),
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
    ];
    if uid > 0 {
        // Never touch the uid-0 rows that belong to no one.
        steps.extend([
            ("delete from mn_usage where uid=$1", vec![Param::I64(uid)]),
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
    }

    #[test]
    fn account_deletion_without_uid_keeps_the_shared_rows() {
        let steps = account_delete_steps(vec!["u1".to_string()], "u1", 0);
        assert!(!steps.iter().any(|(sql, _)| sql.contains("mn_usage") || sql.contains("mn_events")));
        assert_eq!(steps.last().map(|(sql, _)| *sql), Some("delete from users where id=$1"));
    }
}
