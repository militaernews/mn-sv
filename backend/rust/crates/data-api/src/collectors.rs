//! Admin overview of the Newsmix collector accounts and the sources they follow.
//!
//! The collector writes `mn_collector_status`, `mn_collector_daily` and
//! `mn_collector_runs` itself (created with IF NOT EXISTS on its side), so every
//! query first checks which of these tables exist and leaves missing parts empty.
//! Account secrets (`api_hash`, phone number, password) are never selected.

use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use axum::extract::{Query, State};
use axum::response::Response;
use axum::Json;
use chrono::Utc;
use serde_json::{json, Value};
use sqlx::Row;

use crate::dbutil::{all, execute, row_to_json, ApiResult};
use crate::users::search_pattern;
use crate::AppState;
use mn_core::http;

type Params = HashMap<String, String>;

/// A status older than this counts as unhealthy (the collector reports every 15 minutes).
pub const HEALTHY_WITHIN_S: i64 = 30 * 60;
pub const PAGE_SIZE: i64 = 50;
/// Most sources one assignment may move.
pub const MAX_ASSIGN: usize = 1000;

/// Whether a status written at `updated_at` (unix seconds) is recent enough.
pub fn healthy(updated_at: Option<i64>, now: i64) -> bool {
    updated_at.is_some_and(|at| now - at <= HEALTHY_WITHIN_S)
}

/// Zero-based page number from the query.
pub fn page(raw: Option<&str>) -> i64 {
    raw.and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(0).clamp(0, 10_000)
}

/// Account filter: `none` for sources without an account, a number for one account.
#[derive(Debug, PartialEq, Eq)]
pub enum AccountFilter {
    Any,
    Unassigned,
    Account(i64),
}

pub fn account_filter(raw: Option<&str>) -> AccountFilter {
    match raw.map(str::trim) {
        Some("none") => AccountFilter::Unassigned,
        Some(value) => value.parse::<i64>().ok().filter(|id| *id > 0).map(AccountFilter::Account).unwrap_or(AccountFilter::Any),
        None => AccountFilter::Any,
    }
}

/// Channel ids from an assignment body: a non-empty list of integers, deduplicated.
pub fn channel_ids(value: Option<&Value>) -> Option<Vec<i64>> {
    let items = value?.as_array()?;
    if items.is_empty() || items.len() > MAX_ASSIGN {
        return None;
    }
    let mut seen = HashSet::new();
    let mut ids = Vec::with_capacity(items.len());
    for item in items {
        let id = item.as_i64().or_else(|| item.as_str().and_then(|s| s.trim().parse().ok()))?;
        if seen.insert(id) {
            ids.push(id);
        }
    }
    Some(ids)
}

/// Lower-cased names from the collector's comma-separated `missing_sample`.
pub fn missing_names(sample: Option<&str>) -> HashSet<String> {
    sample
        .unwrap_or("")
        .split(',')
        .map(|name| name.trim().trim_start_matches('@').to_lowercase())
        .filter(|name| !name.is_empty())
        .collect()
}

