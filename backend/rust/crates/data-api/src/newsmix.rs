//! Newsmix REST operations. Only whitelisted columns are ever written.

use std::sync::Arc;

use axum::extract::{OriginalUri, Path, Query, State};
use axum::response::Response;
use axum::Json;
use serde_json::{json, Map, Value};

use crate::dbutil::{self, ApiResult, Rows};
use crate::AppState;

type Params = std::collections::HashMap<String, String>;

const SOURCE_FIELDS: &str = "s.channel_id AS \"channelId\", s.channel_name AS \"channelName\", \
    s.display_name AS \"displayName\", s.username, s.bias, s.invite, s.avatar AS \"avatarFileId\", \
    s.description, s.rating, s.is_active AS \"isActive\", s.is_spread AS \"isSpread\", \
    d.name AS \"destinationName\", a.name AS \"accountName\"";
const SOURCE_JOINS: &str = "from sources s \
    left join destinations d on s.destination = d.channel_id \
    left join accounts a on s.api_id = a.account_id";

fn writable(table: &str, values: &Map<String, Value>) -> Map<String, Value> {
    let allowed: &[&str] = match table {
        "sources" => &["channel_id", "channel_name", "display_name", "username", "bias", "language",
            "invite", "api_id", "description", "rating", "destination", "detail_id", "is_active",
            "is_spread", "avatar"],
        "users" => &["id", "email", "telegram_id", "username", "picture", "is_admin", "created_at"],
        "sessions" => &["id", "user_id", "expires_at"],
        "files" => &["id", "key", "file_name", "content_type", "size_bytes", "uploaded_by", "uploaded_at"],
        "pending_edits" => &["id", "channel_id", "user_id", "channel_name", "username", "bias", "invite",
            "avatar", "bloats", "status", "created_at", "reviewed_at", "reviewed_by"],
        "pending_creations" => &["id", "user_id", "channel_id", "channel_name", "username", "bias", "invite",
            "avatar", "bloats", "status", "created_at", "reviewed_at", "reviewed_by"],
        _ => &[],
    };
    values.iter().filter(|(key, _)| allowed.contains(&key.as_str()))
        .map(|(key, value)| (key.clone(), value.clone())).collect()
}

async fn all(state: &Arc<AppState>, sql: &str, params: Vec<Value>) -> ApiResult<Rows> {
    let client = state.pool.get().await?;
    let values = dbutil::params(params);
    let refs = dbutil::refs(&values);
    Ok(client.query(sql, &refs).await?)
}

async fn write(state: &Arc<AppState>, sql: &str, params: Vec<Value>) -> ApiResult<u64> {
    let client = state.pool.get().await?;
    let values = dbutil::params(params);
    let refs = dbutil::refs(&values);
    let count = client.execute(sql, &refs).await?;
    let _ = client.batch_execute("").await;
    Ok(count)
}

/// Postgres infers a parameter's type from the target column, so bind values
/// must match it (i64 does not bind to `integer`, text does not bind to
/// `timestamptz`). Read the real column types once per statement.
async fn column_types(state: &Arc<AppState>, table: &str) -> ApiResult<std::collections::HashMap<String, String>> {
    let rows = all(state,
        "select column_name, data_type from information_schema.columns where table_name=$1",
        vec![json!(table)]).await?;
    Ok(rows.iter().map(|row| (row.get::<_, String>(0), row.get::<_, String>(1))).collect())
}

fn typed_param(kind: &str, value: &Value) -> Box<dyn tokio_postgres::types::ToSql + Sync + Send> {
    match kind {
        "bigint" => Box::new(value.as_i64().unwrap_or(0)),
        "integer" | "smallint" => Box::new(value.as_i64().unwrap_or(0) as i32),
        "real" => Box::new(value.as_f64().unwrap_or(0.0) as f32),
        "double precision" | "numeric" => Box::new(value.as_f64().unwrap_or(0.0)),
        "boolean" => Box::new(value.as_bool().unwrap_or(false)),
        "timestamp with time zone" => {
            let parsed = value.as_str()
                .and_then(|text| chrono::DateTime::parse_from_rfc3339(text).ok())
                .map(|date| date.with_timezone(&chrono::Utc))
                .unwrap_or_else(chrono::Utc::now);
            Box::new(parsed)
        }
        "json" | "jsonb" => Box::new(value.to_string()),
        _ if value.is_null() => Box::new(Option::<String>::None),
        _ if value.is_boolean() => Box::new(value.as_bool().unwrap_or(false)),
        _ if value.is_i64() || value.is_u64() => Box::new(value.as_i64().unwrap_or(0)),
        _ if value.is_number() => Box::new(value.as_f64().unwrap_or(0.0)),
        _ => Box::new(value.as_str().unwrap_or("").to_string()),
    }
}

