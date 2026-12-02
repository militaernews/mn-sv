//! fwd tools: the caller's short links, their click statistics, and creating a link.
//!
//! Links belong to an author string. The site files a link under the signed-in email or
//! Telegram id. The MCP caller is known by the numeric id in its pass, which is a Telegram id
//! only sometimes, so pass callers get their own author `mcp:<id>` (the site shows those links
//! to whoever holds the same pass). Callers whose Telegram id is proven by Telegram's
//! signature use the plain id, the same author as their Telegram sign-in on the site.

use reqwest::{Method, Url};
use serde_json::{json, Value};

use crate::tools::{allowed, arg_str, data, denied, error, is_object, opt_int, opt_str, report, Tool};
use crate::upstream;
use crate::{AppState, Caller};

const MAX_TITLE: usize = 200;
const MAX_TARGET: usize = 2048;
const DEFAULT_LIMIT: i64 = 50;
const MAX_LIMIT: i64 = 200;

pub fn tools() -> Vec<Tool> {
    vec![
        Tool {
            name: "fwd_links",
            description: "List your fwd short links, newest first, with their short URL, target, title, \
                creation time and click count. Optional words filter title, target and short URL.",
            schema: json!({
                "type": "object",
                "properties": {
                    "query": {"type": "string", "maxLength": 100, "description": "Words that must appear in title, target or short URL"},
                    "limit": {"type": "integer", "minimum": 1, "maximum": MAX_LIMIT, "description": "At most this many links (default 50)"}
                }
            }),
            valid: |args| is_object(args) && opt_str(args, "query", 100) && opt_int(args, "limit", 1, MAX_LIMIT),
            run: |caller, args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let links = match own_links(caller, state).await {
                    Ok(links) => links,
                    Err(message) => return error(&message),
                };
                let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(DEFAULT_LIMIT) as usize;
                let found = filter(links.iter().map(|link| present(link, &state.fwd_base)).collect(), arg_str(args, "query"));
                report(caller, state, "call", "fwd_links").await;
                data(json!({"total": found.len(), "links": found.into_iter().take(limit).collect::<Vec<_>>()}))
            }),
        },
        Tool {
            name: "fwd_stats",
            description: "Click statistics of your fwd short links: number of links and clicks, clicks per \
                day for the last 14 days with clicks, your ten most clicked links and the latest clicks \
                (time and link only).",
            schema: json!({"type": "object", "properties": {}}),
            valid: is_object,
            run: |caller, _args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let query = [("author", author(caller))];
                let (links, stats) = tokio::join!(
                    own_links(caller, state),
                    upstream::data_get(state, "/fwd/stats", &query),
                );
                let (links, stats) = match (links, stats) {
                    (Ok(links), Ok(stats)) => (links, stats),
                    (Err(message), _) | (_, Err(message)) => return error(&message),
                };
                let Some(value) = own_stats(&stats, &links, &state.fwd_base) else {
                    return error("The data service does not support per-user fwd statistics yet.");
                };
                report(caller, state, "call", "fwd_stats").await;
                data(value)
            }),
        },
        Tool {
            name: "fwd_create",
            description: "Create a fwd short link to an http(s) URL. A bare domain such as example.com/a gets \
                https://. Without a title the host and first path segment are used. Returns the short URL. \
                Counts as an export.",
            schema: json!({
                "type": "object",
                "properties": {
                    "target": {"type": "string", "minLength": 1, "maxLength": MAX_TARGET, "description": "Where the short link leads"},
                    "title": {"type": "string", "maxLength": MAX_TITLE, "description": "Label shown in your link list"}
                },
                "required": ["target"]
            }),
            valid: |args| is_object(args) && opt_str(args, "title", MAX_TITLE) && opt_str(args, "target", MAX_TARGET)
                && arg_str(args, "target").and_then(normalize_target).is_some(),
            run: |caller, args, state| Box::pin(async move {
                let Some(target) = arg_str(args, "target").and_then(normalize_target) else {
                    return error("target must be an http(s) URL");
                };
                if !allowed(caller, "export", state).await { return denied(state, "export").await; }
                let title = arg_str(args, "title").map(str::to_string).unwrap_or_else(|| default_title(&target));
                let body = json!({"author": author(caller), "target": target, "title": title});
                let link = match upstream::data(state, Method::POST, "/fwd/links", &[], Some(&body)).await {
                    Ok(link) => link,
                    Err(message) => return error(&message),
                };
                report(caller, state, "export", "fwd_create").await;
                data(present(&link, &state.fwd_base))
            }),
        },
    ]
}