async fn existing(state: &AppState) -> ApiResult<HashSet<String>> {
    let rows = all(state,
        "select name from unnest(array['mn_collector_status','mn_collector_daily','mn_collector_runs','mn_source_profiles']) as name
         where to_regclass(name) is not null", vec![]).await?;
    Ok(rows.iter().map(|row| row.get::<String, _>(0)).collect())
}

/// `GET /admin/collectors`: every account with its status, source counts and
/// posts per day, plus the latest crawl runs.
pub async fn overview(State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let tables = existing(&state).await?;
    let now = Utc::now().timestamp();

    let accounts = all(&state, "select api_id::bigint as api_id, name::text as name from accounts order by name", vec![]).await?;
    let counts = all(&state,
        "select api_id::bigint as api_id, count(*)::bigint as assigned, count(*) filter (where is_active)::bigint as active
         from sources group by api_id", vec![]).await?;
    let mut by_account: HashMap<Option<i64>, (i64, i64)> = HashMap::new();
    for row in &counts {
        by_account.insert(row.get::<Option<i64>, _>(0), (row.get::<i64, _>(1), row.get::<i64, _>(2)));
    }

    let mut status: HashMap<i64, Value> = HashMap::new();
    if tables.contains("mn_collector_status") {
        for row in all(&state,
            "select api_id::bigint as api_id, user_id::bigint as \"userId\", username, premium, channels, supergroups, groups,
                    slot_limit as \"slotLimit\", sources_missing as \"sourcesMissing\", missing_sample as \"missingSample\",
                    last_error as \"lastError\", updated_at::bigint as \"updatedAt\"
             from mn_collector_status", vec![]).await?.iter() {
            status.insert(row.get::<i64, _>(0), row_to_json(row));
        }
    }

    let mut daily: HashMap<i64, Vec<Value>> = HashMap::new();
    if tables.contains("mn_collector_daily") {
        for row in all(&state,
            "select api_id::bigint, day::text, posts::bigint from mn_collector_daily
             where day >= current_date - 29 order by day", vec![]).await?.iter() {
            daily.entry(row.get::<i64, _>(0)).or_default()
                .push(json!({"day": row.get::<String, _>(1), "posts": row.get::<i64, _>(2)}));
        }
    }

    let runs = if tables.contains("mn_collector_runs") {
        all(&state,
            "select kind, started_at::bigint as \"startedAt\", finished_at::bigint as \"finishedAt\", done, failed, added
             from mn_collector_runs order by started_at desc limit 20", vec![]).await?
            .iter().map(row_to_json).collect::<Vec<_>>()
    } else {
        vec![]
    };

    let list: Vec<Value> = accounts.iter().map(|row| {
        let api_id = row.get::<i64, _>(0);
        let (assigned, active) = by_account.get(&Some(api_id)).copied().unwrap_or((0, 0));
        let status = status.get(&api_id).cloned();
        let updated_at = status.as_ref().and_then(|s| s.get("updatedAt")).and_then(Value::as_i64);
        let used = status.as_ref().map(|s| {
            s.get("channels").and_then(Value::as_i64).unwrap_or(0) + s.get("supergroups").and_then(Value::as_i64).unwrap_or(0)
        });
        let days = daily.remove(&api_id).unwrap_or_default();
        let total: i64 = days.iter().filter_map(|d| d.get("posts").and_then(Value::as_i64)).sum();
        json!({
            "apiId": api_id,
            "name": row.get::<String, _>(1),
            "assigned": assigned,
            "active": active,
            "status": status,
            "slotsUsed": used,
            "healthy": healthy(updated_at, now),
            "daily": days,
            "posts30d": total,
        })
    }).collect();
    let unassigned = by_account.get(&None).map(|(assigned, _)| *assigned).unwrap_or(0);

    Ok(http::ok(json!({
        "accounts": list,
        "unassigned": unassigned,
        "runs": runs,
        "tables": {
            "status": tables.contains("mn_collector_status"),
            "daily": tables.contains("mn_collector_daily"),
            "runs": tables.contains("mn_collector_runs"),
            "profiles": tables.contains("mn_source_profiles"),
        },
        "now": now,
    })))
}

/// `GET /admin/collectors/sources?api_id=&q=&active=&page=`: sources with their
/// account and crawl figures, `PAGE_SIZE` per page.
pub async fn sources(Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let tables = existing(&state).await?;
    let pattern = search_pattern(query.get("q").map(String::as_str));
    let filter = account_filter(query.get("api_id").map(String::as_str));
    let active = match query.get("active").map(String::as_str) {
        Some("1") => "and s.is_active",
        Some("0") => "and not s.is_active",
        _ => "",
    };
    let (account_sql, account_param) = match filter {
        AccountFilter::Any => ("and $3::bigint is null", Value::Null),
        AccountFilter::Unassigned => ("and s.api_id is null and $3::bigint is null", Value::Null),
        AccountFilter::Account(id) => ("and s.api_id = $3", json!(id)),
    };
    let profile_cols = if tables.contains("mn_source_profiles") {
        "p.subscribers, p.posts_per_day::float8 as \"postsPerDay\", p.crawled_at::bigint as \"crawledAt\""
    } else {
        "null::int as subscribers, null::float8 as \"postsPerDay\", null::bigint as \"crawledAt\""
    };
    let profile_join = if tables.contains("mn_source_profiles") {
        "left join mn_source_profiles p on p.channel_id = s.channel_id"
    } else {
        ""
    };
    let page = page(query.get("page").map(String::as_str));
    let filters = format!(
        "where ($1 = '%%' or s.channel_name ilike $1 or s.display_name ilike $1 or s.username ilike $1
                or s.channel_id::text like $1) {account_sql} {active}");
    let list_sql = format!(
        "select s.channel_id::bigint as \"channelId\", s.channel_name::text as \"channelName\",
                s.display_name::text as \"displayName\", s.username::text as username, s.api_id::bigint as \"apiId\",
                s.is_active as active, s.destination::bigint as destination, {profile_cols}
         from sources s {profile_join} {filters}
         order by s.is_active desc, coalesce(s.display_name, s.channel_name) limit $2 offset $4");
    let rows = all(&state, &list_sql,
        vec![json!(pattern), json!(PAGE_SIZE), account_param.clone(), json!(page * PAGE_SIZE)]).await?;
    let count_sql = format!("select count(*)::bigint from sources s {filters} and $2::bigint is null");
    let total = all(&state, &count_sql, vec![json!(pattern), Value::Null, account_param]).await?
        .first().map(|row| row.get::<i64, _>(0)).unwrap_or(0);

    // Which sources the collector reported as not joined (sample only).
    let mut missing: HashMap<i64, HashSet<String>> = HashMap::new();
    if tables.contains("mn_collector_status") {
        for row in all(&state, "select api_id::bigint, missing_sample from mn_collector_status", vec![]).await?.iter() {
            missing.insert(row.get::<i64, _>(0), missing_names(row.get::<Option<String>, _>(1).as_deref()));
        }
    }
    let list: Vec<Value> = rows.iter().map(|row| {
        let mut item = row_to_json(row);
        let account = item.get("apiId").and_then(Value::as_i64);
        let names = account.and_then(|id| missing.get(&id));
        let is_missing = names.is_some_and(|names| {
            ["username", "channelName", "displayName"].iter().any(|key| {
                item.get(*key).and_then(Value::as_str).is_some_and(|v| names.contains(&v.trim_start_matches('@').to_lowercase()))
            })
        });
        if let Some(map) = item.as_object_mut() {
            map.insert("missing".into(), json!(is_missing));
        }
        item
    }).collect();

    Ok(http::ok(json!({"sources": list, "total": total, "page": page, "pageSize": PAGE_SIZE})))
}

/// `POST /admin/collectors/assign {channel_ids, api_id}`: move sources to an account.
/// The collector joins them on its next status run.
pub async fn assign(State(state): State<Arc<AppState>>, Json(body): Json<Value>) -> ApiResult<Response> {
    let Some(ids) = channel_ids(body.get("channel_ids")) else {
        return Ok(http::bad_request("channel_ids must be a list of 1 to 1000 ids"));
    };
    let Some(api_id) = body.get("api_id").and_then(Value::as_i64) else {
        return Ok(http::bad_request("api_id is required"));
    };
    let exists = all(&state, "select 1 from accounts where api_id = $1", vec![json!(api_id)]).await?;
    if exists.is_empty() {
        return Ok(http::bad_request("unknown account"));
    }
    let list = ids.iter().map(i64::to_string).collect::<Vec<_>>().join(",");
    let moved = execute(&state,
        "update sources set api_id = $1 where channel_id = any(string_to_array($2, ',')::bigint[])",
        vec![json!(api_id), json!(list)]).await?;
    Ok(http::ok(json!({"moved": moved, "apiId": api_id})))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn health_needs_a_recent_status() {
        assert!(healthy(Some(1_000), 1_000 + HEALTHY_WITHIN_S));
        assert!(!healthy(Some(1_000), 1_001 + HEALTHY_WITHIN_S));
        assert!(!healthy(None, 1_000));
    }

    #[test]
    fn parses_pages_and_account_filters() {
        assert_eq!(page(None), 0);
        assert_eq!(page(Some("-2")), 0);
        assert_eq!(page(Some("3")), 3);
        assert_eq!(account_filter(None), AccountFilter::Any);
        assert_eq!(account_filter(Some("none")), AccountFilter::Unassigned);
        assert_eq!(account_filter(Some("24020245")), AccountFilter::Account(24020245));
        assert_eq!(account_filter(Some("x")), AccountFilter::Any);
        assert_eq!(account_filter(Some("0")), AccountFilter::Any);
    }

    #[test]
    fn validates_channel_id_lists() {
        assert_eq!(channel_ids(Some(&json!([-1001, "-1002", -1001]))), Some(vec![-1001, -1002]));
        assert_eq!(channel_ids(Some(&json!([]))), None);
        assert_eq!(channel_ids(Some(&json!(["abc"]))), None);
        assert_eq!(channel_ids(Some(&json!("-1001"))), None);
        assert_eq!(channel_ids(None), None);
        let too_many: Vec<i64> = (0..(MAX_ASSIGN as i64 + 1)).collect();
        assert_eq!(channel_ids(Some(&json!(too_many))), None);
    }

    #[test]
    fn reads_the_missing_sample() {
        let names = missing_names(Some(" @BasedIMINT, geoimint ,,"));
        assert!(names.contains("basedimint") && names.contains("geoimint"));
        assert_eq!(names.len(), 2);
        assert!(missing_names(None).is_empty());
    }
}
