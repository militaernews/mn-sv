//! One JSON log format for every service. `RUST_LOG` controls verbosity.
//!
//! Every HTTP request gets a request id (caller-supplied `x-request-id` or a
//! generated one) and exactly one access-log line with status and latency.
//! Health checks log at debug level so they don't drown the journal.

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use axum::http::{HeaderMap, Request, Response};
use axum::middleware::Next;
use tracing::Instrument;
use tracing_subscriber::EnvFilter;

static COUNTER: AtomicU64 = AtomicU64::new(0);

pub fn init(service: &str) {
    let rust_log = std::env::var("RUST_LOG").unwrap_or_default();
    let mut filter = EnvFilter::try_new(rust_log.trim())
        .ok()
        .filter(|_| !rust_log.trim().is_empty())
        .unwrap_or_else(|| EnvFilter::new("info"));
    // Postgres notices ("already exists, skipping") would flood every start.
    if !rust_log.contains("sqlx") {
        filter = filter.add_directive("sqlx::postgres::notice=warn".parse().expect("valid directive"));
    }
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(filter)
        .with_target(true)
        .with_current_span(true)
        .with_span_list(false)
        .try_init()
        .ok();
    tracing::info!(%service, version = env!("CARGO_PKG_VERSION"), "starting");
}

fn request_id(headers: &HeaderMap) -> String {
    let supplied = headers
        .get("x-request-id")
        .and_then(|value| value.to_str().ok())
        .unwrap_or("");
    if !supplied.is_empty()
        && supplied.len() <= 64
        && supplied.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
    {
        return supplied.to_string();
    }
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    let seq = COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("{:x}{:x}", nanos as u64, seq)
}

fn is_health(path: &str) -> bool {
    path.ends_with("/health") || path.ends_with("/healthz")
}

/// Attach a request-id span, log one access line when the response is ready
/// and echo the id on the response so site and backend logs can be joined.
pub async fn trace_request(mut request: Request<axum::body::Body>, next: Next) -> Response<axum::body::Body> {
    let id = request_id(request.headers());
    // Downstream handlers (and the gateway's upstream call) see the same id.
    if let Ok(value) = id.parse() {
        request.headers_mut().insert("x-request-id", value);
    }
    let method = request.method().clone();
    let path = request.uri().path().to_string();
    let span = tracing::info_span!("req", request_id = %id);
    let started = Instant::now();
    let mut response = next.run(request).instrument(span.clone()).await;
    let status = response.status().as_u16();
    let ms = started.elapsed().as_millis() as u64;
    span.in_scope(|| {
        if status >= 500 {
            tracing::error!(%method, %path, status, ms, "request");
        } else if is_health(&path) {
            tracing::debug!(%method, %path, status, ms, "request");
        } else {
            tracing::info!(%method, %path, status, ms, "request");
        }
    });
    if let Ok(value) = id.parse() {
        response.headers_mut().insert("x-request-id", value);
    }
    response
}
