//! One URL, one port: route site/data-API calls to mn-data-api and viz calls to viz-rs.
//!
//! The frontend sends both `Authorization: Bearer` and `x-api-key` on every
//! request, so the gateway can forward headers unchanged: each backend simply
//! ignores the header it does not use. Only the path decides the destination.

use std::env;
use std::net::SocketAddr;
use std::sync::Arc;

use axum::body::{Body, to_bytes};
use axum::extract::{Request, State};
use axum::http::{HeaderMap, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use axum::Router;
use mn_core::logging;
use reqwest::Client;
use tracing::{info, warn};

#[derive(Clone)]
struct GatewayState {
    client: Client,
    data_url: String,
    viz_url: String,
    tartar_url: String,
    mcp_url: String,
}

/// Choose the upstream by path. fwd's public short links (/s/*) and data API
/// routes stay on the data service; viz and tartar own their prefixes.
fn service_for(path: &str) -> &'static str {
    if path.starts_with("/tartar/") || path == "/tartar" {
        "tartar"
    } else if path == "/mcp" {
        "mcp"
    } else if path == "/healthz" || path.starts_with("/api/") || path.starts_with("/thumbs/") {
        "viz"
    } else {
        "data"
    }
}

fn join(base: &str, uri: &Uri) -> String {
    let mut url = format!("{}{}", base.trim_end_matches('/'), uri.path());
    if let Some(query) = uri.query() {
        url.push('?');
        url.push_str(query);
    }
    url
}

/// Forward every header except hop-by-hop ones the next hop must regenerate.
fn forward_headers(headers: &HeaderMap) -> HeaderMap {
    let mut out = HeaderMap::new();
    for (name, value) in headers {
        let lower = name.as_str().to_ascii_lowercase();
        if matches!(
            lower.as_str(),
            "host" | "connection" | "content-length" | "transfer-encoding" | "keep-alive" | "upgrade"
        ) {
            continue;
        }
        out.insert(name.clone(), value.clone());
    }
    out
}

async fn proxy(State(state): State<Arc<GatewayState>>, request: Request) -> Response {
    let path = request.uri().path().to_string();
    let method = request.method().clone();
    let service = service_for(&path);
    let target = match service {
        "viz" => &state.viz_url,
        "tartar" => &state.tartar_url,
        "mcp" => &state.mcp_url,
        _ => &state.data_url,
    };
    let url = join(target, &request.uri());
    let headers = forward_headers(request.headers());

    let body = match to_bytes(request.into_body(), 32 * 1024 * 1024).await {
        Ok(bytes) => bytes,
        Err(err) => {
            warn!(%err, "could not read request body");
            return (StatusCode::BAD_REQUEST, "invalid request body").into_response();
        }
    };

    let response = state
        .client
        .request(method.clone(), &url)
        .headers(headers)
        .body(body)
        .send()
        .await;

    let response = match response {
        Ok(response) => response,
        Err(err) => {
            warn!(%err, %service, %path, "upstream unavailable");
            return (StatusCode::BAD_GATEWAY, "backend unreachable").into_response();
        }
    };

    let status = StatusCode::from_u16(response.status().as_u16())
        .unwrap_or(StatusCode::BAD_GATEWAY);
    if status.is_server_error() {
        warn!(%service, %path, %status, "upstream error");
    } else {
        info!(%service, %path, %status, %method, "proxied");
    }

    let mut out = Response::builder().status(status);
    for (name, value) in response.headers() {
        let lower = name.as_str().to_ascii_lowercase();
        if matches!(
            lower.as_str(),
            "transfer-encoding" | "content-length" | "connection" | "content-encoding"
        ) {
            continue;
        }
        out = out.header(name, value);
    }
    match out.body(Body::from(response.bytes().await.unwrap_or_default())) {
        Ok(response) => response,
        Err(err) => {
            warn!(%err, "could not build proxy response");
            StatusCode::BAD_GATEWAY.into_response()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn routes_each_service() {
        assert_eq!(service_for("/api/search/text"), "viz");
        assert_eq!(service_for("/thumbs/key"), "viz");
        assert_eq!(service_for("/healthz"), "viz");
        assert_eq!(service_for("/tartar/health"), "tartar");
        assert_eq!(service_for("/tartar/reports"), "tartar");
        assert_eq!(service_for("/mcp"), "mcp");
        assert_eq!(service_for("/usage"), "data");
        assert_eq!(service_for("/newsmix/submissions"), "data");
        assert_eq!(service_for("/s/42"), "data");
    }

    #[test]
    fn joins_base_and_query() {
        let uri: Uri = "/usage?uid=7&kind=use".parse().unwrap();
        assert_eq!(join("http://data:3793/", &uri), "http://data:3793/usage?uid=7&kind=use");
    }

    #[test]
    fn drops_hop_by_hop_headers() {
        let mut headers = HeaderMap::new();
        headers.insert("authorization", "Bearer x".parse().unwrap());
        headers.insert("x-api-key", "k".parse().unwrap());
        headers.insert("host", "old".parse().unwrap());
        headers.insert("content-length", "10".parse().unwrap());
        let out = forward_headers(&headers);
        assert_eq!(out.get("authorization").unwrap(), "Bearer x");
        assert_eq!(out.get("x-api-key").unwrap(), "k");
        assert!(out.get("host").is_none());
        assert!(out.get("content-length").is_none());
    }
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    logging::init("mn-gateway");

    let state = Arc::new(GatewayState {
        client: Client::builder().build()?,
        data_url: env::var("DATA_API_URL").unwrap_or_else(|_| "http://mn-data:3793".into()),
        viz_url: env::var("VIZ_API_URL").unwrap_or_else(|_| "http://viz-rs:8080".into()),
        tartar_url: env::var("TARTAR_API_URL").unwrap_or_else(|_| "http://tartar:3795".into()),
        mcp_url: env::var("MCP_API_URL").unwrap_or_else(|_| "http://mn-mcp:3099".into()),
    });

    let port: u16 = env::var("PORT")
        .ok()
        .and_then(|value| value.parse().ok())
        .unwrap_or(8080);
    let bind = SocketAddr::from(([0, 0, 0, 0], port));

    let app = Router::new()
        .fallback(proxy)
        .layer(axum::middleware::from_fn(logging::trace_request))
        .with_state(state);

    info!(%bind, data = %env::var("DATA_API_URL").unwrap_or_default(), viz = %env::var("VIZ_API_URL").unwrap_or_default(), "gateway listening");
    let listener = tokio::net::TcpListener::bind(bind).await?;
    axum::serve(listener, app).await?;
    Ok(())
}