/// The author the caller's links are filed under (see the module docs).
pub fn author(caller: &Caller) -> String {
    if caller.telegram { caller.uid.to_string() } else { format!("mcp:{}", caller.uid) }
}

/// The caller's links. The data API filters by author; the check here keeps anyone else's
/// links out even if that filter were ever ignored.
async fn own_links(caller: &Caller, state: &AppState) -> Result<Vec<Value>, String> {
    let author = author(caller);
    let body = upstream::data_get(state, "/fwd/links", &[("author", author.clone())]).await?;
    Ok(body.get("links").and_then(Value::as_array).into_iter().flatten()
        .filter(|link| link.get("author").and_then(Value::as_str) == Some(author.as_str()))
        .cloned()
        .collect())
}

fn short(base: &str, id: &Value) -> String {
    format!("{base}/{id}")
}

fn iso(ms: Option<i64>) -> Option<String> {
    ms.and_then(chrono::DateTime::from_timestamp_millis).map(|date| date.to_rfc3339())
}

/// A link as the caller sees it: no author, a short URL and a readable date.
fn present(link: &Value, base: &str) -> Value {
    let id = link.get("id").cloned().unwrap_or(Value::Null);
    json!({
        "id": id,
        "short": short(base, &id),
        "target": link.get("target"),
        "title": link.get("title"),
        "createdAt": iso(link.get("createdAt").and_then(Value::as_i64)),
        "clicks": link.get("clicks").and_then(Value::as_i64).unwrap_or(0),
    })
}

/// Links containing every word of `query` in title, target or short URL (any case).
fn filter(links: Vec<Value>, query: Option<&str>) -> Vec<Value> {
    let words: Vec<String> = query.unwrap_or("").to_lowercase().split_whitespace().map(String::from).collect();
    links.into_iter().filter(|link| {
        let text = ["title", "target", "short"].iter()
            .map(|key| link.get(*key).and_then(Value::as_str).unwrap_or(""))
            .collect::<Vec<_>>().join(" ").to_lowercase();
        words.iter().all(|word| text.contains(word.as_str()))
    }).collect()
}

/// The caller's statistics, or None when the answer covers links that are not theirs
/// (a data API without the author filter answers for everyone).
fn own_stats(stats: &Value, links: &[Value], base: &str) -> Option<Value> {
    let own: Vec<i64> = links.iter().filter_map(|link| link.get("id").and_then(Value::as_i64)).collect();
    let rows = |key: &str| stats.get(key).and_then(Value::as_array).cloned().unwrap_or_default();
    let top = rows("top");
    let recent = rows("recent");
    let mine = |id: Option<i64>| id.is_some_and(|id| own.contains(&id));
    if stats.get("links").and_then(Value::as_i64) != Some(own.len() as i64)
        || !top.iter().all(|row| mine(row.get("id").and_then(Value::as_i64)))
        || !recent.iter().all(|row| mine(row.get("linkId").and_then(Value::as_i64))) {
        return None;
    }
    Some(json!({
        "links": own.len(),
        "clicks": stats.get("clicks"),
        "perDay": stats.get("perDay"),
        "top": top.iter().map(|row| json!({
            "id": row.get("id"), "short": short(base, row.get("id").unwrap_or(&Value::Null)),
            "title": row.get("title"), "target": row.get("target"), "clicks": row.get("clicks"),
        })).collect::<Vec<_>>(),
        // Visitor addresses stay out of MCP answers.
        "recent": recent.iter().map(|row| json!({
            "linkId": row.get("linkId"), "title": row.get("title"),
            "at": iso(row.get("at").and_then(Value::as_i64)),
        })).collect::<Vec<_>>(),
    }))
}

/// User input as an absolute http(s) URL, like the site's fwd form: a bare domain gets
/// `https://`; other schemes, spaces and hosts without a dot (except localhost) are refused.
pub fn normalize_target(input: &str) -> Option<String> {
    let text = input.trim();
    if text.is_empty() || text.chars().any(char::is_whitespace) || text.len() > MAX_TARGET {
        return None;
    }
    let scheme = text.split_once(':').is_some_and(|(scheme, _)| {
        let mut chars = scheme.chars();
        chars.next().is_some_and(|c| c.is_ascii_alphabetic())
            && chars.all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '.' | '-'))
    });
    let url = Url::parse(&if scheme { text.to_string() } else { format!("https://{text}") }).ok()?;
    if !matches!(url.scheme(), "http" | "https") { return None; }
    let host = url.host_str()?;
    if !host.contains('.') && host != "localhost" { return None; }
    Some(url.to_string())
}

