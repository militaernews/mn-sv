//! The OpenRouter chat call behind destination routing, ported from the Python
//! processor's `_call_llm`: one small JSON request per model. Any transport,
//! status or shape failure is just `None`, so the caller moves on to the next
//! model.

use std::time::Duration;

use serde_json::{json, Value};

const API: &str = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT: Duration = Duration::from_secs(15);

/// The request body for one classification: a single user prompt, low
/// temperature, a short answer and JSON output.
pub fn request_body(model: &str, prompt: &str) -> Value {
    json!({
        "model": model,
        "messages": [{ "role": "user", "content": prompt }],
        "temperature": 0.1,
        // Region + confidence fit in well under 60 tokens.
        "max_tokens": 60,
        "response_format": { "type": "json_object" }
    })
}

/// The first choice's content, trimmed; None for an empty or malformed answer.
pub fn content_of(response: &Value) -> Option<String> {
    response
        .pointer("/choices/0/message/content")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|content| !content.is_empty())
        .map(String::from)
}

/// Ask one model for a routing answer; None on any failure.
pub async fn call(http: &reqwest::Client, api_key: &str, model: &str, prompt: &str) -> Option<String> {
    let response = http
        .post(API)
        .timeout(TIMEOUT)
        .bearer_auth(api_key)
        .header("HTTP-Referer", "https://github.com/militaernews/mn-sv")
        .header("X-Title", "MilitärNews routing")
        .json(&request_body(model, prompt))
        .send()
        .await
        .ok()?;
    if !response.status().is_success() {
        return None;
    }
    let body: Value = response.json().await.ok()?;
    content_of(&body)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_request_is_small_and_json() {
        let body = request_body("model/a:free", "Classify this");
        assert_eq!(body["model"], "model/a:free");
        assert_eq!(body["messages"][0]["role"], "user");
        assert_eq!(body["messages"][0]["content"], "Classify this");
        assert_eq!(body["max_tokens"], 60);
        assert_eq!(body["response_format"]["type"], "json_object");
        assert!((body["temperature"].as_f64().unwrap() - 0.1).abs() < 1e-9);
    }

    #[test]
    fn reads_the_first_choice_and_trims() {
        let answer = json!({"choices": [{"message": {"content": "  {\"region\":\"ukraine\"}  "}}]});
        assert_eq!(content_of(&answer), Some("{\"region\":\"ukraine\"}".into()));
        assert_eq!(content_of(&json!({"choices": []})), None);
        assert_eq!(content_of(&json!({"choices": [{"message": {"content": "   "}}]})), None);
        assert_eq!(content_of(&json!({})), None);
    }
}
