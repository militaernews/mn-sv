//! One JSON log format for every service. `RUST_LOG` controls verbosity.

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use axum::http::{HeaderMap, Request, Response};
use axum::middleware::Next;
use tracing::Instrument;
use tracing_subscriber::EnvFilter;

static COUNTER: AtomicU64 = AtomicU64::new(0);

pub fn init(service: &str) {
    let filter = EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info"));
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(filter)
        .with_target(true)
        .with_current_span(true)
        .try_init()
        .ok();
    tracing::info!(%service, "backend service starting");
}

fn request_id(headers: &HeaderMap) -> String {
    let supplied = headers
        .get("x-request-id")
        .and_then(|value| value.to_str().ok())
        .unwrap_or("");
    if !supplied.is_empty() && supplied.len() <= 64 && supplied.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') {
        return supplied.to_string();
    }
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_nanos();
    let seq = COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("{:x}{:x}", nanos as u64, seq)
}

/// Attach a request id span and echo it on the response, matching the site's
/// `x-request-id` header so logs and error reports can be correlated.
pub async fn trace_request(request: Request<axum::body::Body>, next: Next) -> Response<axum::body::Body> {
    let id = request_id(request.headers());
    let span = tracing::info_span!("http.request", request_id = %id, method = %request.method(), path = %request.uri().path());
    let mut response = next.run(request).instrument(span).await;
    if let Ok(value) = id.parse() {
        response.headers_mut().insert("x-request-id", value);
    }
    response
}
