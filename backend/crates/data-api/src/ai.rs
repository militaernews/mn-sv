//! Per-user AI provider keys (BYOK) for the geolocation tool.
//!
//! The SvelteKit server encrypts every key before it gets here (AES-256-GCM),
//! so this service only ever stores opaque ciphertext, a masked hint and the
//! chosen model. A database leak therefore exposes no usable key. The
//! plaintext never leaves the site server, and the browser only sees hints.

use std::collections::HashMap;
use std::sync::Arc;

use axum::Json;
use axum::extract::{Query, State};
use axum::response::Response;
use chrono::Utc;
use serde_json::{Value, json};
use sqlx::Row;

use crate::AppState;
use crate::dbutil::{ApiResult, all, execute};
use mn_core::http;

type Params = HashMap<String, String>;

/// The providers a key may belong to; the site's UI offers the same list.
pub const PROVIDERS: [&str; 4] = ["openrouter", "anthropic", "google", "openai"];

fn known_provider(provider: &str) -> bool {
    PROVIDERS.contains(&provider)
}

fn text(data: &Value, key: &str) -> String {
    data.get(key)
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string()
}

/// The fields a stored key must carry: a known provider, an owner, opaque
/// ciphertext and the masked hint shown back to the user (plus a model).
fn key_fields(data: &Value) -> Option<(String, String, String, String, String)> {
    let (subject, provider) = (text(data, "subject"), text(data, "provider"));
    let (ciphertext, hint, model) = (text(data, "key"), text(data, "hint"), text(data, "model"));
    if subject.is_empty() || !known_provider(&provider) || ciphertext.is_empty() || hint.is_empty()
    {
        return None;
    }
    Some((subject, provider, ciphertext, hint, model))
}

/// `GET /ai-keys?subject=`: what the browser may see - never the ciphertext.
pub async fn keys_get(
    Query(query): Query<Params>,
    State(state): State<Arc<AppState>>,
) -> ApiResult<Response> {
    let subject = query.get("subject").map(|value| value.trim()).unwrap_or("");
    if subject.is_empty() {
        return Ok(http::bad_request("missing subject"));
    }
    let rows = all(
        &state,
        "select provider, hint, model, created_at, updated_at, last_used_at
         from mn_ai_keys where subject=$1 order by provider",
        vec![json!(subject)],
    )
    .await?;
    let keys: Vec<Value> = rows
        .iter()
        .map(|row| {
            json!({
                "provider": row.get::<String, _>(0), "hint": row.get::<String, _>(1),
                "model": row.get::<String, _>(2), "createdAt": row.get::<i64, _>(3),
                "updatedAt": row.get::<i64, _>(4), "lastUsedAt": row.get::<Option<i64>, _>(5)
            })
        })
        .collect();
    Ok(http::ok(json!({ "keys": keys })))
}

/// `GET /ai-key?subject=&provider=`: the encrypted key for one provider.
/// Only the site server calls this; the browser-facing endpoint strips it.
pub async fn key_get(
    Query(query): Query<Params>,
    State(state): State<Arc<AppState>>,
) -> ApiResult<Response> {
    let subject = query.get("subject").map(|value| value.trim()).unwrap_or("");
    let provider = query
        .get("provider")
        .map(|value| value.trim())
        .unwrap_or("");
    if subject.is_empty() || !known_provider(provider) {
        return Ok(http::bad_request("missing subject or provider"));
    }
    let rows = all(
        &state,
        "select key_ciphertext, hint, model from mn_ai_keys where subject=$1 and provider=$2",
        vec![json!(subject), json!(provider)],
    )
    .await?;
    let Some(row) = rows.first() else {
        return Ok(http::not_found());
    };
    Ok(http::ok(json!({
        "key": row.get::<String, _>(0), "hint": row.get::<String, _>(1),
        "model": row.get::<String, _>(2)
    })))
}

