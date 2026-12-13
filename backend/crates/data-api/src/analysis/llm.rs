//! A small OpenRouter client restricted to free models (ids ending in
//! `:free`). Models come from `OPENROUTER_MODELS` (comma list) first, then from
//! OpenRouter's public model list; a request moves on to the next model when
//! one is rate-limited, fails or answers with something unusable.

use std::time::{Duration, Instant};

use anyhow::{anyhow, bail, Result};
use serde_json::{json, Value};
use tokio::sync::Mutex;

const API: &str = "https://openrouter.ai/api/v1";
/// Rediscover the free models this often; the catalogue changes.
const MODELS_TTL: Duration = Duration::from_secs(6 * 3600);
/// Models tried for one request before giving up until the next run.
const MAX_ATTEMPTS: usize = 4;
const PAUSE_BETWEEN_ATTEMPTS: Duration = Duration::from_secs(3);

pub fn is_free(id: &str) -> bool {
    id.ends_with(":free")
}

/// Free text models from OpenRouter's `/models` response, longest context first.
pub fn free_models(list: &Value) -> Vec<String> {
    let mut models: Vec<(i64, String)> = list
        .get("data")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|model| {
            let id = model.get("id")?.as_str()?;
            if !is_free(id) {
                return None;
            }
            let modalities = |key: &str| {
                model.pointer(&format!("/architecture/{key}")).and_then(Value::as_array).map(|list| {
                    list.iter().any(|value| value.as_str() == Some("text"))
                })
            };
            if modalities("input_modalities") == Some(false) || modalities("output_modalities") == Some(false) {
                return None;
            }
            let context = model.get("context_length").and_then(Value::as_i64).unwrap_or(0);
            Some((context, id.to_string()))
        })
        .collect();
    models.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.cmp(&b.1)));
    models.into_iter().map(|(_, id)| id).collect()
}

/// The configured free models in their order, then the discovered ones.
pub fn model_order(configured: &str, discovered: &[String]) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for id in configured.split(',').map(str::trim).chain(discovered.iter().map(String::as_str)) {
        if is_free(id) && !out.iter().any(|known| known == id) {
            out.push(id.to_string());
        }
    }
    out
}

/// Requests per UTC day, so the free tier's daily allowance is never exceeded.
#[derive(Debug)]
pub struct Budget {
    day: i64,
    used: u32,
    limit: u32,
}

impl Budget {
    pub fn new(limit: u32) -> Self {
        Self { day: 0, used: 0, limit }
    }

    /// Take one request for `day` (days since 1970); false once the day's allowance is used.
    pub fn take(&mut self, day: i64) -> bool {
        if day != self.day {
            self.day = day;
            self.used = 0;
        }
        if self.used >= self.limit {
            return false;
        }
        self.used += 1;
        true
    }
}

pub struct OpenRouter {
    client: reqwest::Client,
    key: String,
    configured: String,
    discovered: Mutex<Option<(Instant, Vec<String>)>>,
    budget: Mutex<Budget>,
}

impl OpenRouter {
    /// From `OPENROUTER_API_KEY`, `OPENROUTER_MODELS` and `OPENROUTER_DAILY_LIMIT`;
    /// `None` without a key.
    pub fn from_env() -> Option<Self> {
        let key = std::env::var("OPENROUTER_API_KEY").ok().filter(|key| !key.trim().is_empty())?;
        let limit = std::env::var("OPENROUTER_DAILY_LIMIT").ok().and_then(|v| v.trim().parse().ok()).unwrap_or(40);
        let client = reqwest::Client::builder().timeout(Duration::from_secs(120)).build().ok()?;
        Some(Self {
            client,
            key: key.trim().to_string(),
            configured: std::env::var("OPENROUTER_MODELS").unwrap_or_default(),
            discovered: Mutex::new(None),
            budget: Mutex::new(Budget::new(limit)),
        })
    }

