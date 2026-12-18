//! A small in-process cache for the heavy, read-only Newsmix aggregates.
//!
//! Entries are served stale while a background task refreshes them, so only the
//! very first request after a restart waits for the query; `spawn_warm` takes
//! care of that one for the views the stats page opens with.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::future::Future;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use axum::body::Bytes;
use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};

use crate::dbutil::ApiResult;

/// Largest body kept; the aggregates are a few dozen kilobytes.
const MAX_BODY: usize = 4 * 1024 * 1024;
/// Most bodies kept. Keys include the query, so arbitrary parameters would
/// otherwise add entries forever; the oldest is dropped beyond this.
const MAX_ENTRIES: usize = 256;

struct Entry {
    at: Instant,
    body: Bytes,
}

static ENTRIES: LazyLock<Mutex<HashMap<String, Entry>>> = LazyLock::new(Default::default);
static REFRESHING: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(Default::default);

/// Cache key of a path and its query, independent of parameter order.
pub fn key(path: &str, query: &HashMap<String, String>) -> String {
    let sorted: BTreeMap<_, _> = query.iter().collect();
    let mut key = path.to_string();
    for (name, value) in sorted {
        key.push_str(&format!("&{name}={value}"));
    }
    key
}

/// How long a cached aggregate counts as fresh, or None for paths not cached.
pub fn ttl(path: &str, query: &HashMap<String, String>) -> Option<Duration> {
    let minutes = |m: u64| Some(Duration::from_secs(m * 60));
    match path {
        "/newsmix/overview" => minutes(5),
        "/newsmix/stories" => minutes(5),
        // Whole-table counts of the post tables (millions of rows) behind the
        // public research page, and the full citation graph.
        "/newsmix/corpus" => minutes(10),
        "/newsmix/network" => minutes(5),
        "/newsmix/history" => match query.get("range").map(String::as_str) {
            Some("24h") => minutes(2),
            Some("7d") | Some("30d") => minutes(10),
            _ => minutes(30),
        },
        // The all-channels ranking only; one channel's figures stay live.
        "/newsmix/engagement" if !query.contains_key("channelId") => minutes(10),
        // Tokenising thousands of texts per request; the words also wait for LLM translations.
        "/newsmix/words" => minutes(10),
        "/newsmix/talking-points" => minutes(5),
        // Qdrant figures for the admin view; a minute is enough to keep them current.
        "/newsmix/collections" => minutes(1),
        _ => None,
    }
}

/// A cached body with a matching lifetime, so browsers and proxies can keep it
/// for as long as this process would serve the same bytes.
fn json(body: Bytes, max_age: u64) -> Response {
    let mut response = (StatusCode::OK, body).into_response();
    let headers = response.headers_mut();
    headers.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json"));
    headers.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_str(&format!("private, max-age={max_age}, stale-while-revalidate=86400"))
            .unwrap_or(HeaderValue::from_static("private, max-age=60")),
    );
    response
}

/// Stores `entry` under `key`, dropping the oldest entries beyond `limit`.
fn keep(entries: &mut HashMap<String, Entry>, key: &str, entry: Entry, limit: usize) {
    entries.insert(key.to_string(), entry);
    while entries.len() > limit.max(1) {
        let Some(oldest) = entries.iter().min_by_key(|(_, entry)| entry.at).map(|(key, _)| key.clone()) else {
            break;
        };
        entries.remove(&oldest);
    }
}

/// Keeps a successful response's body under `key`; anything else is handed back untouched.
async fn store(key: &str, response: Response, max_age: u64) -> Response {
    if response.status() != StatusCode::OK {
        return response;
    }
    match axum::body::to_bytes(response.into_body(), MAX_BODY).await {
        Ok(body) => {
            keep(&mut ENTRIES.lock().unwrap(), key, Entry { at: Instant::now(), body: body.clone() }, MAX_ENTRIES);
            json(body, max_age)
        }
        Err(_) => (StatusCode::INTERNAL_SERVER_ERROR, "response too large").into_response(),
    }
}

