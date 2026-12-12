//! knowledge tools: searching and filling the RAG knowledge base.
//!
//! The tools are thin clients of the mn-rag HTTP API (`RAG_URL`): the service
//! owns chunking, embedding and the Qdrant collection, so the MCP side only
//! validates arguments, forwards them and reports usage.

use reqwest::Method;
use serde_json::{json, Value};

use crate::tools::{allowed, arg_str, data, denied, error, is_object, opt_int, opt_str, report, Tool};
use crate::AppState;

const MAX_QUERY: usize = 500;
const MAX_DOCUMENTS: usize = 20;
const MAX_TITLE: usize = 200;
const MAX_URL: usize = 2048;
const MAX_TEXT: usize = 200_000;
const MAX_K: i64 = 25;
const MAX_NEWS: i64 = 5_000;

pub fn tools() -> Vec<Tool> {
    vec![
        Tool {
            name: "knowledge_search",
            description: "Search the military knowledge base - collected news texts and documents - \
                and return the closest passages with their text, source, channel or document title, \
                date and similarity score. Optionally restrict to news or documents, one channel or \
                one language.",
            schema: json!({
                "type": "object",
                "properties": {
                    "query": {"type": "string", "minLength": 1, "maxLength": MAX_QUERY, "description": "What to look for, in any language"},
                    "k": {"type": "integer", "minimum": 1, "maximum": MAX_K, "description": "At most this many passages (default 8)"},
                    "source": {"type": "string", "enum": ["news", "document"], "description": "Only news texts or only documents"},
                    "channelId": {"type": "integer", "description": "Only texts of this Telegram channel id"},
                    "language": {"type": "string", "maxLength": 10, "description": "Only texts in this language code"}
                },
                "required": ["query"]
            }),
            valid: |args| {
                is_object(args)
                    && arg_str(args, "query").is_some_and(|query| query.chars().count() <= MAX_QUERY)
                    && opt_int(args, "k", 1, MAX_K)
                    && opt_str(args, "source", 8)
                    && opt_str(args, "language", 10)
                    && args.get("channelId").is_none_or(|value| value.is_null() || value.is_i64())
            },
            run: |caller, args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let mut filters = json!({});
                if let Some(source) = arg_str(args, "source") { filters["source"] = json!(source); }
                if let Some(channel) = args.get("channelId").and_then(Value::as_i64) {
                    filters["channelId"] = json!(channel);
                }
                if let Some(language) = arg_str(args, "language") { filters["language"] = json!(language); }
                let body = json!({
                    "query": arg_str(args, "query").unwrap_or_default(),
                    "k": args.get("k").and_then(Value::as_i64).unwrap_or(8),
                    "filters": filters,
                });
                match knowledge(state, "/search", &body).await {
                    Ok(answer) => {
                        report(caller, state, "call", "knowledge_search").await;
                        data(answer)
                    }
                    Err(message) => error(&message),
                }
            }),
        },
        Tool {
            name: "knowledge_ingest",
            description: "Add texts to the knowledge base: documents (title, text, optional URL) or \
                recent posts of the news database (optionally one channel, a start time and a limit). \
                Embedding runs during the call and can take a while for many posts. Counts as an export.",
            schema: json!({
                "type": "object",
                "properties": {
                    "documents": {
                        "type": "array", "minItems": 1, "maxItems": MAX_DOCUMENTS,
                        "items": {
                            "type": "object",
                            "properties": {
                                "title": {"type": "string", "minLength": 1, "maxLength": MAX_TITLE},
                                "text": {"type": "string", "minLength": 1, "maxLength": MAX_TEXT},
                                "url": {"type": "string", "maxLength": MAX_URL}
                            },
                            "required": ["title", "text"]
                        }
                    },
                    "news": {
                        "type": "object",
                        "properties": {
                            "channelId": {"type": "integer", "description": "Only this channel's posts"},
                            "since": {"type": "integer", "description": "Unix seconds; posts from then on (default the last 7 days)"},
                            "limit": {"type": "integer", "minimum": 1, "maximum": MAX_NEWS, "description": "At most this many posts (default 500)"}
                        }
                    }
                }
            }),
            valid: |args| {
                is_object(args)
                    && (args.get("documents").and_then(Value::as_array).is_some_and(|documents| documents_valid(documents))
                        || args.get("news").is_some_and(news_valid))
            },
            run: |caller, args, state| Box::pin(async move {
                if !allowed(caller, "export", state).await { return denied(state, "export").await; }
                let body = json!({
                    "documents": args.get("documents").cloned().unwrap_or_else(|| json!([])),
                    "news": args.get("news").cloned(),
                });
                match knowledge(state, "/ingest", &body).await {
                    Ok(answer) => {
                        report(caller, state, "export", "knowledge_ingest").await;
                        data(answer)
                    }
                    Err(message) => error(&message),
                }
            }),
        },
    ]
}