/// A readable default title: host without `www.` plus the first path segment.
pub fn default_title(target: &str) -> String {
    let Ok(url) = Url::parse(target) else { return target.chars().take(120).collect() };
    let host = url.host_str().unwrap_or("").trim_start_matches("www.");
    let segment = url.path_segments().and_then(|mut segments| segments.find(|s| !s.is_empty()));
    let title = match segment { Some(segment) => format!("{host}/{segment}"), None => host.to_string() };
    title.chars().take(120).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tool(name: &str) -> &'static Tool {
        crate::tools::TOOLS.iter().find(|tool| tool.name == name).unwrap()
    }

    #[test]
    fn normalizes_targets_like_the_site() {
        assert_eq!(normalize_target("example.com/a").as_deref(), Some("https://example.com/a"));
        assert_eq!(normalize_target(" http://example.org ").as_deref(), Some("http://example.org/"));
        assert_eq!(normalize_target("http://localhost:3000/x").as_deref(), Some("http://localhost:3000/x"));
        assert!(normalize_target("javascript:alert(1)").is_none());
        assert!(normalize_target("ftp://example.com").is_none());
        assert!(normalize_target("not a url").is_none());
        assert!(normalize_target("intranet").is_none());
        assert!(normalize_target("").is_none());
    }

    #[test]
    fn default_titles_use_host_and_first_segment() {
        assert_eq!(default_title("https://www.example.com/news/item"), "example.com/news");
        assert_eq!(default_title("https://example.com/"), "example.com");
    }

    #[test]
    fn authors_never_mix_pass_ids_with_telegram_ids() {
        assert_eq!(author(&Caller { uid: 42, source: "max", telegram: false }), "mcp:42");
        assert_eq!(author(&Caller { uid: 42, source: "admin", telegram: true }), "42");
    }

    #[test]
    fn presents_and_filters_links() {
        let link = present(&json!({"id": 7, "author": "mcp:1", "target": "https://a.org/x", "title": "Report",
            "createdAt": 0, "clicks": 3}), "https://site/s");
        assert_eq!(link["short"], "https://site/s/7");
        assert!(link.get("author").is_none());
        assert_eq!(link["createdAt"], "1970-01-01T00:00:00+00:00");
        let links = vec![link, present(&json!({"id": 8, "target": "https://b.org", "title": "Other"}), "https://site/s")];
        assert_eq!(filter(links.clone(), Some("report A.ORG")).len(), 1);
        assert_eq!(filter(links.clone(), Some("site/s/8")).len(), 1);
        assert_eq!(filter(links, None).len(), 2);
    }

    #[test]
    fn stats_are_refused_when_they_cover_other_links() {
        let links = vec![json!({"id": 1}), json!({"id": 2})];
        let stats = json!({"links": 2, "clicks": 5, "perDay": [],
            "top": [{"id": 1, "clicks": 5}], "recent": [{"linkId": 1, "address": "x", "at": 0}]});
        let value = own_stats(&stats, &links, "https://site/s").unwrap();
        assert_eq!(value["top"][0]["short"], "https://site/s/1");
        assert!(value["recent"][0].get("address").is_none());
        let global = json!({"links": 9, "clicks": 5, "top": [], "recent": []});
        assert!(own_stats(&global, &links, "b").is_none());
        let foreign = json!({"links": 2, "top": [{"id": 3}], "recent": []});
        assert!(own_stats(&foreign, &links, "b").is_none());
    }

    #[test]
    fn validators() {
        let create = tool("fwd_create");
        assert!((create.valid)(&json!({"target": "example.com"})));
        assert!((create.valid)(&json!({"target": "https://example.com", "title": "x"})));
        assert!(!(create.valid)(&json!({})));
        assert!(!(create.valid)(&json!({"target": "javascript:alert(1)"})));
        assert!(!(create.valid)(&json!({"target": "example.com", "title": "x".repeat(201)})));
        assert!((tool("fwd_links").valid)(&json!({"query": "a", "limit": 10})));
        assert!(!(tool("fwd_links").valid)(&json!({"limit": 0})));
        assert!((tool("fwd_stats").valid)(&json!({})));
    }
}