/// Runs `compute` and keeps its body when it succeeded.
async fn fill<F>(key: &str, compute: F) -> ApiResult<()>
where
    F: Future<Output = ApiResult<Response>>,
{
    // Nobody reads the headers of a background fill; only the body is kept.
    store(key, compute.await?, 0).await;
    Ok(())
}

/// The cached body for `key`; a stale one is returned at once and refreshed in
/// the background by `refresh`, a missing one is computed now.
pub async fn serve<C, R, RF>(key: String, ttl: Duration, compute: C, refresh: R) -> ApiResult<Response>
where
    C: Future<Output = ApiResult<Response>>,
    R: FnOnce() -> RF,
    RF: Future<Output = ApiResult<Response>> + Send + 'static,
{
    let cached = ENTRIES.lock().unwrap().get(&key).map(|entry| {
        let elapsed = entry.at.elapsed();
        (elapsed < ttl, elapsed, entry.body.clone())
    });
    match cached {
        Some((true, elapsed, body)) => {
            let left = ttl.saturating_sub(elapsed).as_secs().max(1);
            Ok(json(body, left))
        }
        Some((false, _, body)) => {
            if REFRESHING.lock().unwrap().insert(key.clone()) {
                let future = refresh();
                tokio::spawn(async move {
                    if let Err(error) = fill(&key, future).await {
                        tracing::warn!(%error, key, "cache refresh failed");
                    }
                    REFRESHING.lock().unwrap().remove(&key);
                });
            }
            Ok(json(body, 0))
        }
        None => Ok(store(&key, compute.await?, ttl.as_secs()).await),
    }
}

/// Computes `compute` into the cache under `key` now, whatever is cached.
pub async fn warm<F>(key: &str, compute: F)
where
    F: Future<Output = ApiResult<Response>>,
{
    if let Err(error) = fill(key, compute).await {
        tracing::warn!(%error, key, "cache warm-up failed");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn key_ignores_parameter_order() {
        let a: HashMap<String, String> = [("range".into(), "7d".into()), ("channelId".into(), "4".into())].into();
        let b: HashMap<String, String> = [("channelId".into(), "4".into()), ("range".into(), "7d".into())].into();
        assert_eq!(key("/newsmix/history", &a), key("/newsmix/history", &b));
    }

    #[test]
    fn cached_bodies_carry_their_lifetime() {
        let response = json(Bytes::from_static(b"{}"), 120);
        assert_eq!(
            response.headers().get(header::CACHE_CONTROL).unwrap(),
            "private, max-age=120, stale-while-revalidate=86400"
        );
    }

    #[test]
    fn keeps_at_most_the_limit_and_drops_the_oldest() {
        let start = Instant::now();
        let mut entries = HashMap::new();
        let entry = |seconds: u64| Entry { at: start + Duration::from_secs(seconds), body: Bytes::new() };
        keep(&mut entries, "a", entry(1), 2);
        keep(&mut entries, "b", entry(2), 2);
        keep(&mut entries, "c", entry(3), 2);
        assert_eq!(entries.len(), 2);
        assert!(!entries.contains_key("a"));
        // Refreshing a key replaces it instead of adding one.
        keep(&mut entries, "b", entry(4), 2);
        assert_eq!(entries.len(), 2);
        assert!(entries.contains_key("b") && entries.contains_key("c"));
    }

    #[test]
    fn ttl_covers_only_the_heavy_aggregates() {
        let none = HashMap::new();
        let channel: HashMap<String, String> = [("channelId".into(), "4".into())].into();
        let day: HashMap<String, String> = [("range".into(), "24h".into())].into();
        assert_eq!(ttl("/newsmix/history", &none), Some(Duration::from_secs(1800)));
        assert_eq!(ttl("/newsmix/history", &day), Some(Duration::from_secs(120)));
        assert_eq!(ttl("/newsmix/engagement", &none), Some(Duration::from_secs(600)));
        assert_eq!(ttl("/newsmix/engagement", &channel), None);
        assert_eq!(ttl("/newsmix/sources", &none), None);
        assert_eq!(ttl("/newsmix/corpus", &none), Some(Duration::from_secs(600)));
        assert_eq!(ttl("/newsmix/network", &none), Some(Duration::from_secs(300)));
    }
}
