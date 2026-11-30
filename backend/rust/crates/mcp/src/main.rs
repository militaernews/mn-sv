//! HTTP-only MCP server (Streamable HTTP JSON-RPC) for geo and chart tools.

mod limits;
mod tools;

use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::post;
use axum::{Json, Router};
use mn_core::auth;
use mn_core::logging;
use serde_json::{json, Value};

const PROTOCOL: &str = "2025-06-18";

#[derive(Clone)]
pub struct AppState {
    pub site_url: String,
    pub bot_token: String,
    pub admin_ids: Vec<i64>,
    pub limits: Arc<limits::Limits>,
}

#[derive(Debug)]
struct Caller {
    uid: i64,
    source: &'static str,
}

fn authorize(headers: &HeaderMap, state: &AppState) -> Option<Caller> {
    let bearer = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
        .map(str::trim)
        .unwrap_or("");
    if let Some(pass) = auth::verify_pass(bearer, &state.bot_token, &["admin", "editor", "max"]) {
        return Some(Caller { uid: pass.uid, source: match pass.plan.as_str() {
            "admin" => "admin", "editor" => "editor", _ => "max"
        }});
    }
    let init = headers.get("x-telegram-init-data").and_then(|v| v.to_str().ok()).unwrap_or("");
    let uid = auth::verify_telegram_init(init, &state.bot_token)?;
    if state.admin_ids.contains(&uid) {
        return Some(Caller { uid, source: "admin" });
    }
    None
}

fn result(id: Value, value: Value) -> Response {
    Json(json!({"jsonrpc": "2.0", "id": id, "result": value})).into_response()
}

fn fail(id: Value, code: i64, message: &str, status: StatusCode) -> Response {
    (status, Json(json!({"jsonrpc": "2.0", "id": id,
        "error": {"code": code, "message": message}}))).into_response()
}

async fn handle_rpc(body: &Value, caller: &Caller, state: &AppState) -> Response {
    let id = body.get("id").cloned().unwrap_or(Value::Null);
    match body.get("method").and_then(Value::as_str).unwrap_or("") {
        "initialize" => result(id, json!({
            "protocolVersion": PROTOCOL,
            "capabilities": {"tools": {"listChanged": false}},
            "serverInfo": {"name": "mn-mcp", "version": "0.1.0"},
            "instructions": "Draw on MilitärNews geo maps or create chart. Admins, editors and Max-plan users only."
        })),
        "notifications/initialized" => StatusCode::ACCEPTED.into_response(),
        "tools/list" => result(id, json!({"tools": tools::list()})),
        "tools/call" => {
            let name = body.get("params").and_then(|p| p.get("name")).and_then(Value::as_str).unwrap_or("");
            let Some(tool) = tools::TOOLS.iter().find(|tool| tool.name == name) else {
                return fail(id, -32602, &format!("Unknown tool: {name}"), StatusCode::OK);
            };
            let arguments = body.get("params").and_then(|p| p.get("arguments")).cloned().unwrap_or_else(|| json!({}));
            if !(tool.valid)(&arguments) {
                return fail(id, -32602, "Invalid tool arguments", StatusCode::OK);
            }
            let value = (tool.run)(caller, &arguments, state).await;
            result(id, value)
        }
        method => fail(id, -32601, &format!("Unknown method: {method}"), StatusCode::OK),
    }
}

async fn mcp(State(state): State<Arc<AppState>>, headers: HeaderMap, Json(body): Json<Value>) -> Response {
    let Some(caller) = authorize(&headers, &state) else {
        return (StatusCode::UNAUTHORIZED,
            [(axum::http::header::WWW_AUTHENTICATE, "Bearer")],
            Json(json!({"error": "Admin or an active Max pass is required"}))).into_response();
    };
    handle_rpc(&body, &caller, &state).await
}

async fn health() -> Response {
    mn_core::http::ok(json!({"ok": true, "service": "mn-mcp"}))
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    logging::init("mn-mcp");
    let config = mn_core::Config::from_env()?;
    let state = Arc::new(AppState {
        site_url: config.site_url,
        bot_token: config.bot_token,
        admin_ids: config.admin_ids,
        limits: Arc::new(limits::Limits::from_env()?),
    });
    let port = std::env::var("PORT").ok().and_then(|v| v.parse().ok()).unwrap_or(3099);
    let app = Router::new()
        .route("/health", axum::routing::get(health))
        .route("/mcp", post(mcp))
        .layer(axum::middleware::from_fn(mn_core::logging::trace_request))
        .with_state(state);
    tracing::info!(port, "MCP server ready");
    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    axum::serve(listener, app).await?;
    Ok(())
}