/// `POST /ai-keys`: store or replace one provider key.
pub async fn key_post(
    State(state): State<Arc<AppState>>,
    Json(data): Json<Value>,
) -> ApiResult<Response> {
    let Some((subject, provider, ciphertext, hint, model)) = key_fields(&data) else {
        return Ok(http::bad_request("invalid key"));
    };
    let now = Utc::now().timestamp();
    execute(
        &state,
        "insert into mn_ai_keys (subject, provider, key_ciphertext, hint, model, created_at, updated_at)
         values ($1,$2,$3,$4,$5,$6,$6)
         on conflict (subject, provider) do update set key_ciphertext=excluded.key_ciphertext,
           hint=excluded.hint, model=excluded.model, updated_at=excluded.updated_at",
        vec![json!(subject), json!(provider), json!(ciphertext), json!(hint), json!(model), json!(now)],
    )
    .await?;
    Ok(http::ok(json!({ "ok": true, "updatedAt": now })))
}

/// `DELETE /ai-keys?subject=&provider=`: forget one provider key.
pub async fn key_delete(
    Query(query): Query<Params>,
    State(state): State<Arc<AppState>>,
) -> ApiResult<Response> {
    let subject = query.get("subject").map(|value| value.trim()).unwrap_or("");
    let provider = query
        .get("provider")
        .map(|value| value.trim())
        .unwrap_or("");
    if subject.is_empty() || !known_provider(provider) {
        return Ok(http::bad_request("missing subject or provider"));
    }
    execute(
        &state,
        "delete from mn_ai_keys where subject=$1 and provider=$2",
        vec![json!(subject), json!(provider)],
    )
    .await?;
    Ok(http::ok(json!({ "ok": true })))
}

/// `POST /ai-key/used`: stamp the last successful provider call.
pub async fn key_used(
    State(state): State<Arc<AppState>>,
    Json(data): Json<Value>,
) -> ApiResult<Response> {
    let (subject, provider) = (text(&data, "subject"), text(&data, "provider"));
    if subject.is_empty() || !known_provider(&provider) {
        return Ok(http::bad_request("missing subject or provider"));
    }
    execute(
        &state,
        "update mn_ai_keys set last_used_at=$3 where subject=$1 and provider=$2",
        vec![
            json!(subject),
            json!(provider),
            json!(Utc::now().timestamp()),
        ],
    )
    .await?;
    Ok(http::ok(json!({ "ok": true })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_complete_keys_for_known_providers() {
        let valid = json!({
            "subject": " 777 ", "provider": "openrouter", "key": "v1.a.b.c",
            "hint": "sk-or-…4f2a", "model": "openrouter/auto"
        });
        assert_eq!(
            key_fields(&valid),
            Some((
                "777".to_string(),
                "openrouter".to_string(),
                "v1.a.b.c".to_string(),
                "sk-or-…4f2a".to_string(),
                "openrouter/auto".to_string()
            ))
        );
    }

    #[test]
    fn rejects_unknown_providers_and_missing_fields() {
        for provider in ["", "openai-compatible", "OPENROUTER", "mistral"] {
            let data = json!({ "subject": "777", "provider": provider, "key": "x", "hint": "h" });
            assert_eq!(key_fields(&data), None, "{provider}");
        }
        let no_subject = json!({ "subject": " ", "provider": "openai", "key": "x", "hint": "h" });
        assert_eq!(key_fields(&no_subject), None);
        let no_cipher = json!({ "subject": "777", "provider": "openai", "hint": "h" });
        assert_eq!(key_fields(&no_cipher), None);
        let no_hint = json!({ "subject": "777", "provider": "openai", "key": "x" });
        assert_eq!(key_fields(&no_hint), None);
    }

    #[test]
    fn every_offered_provider_is_known() {
        for provider in PROVIDERS {
            assert!(known_provider(provider), "{provider}");
        }
        assert_eq!(PROVIDERS.len(), 4);
    }
}
