//! HTTP-only MCP server (Streamable HTTP JSON-RPC): geo and chart tools plus
//! read-mostly access to Newsmix, fwd short links and litfass adverts.

mod fwd;
mod knowledge;
mod limits;
mod litfass;
mod newsmix;
mod tools;
mod upstream;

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
/// The data API's service name on the container network, used when no URL is configured.
const DEFAULT_DATA_URL: &str = "http://mn-data:3793";

pub struct AppState {
    pub site_url: String,
    pub bot_token: String,
    pub admin_ids: Vec<i64>,
    pub limits: limits::Limits,
    /// Short client for fire-and-forget telemetry.
    pub http: reqwest::Client,
    /// Client for tool calls that wait on the data API or litfass.
    pub api: reqwest::Client,
    pub data_url: String,
    pub data_key: String,
    /// Public prefix of fwd short links (`<prefix>/<id>`).
    pub fwd_base: String,
    pub litfass: litfass::Config,
    /// The mn-rag service the knowledge tools call.
    pub rag_url: String,
    pub rag_token: Option<String>,
}

#[derive(Debug)]
pub struct Caller {
    pub uid: i64,
    pub source: &'static str,
    /// Whether `uid` is a Telegram user id proven by Telegram's signature (Mini App
    /// init data). A site pass carries a numeric id that is not always one.
    pub telegram: bool,
}

fn authorize(headers: &HeaderMap, state: &AppState) -> Option<Caller> {
    let bearer = headers
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
        .map(str::trim)
        .unwrap_or("");
    if let Some(pass) = auth::verify_pass(bearer, &state.bot_token, &["admin", "editor", "max"]) {
        return Some(Caller { uid: pass.uid, telegram: false, source: match pass.plan.as_str() {
            "admin" => "admin", "editor" => "editor", _ => "max"
        }});
    }
    let init = headers.get("x-telegram-init-data").and_then(|v| v.to_str().ok()).unwrap_or("");
    let uid = auth::verify_telegram_init(init, &state.bot_token)?;
    if state.admin_ids.contains(&uid) {
        return Some(Caller { uid, source: "admin", telegram: true });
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
            "serverInfo": {"name": "mn-mcp", "version": "0.2.0"},
            "instructions": "Draw on MilitärNews geo maps, create charts, search Newsmix channels and their figures, \
                manage your fwd short links and read your litfass adverts. Admins, editors and Max-plan users only."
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

fn trimmed(url: String) -> String {
    url.trim_end_matches('/').to_string()
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    logging::init("mn-mcp");
    let config = mn_core::Config::from_env()?;
    let data_url = mn_core::config::var("MN_DATA_API_URL")
        .or_else(|| mn_core::config::var("API_BASE_URL"))
        .unwrap_or_else(|| DEFAULT_DATA_URL.to_string());
    let fwd_base = mn_core::config::var("FWD_BASE_URL").unwrap_or_else(|| format!("{}/s", trimmed(config.site_url.clone())));
    let state = Arc::new(AppState {
        site_url: config.site_url,
        bot_token: config.bot_token,
        admin_ids: config.admin_ids,
        limits: limits::Limits::from_env().await?,
        http: reqwest::Client::builder().timeout(std::time::Duration::from_secs(2)).build()?,
        api: reqwest::Client::builder().timeout(std::time::Duration::from_secs(15)).build()?,
        data_url: trimmed(data_url),
        data_key: mn_core::config::var("BACKEND_API_KEY")
            .or_else(|| mn_core::config::var("TELEGRAM_BOT_TOKEN"))
            .unwrap_or_default(),
        fwd_base: trimmed(fwd_base),
        litfass: litfass::Config::from_env(),
        rag_url: trimmed(
            mn_core::config::var("RAG_URL").unwrap_or_else(|| "http://mn-rag:8088".to_string()),
        ),
        rag_token: mn_core::config::var("RAG_API_TOKEN"),
    });
    let app = Router::new()
        .route("/health", axum::routing::get(health))
        .route("/mcp", post(mcp))
        .with_state(state);
    mn_core::http::serve(app, mn_core::config::parse_or("PORT", 3099)).await
}