    async fn models(&self) -> Vec<String> {
        let mut cache = self.discovered.lock().await;
        let stale = cache.as_ref().is_none_or(|(at, _)| at.elapsed() > MODELS_TTL);
        if stale {
            match self.client.get(format!("{API}/models")).send().await {
                Ok(response) if response.status().is_success() => match response.json::<Value>().await {
                    Ok(list) => *cache = Some((Instant::now(), free_models(&list))),
                    Err(error) => tracing::warn!(%error, "openrouter model list unreadable"),
                },
                Ok(response) => tracing::warn!(status = %response.status(), "openrouter model list failed"),
                Err(error) => tracing::warn!(%error, "openrouter model list failed"),
            }
        }
        let discovered = cache.as_ref().map(|(_, list)| list.as_slice()).unwrap_or(&[]);
        model_order(&self.configured, discovered)
    }

    /// Ask the free models in turn until one answers with something `parse`
    /// accepts. Returns the model id and the parsed answer.
    pub async fn ask<T>(&self, system: &str, user: &str, parse: impl Fn(&str) -> Option<T>) -> Result<(String, T)> {
        let models = self.models().await;
        if models.is_empty() {
            bail!("no free OpenRouter model available");
        }
        let mut last = anyhow!("no attempt made");
        for (attempt, model) in models.iter().take(MAX_ATTEMPTS).enumerate() {
            if attempt > 0 {
                tokio::time::sleep(PAUSE_BETWEEN_ATTEMPTS).await;
            }
            if !self.budget.lock().await.take(chrono::Utc::now().timestamp().div_euclid(86_400)) {
                bail!("daily OpenRouter allowance used");
            }
            let body = json!({
                "model": model,
                "temperature": 0.2,
                "max_tokens": 1200,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            });
            let response = match self.client.post(format!("{API}/chat/completions")).bearer_auth(&self.key).json(&body).send().await {
                Ok(response) => response,
                Err(error) => {
                    last = anyhow!("{model}: {error}");
                    continue;
                }
            };
            let status = response.status();
            // A rejected key or exhausted credit affects every model alike.
            if matches!(status.as_u16(), 401 | 402 | 403) {
                bail!("{model}: OpenRouter refused the request ({status})");
            }
            let reply: Value = match response.json().await {
                Ok(reply) => reply,
                Err(error) => {
                    last = anyhow!("{model}: {status}: {error}");
                    continue;
                }
            };
            if !status.is_success() || reply.get("error").is_some() {
                last = anyhow!("{model}: {status}: {}", reply.get("error").cloned().unwrap_or(Value::Null));
                continue;
            }
            let content = reply.pointer("/choices/0/message/content").and_then(Value::as_str).unwrap_or("");
            match parse(content) {
                Some(value) => return Ok((model.clone(), value)),
                None => last = anyhow!("{model}: unusable answer"),
            }
        }
        Err(last)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_only_free_text_models() {
        let list = json!({"data": [
            {"id": "a/paid", "context_length": 999_999},
            {"id": "b/small:free", "context_length": 8_000},
            {"id": "c/large:free", "context_length": 128_000},
            {"id": "d/image:free", "context_length": 200_000,
             "architecture": {"input_modalities": ["text"], "output_modalities": ["image"]}},
            {"id": "e/plain:free"}
        ]});
        assert_eq!(free_models(&list), vec!["c/large:free", "b/small:free", "e/plain:free"]);
        assert!(free_models(&json!({})).is_empty());
    }

    #[test]
    fn configured_models_come_first_and_must_be_free() {
        let discovered = vec!["c/large:free".to_string(), "b/small:free".to_string()];
        assert_eq!(
            model_order(" b/small:free, x/paid ,, z/new:free", &discovered),
            vec!["b/small:free", "z/new:free", "c/large:free"]
        );
        assert_eq!(model_order("", &discovered), discovered);
    }

    #[test]
    fn the_budget_resets_daily() {
        let mut budget = Budget::new(2);
        assert!(budget.take(1));
        assert!(budget.take(1));
        assert!(!budget.take(1));
        assert!(budget.take(2));
    }
}