fn placeholder(index: usize, kind: &str) -> String {
    let cast = match kind { "json" | "jsonb" => "::jsonb", _ => "" };
    format!("${index}{cast}")
}

async fn insert(state: &Arc<AppState>, table: &str, data: &Map<String, Value>) -> ApiResult<()> {
    let values = writable(table, data);
    if values.is_empty() { return Ok(()); }
    let types = column_types(state, table).await?;
    let columns: Vec<&str> = values.keys().map(String::as_str).collect();
    let placeholders = columns.iter().enumerate()
        .map(|(index, name)| placeholder(index + 1, types.get(*name).map(String::as_str).unwrap_or("text")))
        .collect::<Vec<_>>().join(", ");
    let sql = format!("insert into {table} ({}) values ({placeholders})", columns.join(", "));
    let client = state.pool.get().await?;
    let params: Vec<Box<dyn tokio_postgres::types::ToSql + Sync + Send>> = columns.iter()
        .zip(values.values())
        .map(|(name, value)| typed_param(types.get(*name).map(String::as_str).unwrap_or("text"), value))
        .collect();
    let refs = dbutil::refs(&params);
    client.execute(&sql, &refs).await?;
    Ok(())
}

async fn update(state: &Arc<AppState>, table: &str, data: &Map<String, Value>, key_column: &str, key: Value) -> ApiResult<()> {
    let values = writable(table, data);
    if values.is_empty() { return Ok(()); }
    let types = column_types(state, table).await?;
    let assignments = values.keys().enumerate()
        .map(|(index, name)| format!("{name}={}", placeholder(index + 1,
            types.get(name).map(String::as_str).unwrap_or("text"))))
        .collect::<Vec<_>>().join(", ");
    let mut params: Vec<Box<dyn tokio_postgres::types::ToSql + Sync + Send>> = values.iter()
        .map(|(name, value)| typed_param(types.get(name).map(String::as_str).unwrap_or("text"), value))
        .collect();
    let key_kind = types.get(key_column).map(String::as_str).unwrap_or("text");
    params.push(typed_param(key_kind, &key));
    let index = params.len();
    let sql = format!("update {table} set {assignments} where {key_column}=${index}");
    let client = state.pool.get().await?;
    let refs = dbutil::refs(&params);
    client.execute(&sql, &refs).await?;
    Ok(())
}

fn one<'a>(query: &'a Params, key: &str) -> Option<&'a str> {
    query.get(key).map(String::as_str)
}

fn rows_json(rows: &Rows) -> Value { dbutil::rows_to_json(rows) }

