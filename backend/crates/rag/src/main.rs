//! mn-rag: the knowledge base behind the bots and agents.
//!
//! News texts from Postgres and documents handed in over HTTP are chunked,
//! embedded with the local Ollama and stored in a Qdrant collection. The API
//! serves `GET /health`, `POST /ingest` and `POST /search`.

mod chunk;
mod config;
mod embed;
mod index;

use std::sync::Arc;

use axum::extract::{Request, State};
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};
use sqlx::postgres::PgPoolOptions;
use sqlx::{PgPool, Row};
use tracing_subscriber::EnvFilter;

use crate::chunk::{chunk, content_hash};
use crate::config::Config;
use crate::index::{KnowledgeIndex, KnowledgePoint, Origin, SearchFilter};
use mn_core::http;

/// Texts embedded per request to the model: one batch per HTTP call keeps
/// memory flat however long the document is.
const EMBED_BATCH: usize = 32;

struct App {
    config: Config,
    index: KnowledgeIndex,
    pool: Option<PgPool>,
    client: reqwest::Client,
}

/// A failed request is a server problem here (the backend is down or the
/// input was fine but the model failed), so it is logged and answered 500.
fn failed(error: anyhow::Error) -> Response {
    tracing::error!(error = format!("{error:#}"), "request failed");
    http::internal(&format!("{error:#}"))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct IngestRequest {
    /// Documents to embed: the title identifies them across re-ingests.
    #[serde(default)]
    documents: Vec<Document>,
    /// Or read recent posts from the database.
    news: Option<NewsQuery>,
}

#[derive(Deserialize)]
struct Document {
    title: String,
    text: String,
    url: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NewsQuery {
    channel_id: Option<i64>,
    /// Unix seconds; default the last seven days.
    since: Option<i64>,
    /// Posts read at most; default 500.
    limit: Option<i64>,
}

#[derive(Deserialize)]
struct SearchRequest {
    query: String,
    /// Hits returned; default 8, at most 50.
    k: Option<u64>,
    #[serde(default)]
    filters: SearchFilters,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct SearchFilters {
    source: Option<String>,
    channel_id: Option<i64>,
    language: Option<String>,
}

/// The client for the embedding model. Loading a model into memory takes a
/// while on the first call, so the deadline is generous; without one a hung
/// model server would block ingestion and searches for good.
fn embed_client() -> anyhow::Result<reqwest::Client> {
    Ok(reqwest::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(10))
        .timeout(std::time::Duration::from_secs(300))
        .build()?)
}

/// Chunks one text and embeds every batch, writing the points as they come.
async fn ingest_one(app: &App, origin: Origin, text: &str) -> anyhow::Result<(usize, usize)> {
    let pieces = chunk(text, app.config.chunk_size, app.config.chunk_overlap);
    let mut chunks = 0;
    let mut points = 0;
    for group in pieces.chunks(EMBED_BATCH) {
        let texts: Vec<String> = group.iter().map(|piece| piece.text.clone()).collect();
        let vectors = embed::embed(
            &app.client,
            &app.config.ollama_url,
            &app.config.embedding_model,
            &texts,
        )
        .await?;
        if let Some(first) = vectors.first() {
            app.index.ensure_collection(first.len()).await?;
        }
        let batch: Vec<KnowledgePoint> = group
            .iter()
            .zip(vectors)
            .map(|(piece, vector)| KnowledgePoint {
                origin: origin.clone(),
                chunk_index: piece.index,
                text: piece.text.clone(),
                content_hash: content_hash(&piece.text),
                vector,
            })
            .collect();
        chunks += batch.len();
        points += app.index.upsert(batch).await?;
    }
    Ok((chunks, points))
}

async fn health(State(app): State<Arc<App>>) -> Response {
    let exists = match app.index.exists().await {
        Ok(exists) => exists,
        Err(error) => {
            tracing::error!(error = format!("{error:#}"), "health check failed");
            return http::error(
                axum::http::StatusCode::SERVICE_UNAVAILABLE,
                &format!("Qdrant is not reachable: {error:#}"),
            );
        }
    };
    let points = if exists { app.index.count().await.unwrap_or(0) } else { 0 };
    http::ok(json!({
        "ok": true,
        "qdrant": {
            "url": app.config.qdrant_url,
            "collection": app.index.collection(),
            "exists": exists,
            "points": points,
        },
        "ollama": { "url": app.config.ollama_url, "model": app.config.embedding_model },
        "database": app.pool.is_some(),
    }))
}

async fn ingest(State(app): State<Arc<App>>, Json(body): Json<IngestRequest>) -> Response {
    if body.documents.is_empty() && body.news.is_none() {
        return http::bad_request("documents or news is required");
    }
    let mut documents = 0;
    let mut posts = 0;
    let mut chunks = 0;
    let mut points = 0;

    for document in body.documents {
        let origin = Origin::Document { title: document.title.clone(), url: document.url };
        match ingest_one(&app, origin, &document.text).await {
            Ok((written_chunks, written_points)) => {
                documents += 1;
                chunks += written_chunks;
                points += written_points;
            }
            Err(error) => return failed(error),
        }
    }

    if let Some(query) = body.news {
        let Some(pool) = &app.pool else {
            return http::error(
                axum::http::StatusCode::SERVICE_UNAVAILABLE,
                "DATABASE_URL is not configured, so news cannot be read",
            );
        };
        let since = query.since.unwrap_or_else(|| chrono::Utc::now().timestamp() - 7 * 86_400);
        let limit = query.limit.unwrap_or(500).clamp(1, 5_000);
        let rows = match sqlx::query(
            "select channel_id, message_id, text, posted_at, language from mn_post_text \
             where text is not null and ($1::bigint is null or channel_id = $1) \
             and posted_at >= $2 order by posted_at desc limit $3",
        )
        .bind(query.channel_id)
        .bind(since)
        .bind(limit)
        .fetch_all(pool)
        .await
        {
            Ok(rows) => rows,
            Err(error) => return failed(error.into()),
        };
        for row in rows {
            let origin = Origin::News {
                channel_id: row.get("channel_id"),
                message_id: row.get("message_id"),
                posted_at: row.get("posted_at"),
                language: row.get("language"),
            };
            let text: String = row.get("text");
            match ingest_one(&app, origin, &text).await {
                Ok((written_chunks, written_points)) => {
                    posts += 1;
                    chunks += written_chunks;
                    points += written_points;
                }
                Err(error) => return failed(error),
            }
        }
    }

    http::ok(json!({
        "documents": documents,
        "posts": posts,
        "chunks": chunks,
        "points": points,
    }))
}

async fn search(State(app): State<Arc<App>>, Json(body): Json<SearchRequest>) -> Response {
    if body.query.trim().is_empty() {
        return http::bad_request("query is required");
    }
    let vectors = match embed::embed(
        &app.client,
        &app.config.ollama_url,
        &app.config.embedding_model,
        std::slice::from_ref(&body.query),
    )
    .await
    {
        Ok(vectors) => vectors,
        Err(error) => return failed(error),
    };
    let Some(vector) = vectors.into_iter().next() else {
        return failed(anyhow::anyhow!("the embedding model returned no vector"));
    };
    let filter = SearchFilter {
        source: body.filters.source,
        channel_id: body.filters.channel_id,
        language: body.filters.language,
    };
    match app.index.search(vector, body.k.unwrap_or(8).clamp(1, 50), filter.build()).await {
        Ok(hits) => {
            let results: Vec<Value> = hits
                .into_iter()
                .map(|hit| {
                    let mut payload = hit.payload;
                    if let Some(map) = payload.as_object_mut() {
                        map.insert("score".into(), json!(hit.score));
                    }
                    payload
                })
                .collect();
            http::ok(json!({ "results": results }))
        }
        Err(error) => failed(error),
    }
}

/// Requires the bearer token when one is configured.
async fn auth(State(app): State<Arc<App>>, request: Request, next: Next) -> Response {
    if !token_accepted(app.config.api_token.as_deref(), request.headers()) {
        return http::unauthorized();
    }
    next.run(request).await
}

/// Whether the request may pass: always without a configured token, else only
/// with that bearer token, compared in constant time so response timing does
/// not reveal how much of a guess was right.
fn token_accepted(token: Option<&str>, headers: &axum::http::HeaderMap) -> bool {
    let Some(token) = token else { return true };
    let given = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok());
    mn_core::auth::authorized(given, &[token.to_string()])
}

fn router(app: Arc<App>) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/ingest", post(ingest))
        .route("/search", post(search))
        .layer(middleware::from_fn_with_state(app.clone(), auth))
        .with_state(app)
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(EnvFilter::from_default_env())
        .init();
    let config = Config::from_env()?;
    let index = KnowledgeIndex::connect(&config.qdrant_url, &config.qdrant_collection)?;
    let pool = match &config.database_url {
        Some(url) => Some(PgPoolOptions::new().max_connections(4).connect_lazy(url)?),
        None => None,
    };
    let app = Arc::new(App { config: config.clone(), index, pool, client: embed_client()? });
    let listener = tokio::net::TcpListener::bind(config.bind).await?;
    tracing::info!(bind = %config.bind, collection = %config.qdrant_collection, "mn-rag listening");
    axum::serve(listener, router(app))
        .with_graceful_shutdown(async {
            tokio::signal::ctrl_c().await.ok();
        })
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderMap;

    fn headers(value: &str) -> HeaderMap {
        let mut headers = HeaderMap::new();
        headers.insert(axum::http::header::AUTHORIZATION, value.parse().unwrap());
        headers
    }

    #[test]
    fn the_bearer_token_is_required_when_configured() {
        assert!(token_accepted(None, &HeaderMap::new()));
        assert!(token_accepted(Some("secret"), &headers("Bearer secret")));
        assert!(!token_accepted(Some("secret"), &headers("Bearer secreT")));
        assert!(!token_accepted(Some("secret"), &headers("Bearer secret2")));
        assert!(!token_accepted(Some("secret"), &headers("secret")));
        assert!(!token_accepted(Some("secret"), &HeaderMap::new()));
    }
}
