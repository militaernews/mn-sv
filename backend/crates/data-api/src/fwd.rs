//! fwd URL shortener: public redirects and authenticated link management/stats.

use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::{Path, Query, State};
use axum::http::{StatusCode, Uri};
use axum::response::{IntoResponse, Redirect, Response};
use axum::Json as AxumJson;
use axum::Json;
use serde_json::{json, Value};

use crate::dbutil::{all, ApiResult};
use crate::AppState;
use mn_core::http;
use sqlx::Row;

type Params = HashMap<String, String>;

fn now() -> i64 {
    chrono::Utc::now().timestamp_millis()
}


fn link_json(row: &sqlx::postgres::PgRow) -> Value {
    json!({
        "id": row.get::<i64, _>("id"),
        "author": row.get::<String, _>("author"),
        "target": row.get::<String, _>("target"),
        "title": row.get::<String, _>("title"),
        "createdAt": row.get::<i64, _>("created_at"),
        "clicks": row.try_get::<i64, _>("clicks").unwrap_or(0),
    })
}

/// The `author` filter of a request, when one is given.
fn author(query: &Params) -> Option<&str> {
    query.get("author").map(|value| value.trim()).filter(|value| !value.is_empty())
}

/// `$1` of the author-scoped statements: the author, or NULL for every link.
fn author_param(author: Option<&str>) -> Vec<Value> {
    vec![author.map_or(Value::Null, |author| json!(author))]
}

/// The id of a public short link. `/s/{id}/{title}` carries a readable title
/// too; a plain `Path<i64>` rejects that second segment, so the struct takes
/// the id and ignores the rest.
#[derive(serde::Deserialize)]
pub struct ShortLink {
    id: i64,
}

