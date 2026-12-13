//! Response helpers and the shared server loop, so every service answers with
//! the same JSON error shape and shuts down cleanly.

use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::{Json, Router};
use serde_json::{json, Value};

pub fn ok(value: Value) -> Response {
    Json(value).into_response()
}

/// `{"error": message}` with the given status.
pub fn error(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({ "error": message }))).into_response()
}

pub fn bad_request(message: &str) -> Response {
    error(StatusCode::BAD_REQUEST, message)
}

pub fn unauthorized() -> Response {
    error(StatusCode::UNAUTHORIZED, "unauthorized")
}

pub fn not_found() -> Response {
    error(StatusCode::NOT_FOUND, "not found")
}

pub fn conflict(message: &str) -> Response {
    error(StatusCode::CONFLICT, message)
}

/// Log the cause and answer 500. The access log line follows separately.
pub fn internal(cause: &dyn std::fmt::Display) -> Response {
    tracing::error!(error = %cause, "request failed");
    error(StatusCode::INTERNAL_SERVER_ERROR, &cause.to_string())
}

/// Resolves on SIGINT or SIGTERM (what `podman stop` sends).
pub async fn shutdown_signal() {
    let ctrl_c = async { tokio::signal::ctrl_c().await.ok(); };
    #[cfg(unix)]
    let term = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut signal) => { signal.recv().await; }
            Err(_) => std::future::pending::<()>().await,
        }
    };
    #[cfg(not(unix))]
    let term = std::future::pending::<()>();
    tokio::select! { _ = ctrl_c => {}, _ = term => {} }
    tracing::info!("shutdown signal received; draining requests");
}

/// Serve `app` on 0.0.0.0:`port` with request logging and graceful shutdown.
pub async fn serve(app: Router, port: u16) -> anyhow::Result<()> {
    let app = app.layer(axum::middleware::from_fn(crate::logging::trace_request));
    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!(port, "listening");
    axum::serve(listener, app).with_graceful_shutdown(shutdown_signal()).await?;
    tracing::info!("stopped");
    Ok(())
}
