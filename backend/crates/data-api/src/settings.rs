//! Site-wide settings as small JSON documents under a fixed set of keys.

use std::sync::Arc;

use axum::extract::{Query, State};
use axum::response::Response;
use axum::Json;
use chrono::Utc;
use serde_json::{json, Value};
use sqlx::Row;

use crate::dbutil::{all, execute, ApiResult};
use crate::AppState;
use mn_core::http;

/// Only these keys can be read or written; anything else is rejected.
pub const KEYS: &[&str] = &["chart_watermark"];
/// Settings are small documents; larger bodies are refused.
pub const MAX_VALUE_BYTES: usize = 4_096;

/// Validate a write: a known key and a JSON object of bounded size.
pub fn validate(key: &str, value: &Value) -> Result<(), &'static str> {
    if !KEYS.contains(&key) {
        return Err("unknown setting");
    }
    if !value.is_object() {
        return Err("setting value must be an object");
    }
    if value.to_string().len() > MAX_VALUE_BYTES {
        return Err("setting value too large");
    }
    Ok(())
}

pub async fn get(
    Query(query): Query<std::collections::HashMap<String, String>>,
    State(state): State<Arc<AppState>>,
) -> ApiResult<Response> {
    let key = query.get("key").map(String::as_str).unwrap_or("");
    if !KEYS.contains(&key) {
        return Ok(http::bad_request("unknown setting"));
    }
    let rows = all(&state, "select value, updated_at from mn_settings where key=$1", vec![json!(key)]).await?;
    let row = rows.first();
    let value = row.and_then(|row| row.try_get::<Value, _>(0).ok());
    let updated = row.map(|row| row.get::<i64, _>(1));
    Ok(http::ok(json!({"key": key, "value": value, "updatedAt": updated})))
}

pub async fn post(State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let key = data.get("key").and_then(Value::as_str).unwrap_or("");
    let value = data.get("value").cloned().unwrap_or(Value::Null);
    if let Err(message) = validate(key, &value) {
        return Ok(http::bad_request(message));
    }
    execute(&state,
        "insert into mn_settings (key, value, updated_at) values ($1, $2::jsonb, $3)
         on conflict (key) do update set value=excluded.value, updated_at=excluded.updated_at",
        vec![json!(key), value, json!(Utc::now().timestamp_millis())]).await?;
    Ok(http::ok(json!({"ok": true})))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_known_key_with_object() {
        assert!(validate("chart_watermark", &json!({"asset": "wordmark", "opacity": 0.8})).is_ok());
    }

    #[test]
    fn rejects_unknown_keys_and_non_objects() {
        assert_eq!(validate("anything", &json!({})), Err("unknown setting"));
        assert_eq!(validate("chart_watermark", &json!("none")), Err("setting value must be an object"));
        assert_eq!(validate("chart_watermark", &Value::Null), Err("setting value must be an object"));
    }

    #[test]
    fn rejects_oversized_values() {
        let big = "x".repeat(MAX_VALUE_BYTES);
        assert_eq!(validate("chart_watermark", &json!({"asset": big})), Err("setting value too large"));
    }
}
