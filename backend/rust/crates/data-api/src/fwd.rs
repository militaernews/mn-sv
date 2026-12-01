//! fwd URL shortener: public redirects and authenticated link management/stats.

use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::{Path, Query, State};
use axum::http::{StatusCode, Uri};
use axum::response::{IntoResponse, Redirect, Response};
use axum::Json as AxumJson;
use axum::Json;
use serde_json::{json, Value};

use crate::dbutil::{self, ApiResult, Rows};
use crate::AppState;

type Params = HashMap<String, String>;

fn now() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

async fn all(state: &Arc<AppState>, sql: &str, params: Vec<Value>) -> ApiResult<Rows> {
    let client = state.pool.get().await?;
    let values = dbutil::params(params);
    let refs = dbutil::refs(&values);
    Ok(client.query(sql, &refs).await?)
}

fn link_json(row: &tokio_postgres::Row) -> Value {
    json!({
        "id": row.get::<_, i64>("id"),
        "author": row.get::<_, String>("author"),
        "target": row.get::<_, String>("target"),
        "title": row.get::<_, String>("title"),
        "createdAt": row.get::<_, i64>("created_at"),
    })
}

/// Public short link. Records the click and redirects to the stored target.
pub async fn redirect(
    State(state): State<Arc<AppState>>,
    Path(id): Path<i64>,
    uri: Uri,
) -> Response {
    let rows = match all(
        &state,
        "select id, target, title, created_at from mn_fwd_links where id = $1",
        vec![json!(id)],
    )
    .await
    {
        Ok(rows) => rows,
        Err(err) => {
            tracing::warn!(%err, "fwd lookup failed");
            return StatusCode::INTERNAL_SERVER_ERROR.into_response();
        }
    };
    let Some(row) = rows.first() else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let target: String = row.get("target");
    let address = uri
        .query()
        .and_then(|q| q.split('&').find(|p| p.starts_with("ip=")))
        .map(|p| p[3..].to_string())
        .unwrap_or_default();
    let _ = all(
        &state,
        "insert into mn_fwd_clicks (link_id, address, accessed_at) values ($1, $2, $3)",
        vec![json!(id), json!(address), json!(now())],
    )
    .await;
    let target = if target.contains("://") {
        target
    } else {
        format!("https://{target}")
    };
    Redirect::temporary(&target).into_response()
}

/// List links, optionally filtered by author.
pub async fn list(State(state): State<Arc<AppState>>, Query(query): Query<Params>) -> ApiResult<Response> {
    let rows = match query.get("author") {
        Some(author) if !author.is_empty() => {
            all(
                &state,
                "select id, author, target, title, created_at from mn_fwd_links where author = $1 order by id desc",
                vec![json!(author)],
            )
            .await?
        }
        _ => {
            all(
                &state,
                "select id, author, target, title, created_at from mn_fwd_links order by id desc",
                vec![],
            )
            .await?
        }
    };
    Ok(mn_core::http::ok(json!({
        "links": rows.iter().map(link_json).collect::<Vec<_>>()
    })))
}

/// Create a link. `author` is the site identity (Telegram id or Google subject).
pub async fn create(State(state): State<Arc<AppState>>, Json(body): Json<Value>) -> ApiResult<Response> {
    let author = body.get("author").and_then(Value::as_str).unwrap_or("").trim().to_string();
    let target = body.get("target").and_then(Value::as_str).unwrap_or("").trim().to_string();
    let title = body.get("title").and_then(Value::as_str).unwrap_or("").trim().to_string();
    if author.is_empty() || target.is_empty() || title.is_empty() {
        let body = json!({ "error": "author, target and title are required" });
        return Ok((StatusCode::BAD_REQUEST, AxumJson(body)).into_response());
    }
    let rows = all(
        &state,
        "insert into mn_fwd_links (author, target, title, created_at) values ($1, $2, $3, $4) returning id, author, target, title, created_at",
        vec![json!(author), json!(target), json!(title), json!(now())],
    )
    .await?;
    Ok((StatusCode::CREATED, AxumJson(link_json(&rows[0]))).into_response())
}

/// Delete a link and its clicks (cascade).
pub async fn delete(State(state): State<Arc<AppState>>, Path(id): Path<i64>) -> ApiResult<Response> {
    let rows = all(
        &state,
        "delete from mn_fwd_links where id = $1 returning id",
        vec![json!(id)],
    )
    .await?;
    if rows.is_empty() {
        Ok(StatusCode::NOT_FOUND.into_response())
    } else {
        Ok(StatusCode::NO_CONTENT.into_response())
    }
}

/// Aggregate click statistics for the fwd dashboard.
pub async fn stats(State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let totals = all(
        &state,
        "select count(*)::bigint as links, (select count(*) from mn_fwd_clicks)::bigint as clicks from mn_fwd_links",
        vec![],
    )
    .await?;
    let per_day = all(
        &state,
        "select to_char(to_timestamp(accessed_at / 1000.0), 'YYYY-MM-DD') as day, count(*)::bigint as clicks from mn_fwd_clicks group by day order by day desc limit 14",
        vec![],
    )
    .await?;
    let top = all(
        &state,
        "select l.id, l.title, l.target, count(c.id)::bigint as clicks from mn_fwd_links l left join mn_fwd_clicks c on c.link_id = l.id group by l.id, l.title, l.target order by clicks desc limit 10",
        vec![],
    )
    .await?;
    let recent = all(
        &state,
        "select c.link_id, c.address, c.accessed_at, l.title from mn_fwd_clicks c join mn_fwd_links l on l.id = c.link_id order by c.accessed_at desc limit 20",
        vec![],
    )
    .await?;
    Ok(mn_core::http::ok(json!({
        "links": totals[0].get::<_, i64>("links"),
        "clicks": totals[0].get::<_, i64>("clicks"),
        "perDay": per_day.iter().map(|r| json!({ "day": r.get::<_, String>("day"), "clicks": r.get::<_, i64>("clicks") })).collect::<Vec<_>>(),
        "top": top.iter().map(|r| json!({
            "id": r.get::<_, i64>("id"),
            "title": r.get::<_, String>("title"),
            "target": r.get::<_, String>("target"),
            "clicks": r.get::<_, i64>("clicks")
        })).collect::<Vec<_>>(),
        "recent": recent.iter().map(|r| json!({
            "linkId": r.get::<_, i64>("link_id"),
            "title": r.get::<_, String>("title"),
            "address": r.get::<_, String>("address"),
            "at": r.get::<_, i64>("accessed_at")
        })).collect::<Vec<_>>()
    })))
}