fn documents_valid(documents: &[Value]) -> bool {
    !documents.is_empty()
        && documents.len() <= MAX_DOCUMENTS
        && documents.iter().all(|document| {
            document.get("title").and_then(Value::as_str).is_some_and(|title| {
                !title.trim().is_empty() && title.chars().count() <= MAX_TITLE
            }) && document.get("text").and_then(Value::as_str).is_some_and(|text| {
                !text.trim().is_empty() && text.chars().count() <= MAX_TEXT
            }) && document.get("url").is_none_or(|url| {
                url.as_str().is_some_and(|url| url.chars().count() <= MAX_URL)
            })
        })
}

fn news_valid(news: &Value) -> bool {
    news.is_object()
        && news.get("channelId").is_none_or(|value| value.is_null() || value.is_i64())
        && news.get("since").is_none_or(|value| value.is_null() || value.is_i64())
        && news.get("limit").is_none_or(|value| {
            value.is_null() || value.as_i64().is_some_and(|limit| (1..=MAX_NEWS).contains(&limit))
        })
}

/// One mn-rag request; the JSON answer, or a message for the caller.
async fn knowledge(state: &AppState, path: &str, body: &Value) -> Result<Value, String> {
    let url = format!("{}{path}", state.rag_url.trim_end_matches('/'));
    let mut request = state.api.request(Method::POST, url);
    if let Some(token) = &state.rag_token {
        request = request.bearer_auth(token);
    }
    let response = request.json(body).send().await.map_err(|error| {
        tracing::warn!(%error, path, "RAG unreachable");
        "The knowledge service is unavailable. Try again shortly.".to_string()
    })?;
    let status = response.status();
    let body: Value = response.json().await.unwrap_or(Value::Null);
    if !status.is_success() {
        tracing::warn!(%status, path, "knowledge request failed");
        let message = body
            .get("error")
            .and_then(Value::as_str)
            .or_else(|| body.get("message").and_then(Value::as_str));
        return Err(message.unwrap_or("The knowledge service failed.").to_string());
    }
    Ok(body)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tool(name: &str) -> &'static Tool {
        crate::tools::TOOLS.iter().find(|tool| tool.name == name).unwrap()
    }

    #[test]
    fn search_needs_a_query_and_optional_filters() {
        let search = tool("knowledge_search");
        assert!((search.valid)(&json!({"query": "drone"})));
        assert!((search.valid)(&json!({"query": "drone", "k": 5, "source": "news", "channelId": -100})));
        assert!(!(search.valid)(&json!({})));
        assert!(!(search.valid)(&json!({"query": "  "})));
        assert!(!(search.valid)(&json!({"query": "a", "k": 0})));
        assert!(!(search.valid)(&json!({"query": "a", "channelId": "x"})));
        assert!(!(search.valid)(&json!({"query": "a", "language": "x".repeat(11)})));
    }

    #[test]
    fn ingest_takes_documents_or_a_news_query() {
        let ingest = tool("knowledge_ingest");
        assert!((ingest.valid)(&json!({"documents": [{"title": "Field manual", "text": "Some text."}]})));
        assert!((ingest.valid)(&json!({"documents": [{"title": "t", "text": "x", "url": "https://example.com"}]})));
        assert!((ingest.valid)(&json!({"news": {"channelId": -100, "since": 1_790_000_000, "limit": 100}})));
        assert!((ingest.valid)(&json!({"news": {}})));
        assert!(!(ingest.valid)(&json!({})));
        assert!(!(ingest.valid)(&json!({"documents": []})));
        assert!(!(ingest.valid)(&json!({"documents": [{"title": "", "text": "x"}]})));
        assert!(!(ingest.valid)(&json!({"documents": [{"title": "t", "text": "  "}]})));
        assert!(!(ingest.valid)(&json!({"news": {"limit": 0}})));
        assert!(!(ingest.valid)(&json!({"news": {"since": "yesterday"}})));
    }
}