pub async fn get(Path(path): Path<String>, Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let route = format!("/newsmix/{path}");
    match route.as_str() {
        "/newsmix/sources" => {
            let mut clauses: Vec<String> = Vec::new();
            let mut params: Vec<Value> = Vec::new();
            if let Some(name) = one(&query, "name") {
                clauses.push(format!("s.channel_name ilike ${}", params.len() + 1));
                params.push(json!(format!("%{name}%")));
            }
            if let Some(bias) = one(&query, "bias") {
                clauses.push(format!("s.bias = ${}", params.len() + 1));
                params.push(json!(bias));
            }
            if one(&query, "active") == Some("true") { clauses.push("s.is_active = true".into()); }
            if let Some(id) = one(&query, "id") {
                clauses.push(format!("s.channel_id = ${}", params.len() + 1));
                params.push(json!(id.parse::<i64>().unwrap_or(0)));
            }
            let where_clause = if clauses.is_empty() { String::new() } else { format!("where {}", clauses.join(" and ")) };
            let rows = all(&state, &format!("select {SOURCE_FIELDS} {SOURCE_JOINS} {where_clause} order by s.channel_name"), params).await?;
            Ok(mn_core::http::ok(json!({"sources": rows_json(&rows)})))
        }
        "/newsmix/network" => {
            let channels = all(&state, "select s.channel_id AS \"channelId\", s.channel_name AS \"channelName\", \
                s.display_name AS \"displayName\", s.username, s.bias, s.rating from sources s where s.is_active = true", vec![]).await?;
            let edges = all(&state, "select citing_id, cited_id, weight from citation_edges", vec![]).await?;
            let stats = all(&state, "select channel_id, posts from channel_stats", vec![]).await?;
            Ok(mn_core::http::ok(json!({"channels": rows_json(&channels), "edges": rows_json(&edges), "stats": rows_json(&stats)})))
        }
        "/newsmix/destinations" => {
            let rows = all(&state, "select channel_id AS \"channelId\", name, group_id AS \"groupId\", footer from destinations", vec![]).await?;
            Ok(mn_core::http::ok(json!({"destinations": rows_json(&rows)})))
        }
        "/newsmix/account" => {
            let id = one(&query, "id").and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
            let rows = all(&state, "select account_id AS \"accountId\", api_id AS \"apiId\", name from accounts where account_id=$1", vec![json!(id)]).await?;
            Ok(mn_core::http::ok(json!({"account": rows.first().map(dbutil::row_to_json)})))
        }
        "/newsmix/bloats" => {
            let id = one(&query, "channelId").and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
            let rows = all(&state, "select pattern from bloats where channel_id=$1 order by pattern", vec![json!(id)]).await?;
            let patterns: Vec<String> = rows.iter().map(|row| row.get(0)).collect();
            Ok(mn_core::http::ok(json!({"patterns": patterns})))
        }
        "/newsmix/files" => {
            let rows = if let Some(key) = one(&query, "key") {
                all(&state, "select * from files where key=$1", vec![json!(key)]).await?
            } else if let Some(ids) = one(&query, "ids") {
                let ids: Vec<i64> = ids.split(',').filter_map(|v| v.parse().ok()).collect();
                if ids.is_empty() { Vec::new() } else {
                    let placeholders = (1..=ids.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(",");
                    all(&state, &format!("select * from files where id in ({placeholders})"),
                        ids.into_iter().map(Value::from).collect()).await?
                }
            } else { Vec::new() };
            Ok(mn_core::http::ok(json!({"files": rows_json(&rows)})))
        }
        "/newsmix/user" => {
            let (field, value) = if let Some(id) = one(&query, "telegramId") { ("telegram_id", id) }
                else if let Some(email) = one(&query, "email") { ("email", email) }
                else { ("id", one(&query, "id").unwrap_or("")) };
            let rows = all(&state, &format!("select * from users where {field}=$1"), vec![json!(value)]).await?;
            Ok(mn_core::http::ok(json!({"user": rows.first().map(dbutil::row_to_json)})))
        }
        "/newsmix/session" => {
            let rows = all(&state, "select * from sessions where id=$1", vec![json!(one(&query, "id").unwrap_or(""))]).await?;
            let Some(session) = rows.first() else {
                return Ok(mn_core::http::ok(json!({"session": Value::Null, "user": Value::Null})));
            };
            let user_id = session.get::<_, String>("user_id");
            let users = all(&state, "select * from users where id=$1", vec![json!(user_id)]).await?;
            Ok(mn_core::http::ok(json!({"session": dbutil::row_to_json(session), "user": users.first().map(dbutil::row_to_json)})))
        }
        "/newsmix/submissions" => {
            let user = one(&query, "userId").unwrap_or("");
            let creations = all(&state,
                "select c.*, f.id as avatar_file_id, f.key as avatar_file_key
                 from pending_creations c left join files f on c.avatar = f.id
                 where c.user_id=$1 order by c.created_at", vec![json!(user)]).await?;
            let edits = all(&state,
                "select e.*, f.id as avatar_file_id, f.key as avatar_file_key
                 from pending_edits e left join files f on e.avatar = f.id
                 where e.user_id=$1 order by e.created_at", vec![json!(user)]).await?;
            Ok(mn_core::http::ok(json!({"creations": rows_json(&creations), "edits": rows_json(&edits)})))
        }
        "/newsmix/pending" => {
            let status = one(&query, "status").unwrap_or("pending");
            let user = one(&query, "userId").unwrap_or("");
            let mut clauses: Vec<String> = Vec::new();
            let mut params: Vec<Value> = Vec::new();
            if status != "all" { clauses.push(format!("e.status = ${}", params.len() + 1)); params.push(json!(status)); }
            if !user.is_empty() { clauses.push(format!("e.user_id = ${}", params.len() + 1)); params.push(json!(user)); }
            let where_clause = if clauses.is_empty() { String::new() } else { format!("where {}", clauses.join(" and ")) };
            let edits = all(&state, &format!(
                "select e.*, s.channel_name as source_channel_name, s.avatar as source_avatar,
                        u.username as user_username, f.id as avatar_file_id, f.key as avatar_file_key
                 from pending_edits e join sources s on e.channel_id = s.channel_id
                 join users u on e.user_id = u.id left join files f on e.avatar = f.id
                 {where_clause} order by e.created_at"), params.clone()).await?;
            let mut clauses: Vec<String> = Vec::new();
            let mut params: Vec<Value> = Vec::new();
            if status != "all" { clauses.push(format!("c.status = ${}", params.len() + 1)); params.push(json!(status)); }
            if !user.is_empty() { clauses.push(format!("c.user_id = ${}", params.len() + 1)); params.push(json!(user)); }
            let where_clause = if clauses.is_empty() { String::new() } else { format!("where {}", clauses.join(" and ")) };
            let creations = all(&state, &format!(
                "select c.*, u.username as user_username, f.id as avatar_file_id, f.key as avatar_file_key
                 from pending_creations c join users u on c.user_id = u.id
                 left join files f on c.avatar = f.id {where_clause} order by c.created_at"), params).await?;
            Ok(mn_core::http::ok(json!({"edits": rows_json(&edits), "creations": rows_json(&creations)})))
        }
        _ => Ok(dbutil::err(axum::http::StatusCode::NOT_FOUND, "not found")),
    }
}

pub async fn post(Path(path): Path<String>, State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let route = format!("/newsmix/{path}");
    let Some(map) = data.as_object() else {
        return Ok(dbutil::err(axum::http::StatusCode::BAD_REQUEST, "expected object"));
    };
    match route.as_str() {
        "/newsmix/source" => insert(&state, "sources", map).await?,
        "/newsmix/file" => insert(&state, "files", map).await?,
        "/newsmix/user" => insert(&state, "users", map).await?,
        "/newsmix/session" => insert(&state, "sessions", map).await?,
        "/newsmix/pending-edit" => insert(&state, "pending_edits", map).await?,
        "/newsmix/pending-creation" => insert(&state, "pending_creations", map).await?,
        "/newsmix/bloats" => {
            let channel = data.get("channelId").and_then(Value::as_i64).unwrap_or(0);
            execute_simple(&state, "delete from bloats where channel_id=$1", vec![json!(channel)]).await?;
            for pattern in data.get("patterns").and_then(Value::as_array).cloned().unwrap_or_default() {
                write(&state, "insert into bloats (channel_id, pattern) values ($1,$2)",
                    vec![json!(channel), pattern]).await?;
            }
        }
        _ => return Ok(dbutil::err(axum::http::StatusCode::NOT_FOUND, "not found")),
    }
    Ok(mn_core::http::ok(json!({"ok": true})))
}

async fn execute_simple(state: &Arc<AppState>, sql: &str, params: Vec<Value>) -> ApiResult<u64> {
    write(state, sql, params).await
}

pub async fn patch(Path(path): Path<String>, State(state): State<Arc<AppState>>, Json(mut data): Json<Value>) -> ApiResult<Response> {
    let route = format!("/newsmix/{path}");
    let (table, key_column) = match route.as_str() {
        "/newsmix/source" => ("sources", "channel_id"),
        "/newsmix/user" => ("users", "id"),
        "/newsmix/pending-edit" => ("pending_edits", "id"),
        "/newsmix/pending-creation" => ("pending_creations", "id"),
        _ => return Ok(dbutil::err(axum::http::StatusCode::NOT_FOUND, "not found")),
    };
    let Some(map) = data.as_object_mut() else {
        return Ok(dbutil::err(axum::http::StatusCode::BAD_REQUEST, "expected object"));
    };
    let Some(key) = map.remove("id") else {
        return Ok(dbutil::err(axum::http::StatusCode::BAD_REQUEST, "missing id"));
    };
    update(&state, table, map, key_column, key).await?;
    Ok(mn_core::http::ok(json!({"ok": true})))
}

pub async fn delete(Path(path): Path<String>, Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let route = format!("/newsmix/{path}");
    let (table, column) = match route.as_str() {
        "/newsmix/file" => ("files", "id"),
        "/newsmix/session" => ("sessions", "id"),
        "/newsmix/pending-edit" => ("pending_edits", "id"),
        "/newsmix/pending-creation" => ("pending_creations", "id"),
        _ => return Ok(dbutil::err(axum::http::StatusCode::NOT_FOUND, "not found")),
    };
    write(&state, &format!("delete from {table} where {column}=$1"),
        vec![json!(one(&query, "id").unwrap_or(""))]).await?;
    Ok(mn_core::http::ok(json!({"ok": true})))
}