/// Public short link. Records the click and redirects to the stored target.
pub async fn redirect(
    State(state): State<Arc<AppState>>,
    Path(ShortLink { id }): Path<ShortLink>,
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
    // Older rows may hold anything; a target that is no http(s) URL (say
    // `javascript:` or `data:`) is never sent to the visitor.
    match redirect_target(&target) {
        Some(target) => Redirect::temporary(&target).into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

/// The absolute http(s) URL a stored target redirects to (a bare domain gets
/// `https://`), or None for other schemes (`javascript:`, `data:`, ...) and
/// unparsable input. The serialised URL is ASCII-only, so it is always a valid
/// `Location` header.
fn redirect_target(target: &str) -> Option<String> {
    let target = target.trim();
    if target.is_empty() || target.chars().any(char::is_control) {
        return None;
    }
    let absolute = if target.contains("://") { target.to_string() } else { format!("https://{target}") };
    let url = reqwest::Url::parse(&absolute).ok()?;
    (matches!(url.scheme(), "http" | "https") && url.host_str().is_some()).then(|| url.to_string())
}

/// List links with their click counts, optionally filtered by author.
pub async fn list(State(state): State<Arc<AppState>>, Query(query): Query<Params>) -> ApiResult<Response> {
    let rows = all(
        &state,
        "select l.id, l.author, l.target, l.title, l.created_at,
                (select count(*) from mn_fwd_clicks c where c.link_id = l.id)::bigint as clicks
         from mn_fwd_links l where $1::text is null or l.author = $1 order by l.id desc",
        author_param(author(&query)),
    )
    .await?;
    Ok(http::ok(json!({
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
    if redirect_target(&target).is_none() {
        return Ok(http::bad_request("target must be an http(s) URL"));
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

/// Aggregate click statistics for the fwd dashboard; `author` limits them to one author's links.
pub async fn stats(State(state): State<Arc<AppState>>, Query(query): Query<Params>) -> ApiResult<Response> {
    let author = author(&query);
    let totals = all(
        &state,
        "select count(*)::bigint as links,
                (select count(*) from mn_fwd_clicks c join mn_fwd_links l on l.id = c.link_id
                 where $1::text is null or l.author = $1)::bigint as clicks
         from mn_fwd_links where $1::text is null or author = $1",
        author_param(author),
    )
    .await?;
    let per_day = all(
        &state,
        "select to_char(to_timestamp(c.accessed_at / 1000.0), 'YYYY-MM-DD') as day, count(*)::bigint as clicks
         from mn_fwd_clicks c join mn_fwd_links l on l.id = c.link_id
         where $1::text is null or l.author = $1 group by day order by day desc limit 14",
        author_param(author),
    )
    .await?;
    let top = all(
        &state,
        "select l.id, l.title, l.target, count(c.id)::bigint as clicks from mn_fwd_links l
         left join mn_fwd_clicks c on c.link_id = l.id where $1::text is null or l.author = $1
         group by l.id, l.title, l.target order by clicks desc limit 10",
        author_param(author),
    )
    .await?;
    let recent = all(
        &state,
        "select c.link_id, c.address, c.accessed_at, l.title from mn_fwd_clicks c
         join mn_fwd_links l on l.id = c.link_id where $1::text is null or l.author = $1
         order by c.accessed_at desc limit 20",
        author_param(author),
    )
    .await?;
    Ok(http::ok(json!({
        "links": totals[0].get::<i64, _>("links"),
        "clicks": totals[0].get::<i64, _>("clicks"),
        "perDay": per_day.iter().map(|r| json!({ "day": r.get::<String, _>("day"), "clicks": r.get::<i64, _>("clicks") })).collect::<Vec<_>>(),
        "top": top.iter().map(|r| json!({
            "id": r.get::<i64, _>("id"),
            "title": r.get::<String, _>("title"),
            "target": r.get::<String, _>("target"),
            "clicks": r.get::<i64, _>("clicks")
        })).collect::<Vec<_>>(),
        "recent": recent.iter().map(|r| json!({
            "linkId": r.get::<i64, _>("link_id"),
            "title": r.get::<String, _>("title"),
            "address": r.get::<String, _>("address"),
            "at": r.get::<i64, _>("accessed_at")
        })).collect::<Vec<_>>()
    })))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use axum::http::Request;
    use axum::routing::get;
    use axum::Router;
    use tower::ServiceExt;

    async fn status(uri: &str) -> (StatusCode, String) {
        let app = Router::new()
            .route("/s/{id}", get(|Path(link): Path<ShortLink>| async move { link.id.to_string() }))
            .route("/s/{id}/{title}", get(|Path(link): Path<ShortLink>| async move { link.id.to_string() }));
        let response = app.oneshot(Request::get(uri).body(Body::empty()).unwrap()).await.unwrap();
        let status = response.status();
        let body = axum::body::to_bytes(response.into_body(), 1024).await.unwrap();
        (status, String::from_utf8_lossy(&body).into_owned())
    }

    #[test]
    fn only_http_targets_are_redirected_to() {
        assert_eq!(redirect_target("https://example.org/a?b=1").as_deref(), Some("https://example.org/a?b=1"));
        assert_eq!(redirect_target("example.org/a").as_deref(), Some("https://example.org/a"));
        assert_eq!(redirect_target("http://example.org").as_deref(), Some("http://example.org/"));
        assert_eq!(redirect_target("javascript:alert(1)//x.org"), None);
        assert_eq!(redirect_target("javascript://x.org/%0aalert(1)"), None);
        assert_eq!(redirect_target("data:text/html,<script>"), None);
        assert_eq!(redirect_target("ftp://example.org/file"), None);
        assert_eq!(redirect_target("https://example.org/\r\nSet-Cookie: a=b"), None);
        assert_eq!(redirect_target(""), None);
        // Non-ASCII paths come out percent-encoded, so the header is always valid.
        let encoded = redirect_target("https://example.org/ä").unwrap();
        assert!(encoded.is_ascii());
        assert!(axum::http::HeaderValue::from_str(&encoded).is_ok());
    }

    #[tokio::test]
    async fn short_links_resolve_with_and_without_a_title() {
        assert_eq!(status("/s/42").await, (StatusCode::OK, "42".to_string()));
        assert_eq!(status("/s/42/some-title").await, (StatusCode::OK, "42".to_string()));
        assert_eq!(status("/s/abc").await.0, StatusCode::BAD_REQUEST);
    }
}
