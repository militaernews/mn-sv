//! Newsmix tools: search the tracked channels, one channel's figures, the network overview
//! and the engagement ranking. Read-only; everything comes from the data API's `/newsmix` routes.

use serde_json::{json, Map, Value};

use crate::tools::{allowed, arg_str, data, denied, error, is_object, opt_bool, opt_int, opt_str, report, Tool};
use crate::upstream::data_get;

const DEFAULT_LIMIT: i64 = 20;
const MAX_LIMIT: i64 = 50;
/// How many linked channels `newsmix_channel` lists per direction.
const NEIGHBOURS: usize = 5;

pub fn tools() -> Vec<Tool> {
    vec![
        Tool {
            name: "newsmix_search",
            description: "Search the channels Newsmix tracks by name, display name or @username, \
                optionally filtered by region and language. Returns id, name, username, region, language, \
                editorial reliability (1 = unreliable … 5 = very reliable) and rating.",
            schema: json!({
                "type": "object",
                "properties": {
                    "query": {"type": "string", "maxLength": 100, "description": "Words in the channel name, display name or username; empty lists all"},
                    "region": {"type": "string", "maxLength": 40, "description": "Region (bias) code, exact match, e.g. ru, ua"},
                    "language": {"type": "string", "maxLength": 10, "description": "Language code, e.g. de, en, ru"},
                    "active": {"type": "boolean", "description": "Only channels that are collected right now (default true)"},
                    "limit": {"type": "integer", "minimum": 1, "maximum": MAX_LIMIT, "description": "At most this many results (default 20)"}
                }
            }),
            valid: |args| is_object(args) && opt_str(args, "query", 100) && opt_str(args, "region", 40)
                && opt_str(args, "language", 10) && opt_bool(args, "active") && opt_int(args, "limit", 1, MAX_LIMIT),
            run: |caller, args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let active = args.get("active").and_then(Value::as_bool).unwrap_or(true);
                let mut query = vec![("active", if active { "true".to_string() } else { String::new() })];
                if let Some(region) = arg_str(args, "region") { query.push(("bias", region.to_string())); }
                let sources = match data_get(state, "/newsmix/sources", &query).await {
                    Ok(body) => list(&body, "sources"),
                    Err(message) => return error(&message),
                };
                let filter = Filter { query: arg_str(args, "query"), language: arg_str(args, "language") };
                let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(DEFAULT_LIMIT) as usize;
                report(caller, state, "call", "newsmix_search").await;
                data(search(&sources, &filter, limit))
            }),
        },
        Tool {
            name: "newsmix_channel",
            description: "Details of one Newsmix channel by channel_id or username: description, region, \
                language, reliability with its note, engagement (ERR = average views per post relative to \
                subscribers, ERR24 = the same after about 24 hours, ER = reactions and forwards relative to \
                views, all in percent) for the last 7 and 30 days against the period before, a daily series, \
                measured signals (corroborated and sourced posts, subscribers, posting rate, forward share) \
                and the channels it links to most and that link to it most.",
            schema: json!({
                "type": "object",
                "properties": {
                    "channel_id": {"type": "integer", "description": "Telegram channel id as listed by newsmix_search"},
                    "username": {"type": "string", "maxLength": 33, "description": "Public @username"},
                    "days": {"type": "integer", "minimum": 7, "maximum": 365, "description": "Length of the daily series (default 30)"}
                }
            }),
            valid: |args| {
                let id = args.get("channel_id").is_some_and(Value::is_i64);
                let username = arg_str(args, "username").is_some_and(valid_username);
                is_object(args) && (id != username) && opt_int(args, "days", 7, 365)
                    && opt_str(args, "username", 33)
            },
            run: |caller, args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let found = match args.get("channel_id").and_then(Value::as_i64) {
                    Some(id) => data_get(state, "/newsmix/sources", &[("id", id.to_string())]).await
                        .map(|body| list(&body, "sources").into_iter().next()),
                    None => {
                        let username = arg_str(args, "username").unwrap_or("");
                        data_get(state, "/newsmix/sources", &[]).await
                            .map(|body| by_username(&list(&body, "sources"), username).cloned())
                    }
                };
                let source = match found {
                    Ok(Some(source)) => source,
                    Ok(None) => return error("No Newsmix channel matches. Use newsmix_search to find one."),
                    Err(message) => return error(&message),
                };
                let id = source.get("channelId").and_then(Value::as_i64).unwrap_or(0);
                let days = args.get("days").and_then(Value::as_i64).unwrap_or(30);
                let engagement_query = [("channelId", id.to_string()), ("days", days.to_string())];
                let (engagement, network) = tokio::join!(
                    data_get(state, "/newsmix/engagement", &engagement_query),
                    data_get(state, "/newsmix/network", &[]),
                );
                let engagement = match engagement { Ok(body) => body, Err(message) => return error(&message) };
                let network = match network { Ok(body) => body, Err(message) => return error(&message) };
                report(caller, state, "call", "newsmix_channel").await;
                data(channel_report(&source, &engagement, &network))
            }),
        },
        Tool {
            name: "newsmix_overview",
            description: "Newsmix at a glance: tracked and active sources, regions, languages, collected and \
                forwarded posts, audience reach, posts per day over the last 30 days, the feeds, the most \
                active channels, much-cited channels that are not tracked yet and citation totals.",
            schema: json!({"type": "object", "properties": {}}),
            valid: is_object,
            run: |caller, _args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let body = match data_get(state, "/newsmix/overview", &[]).await {
                    Ok(body) => body,
                    Err(message) => return error(&message),
                };
                report(caller, state, "call", "newsmix_overview").await;
                data(overview(body))
            }),
        },
        Tool {
            name: "newsmix_ranking",
            description: "Active Newsmix channels with at least 1,000 subscribers and 5 posts in the last \
                30 days, ranked by ERR (views per post relative to subscribers, in percent), with ERR24, \
                ER and subscribers. Optionally limited to one region.",
            schema: json!({
                "type": "object",
                "properties": {
                    "region": {"type": "string", "maxLength": 40, "description": "Region (bias) code, exact match"},
                    "limit": {"type": "integer", "minimum": 1, "maximum": MAX_LIMIT, "description": "At most this many channels (default 20)"}
                }
            }),
            valid: |args| is_object(args) && opt_str(args, "region", 40) && opt_int(args, "limit", 1, MAX_LIMIT),
            run: |caller, args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let body = match data_get(state, "/newsmix/engagement", &[]).await {
                    Ok(body) => body,
                    Err(message) => return error(&message),
                };
                let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(DEFAULT_LIMIT) as usize;
                report(caller, state, "call", "newsmix_ranking").await;
                data(ranking(&body, arg_str(args, "region"), limit))
            }),
        },
    ]
}

fn list(body: &Value, key: &str) -> Vec<Value> {
    body.get(key).and_then(Value::as_array).cloned().unwrap_or_default()
}

fn field<'a>(value: &'a Value, key: &str) -> &'a str {
    value.get(key).and_then(Value::as_str).unwrap_or("")
}

/// A Telegram username, with or without the leading `@`.
fn valid_username(value: &str) -> bool {
    let name = value.strip_prefix('@').unwrap_or(value);
    (4..=32).contains(&name.len()) && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
}

/// The source with this username, ignoring case and a leading `@`.
fn by_username<'a>(sources: &'a [Value], username: &str) -> Option<&'a Value> {
    let wanted = username.trim_start_matches('@');
    sources.iter().find(|source| field(source, "username").eq_ignore_ascii_case(wanted))
}

/// The public view of a source row: no collector account, feed or avatar internals.
fn summary(source: &Value) -> Value {
    let display = field(source, "displayName");
    let username = field(source, "username");
    json!({
        "channelId": source.get("channelId"),
        "name": if display.is_empty() { field(source, "channelName") } else { display },
        "channelName": source.get("channelName"),
        "username": (!username.is_empty()).then_some(username),
        "url": (!username.is_empty()).then(|| format!("https://t.me/{username}")),
        "region": source.get("bias"),
        "language": source.get("language"),
        "reliability": source.get("reliability"),
        "rating": source.get("rating"),
        "active": source.get("isActive"),
    })
}

struct Filter<'a> {
    query: Option<&'a str>,
    language: Option<&'a str>,
}

/// Whether a source matches: every query word appears in its names or username, and the
/// language matches (`de` also matches `de-AT`).
fn matches(source: &Value, filter: &Filter) -> bool {
    if let Some(language) = filter.language {
        let own = field(source, "language").to_ascii_lowercase();
        let wanted = language.to_ascii_lowercase();
        if own != wanted && !own.starts_with(&format!("{wanted}-")) { return false; }
    }
    let Some(query) = filter.query else { return true };
    let haystack = [field(source, "channelName"), field(source, "displayName"), field(source, "username")]
        .join(" ").to_lowercase();
    query.to_lowercase().split_whitespace()
        .map(|word| word.trim_start_matches('@'))
        .all(|word| haystack.contains(word))
}

fn search(sources: &[Value], filter: &Filter, limit: usize) -> Value {
    let found: Vec<&Value> = sources.iter().filter(|source| matches(source, filter)).collect();
    json!({
        "total": found.len(),
        "channels": found.iter().take(limit).map(|source| summary(source)).collect::<Vec<_>>(),
    })
}

/// One channel: its details, engagement, signals and strongest links in the network.
fn channel_report(source: &Value, engagement: &Value, network: &Value) -> Value {
    let id = source.get("channelId").and_then(Value::as_i64).unwrap_or(0);
    let mut details = summary(source);
    if let Some(map) = details.as_object_mut() {
        for (from, to) in [("description", "description"), ("reliabilityNote", "reliabilityNote"),
            ("reliabilityAt", "reliabilityAt"), ("destinationName", "feed")] {
            map.insert(to.into(), source.get(from).cloned().unwrap_or(Value::Null));
        }
    }
    let names: Map<String, Value> = list(network, "channels").iter()
        .filter_map(|channel| {
            let key = channel.get("channelId")?.as_i64()?.to_string();
            Some((key, json!({"channelId": channel.get("channelId"),
                "name": if field(channel, "displayName").is_empty() { field(channel, "channelName") } else { field(channel, "displayName") },
                "username": channel.get("username")})))
        })
        .collect();
    let neighbours = |own: &str, other: &str| -> Vec<Value> {
        let mut edges: Vec<&Value> = network.get("edges").and_then(Value::as_array).into_iter().flatten()
            .filter(|edge| edge.get(own).and_then(Value::as_i64) == Some(id))
            .collect();
        edges.sort_by_key(|edge| std::cmp::Reverse(edge.get("weight").and_then(Value::as_i64).unwrap_or(0)));
        edges.into_iter().take(NEIGHBOURS).map(|edge| {
            let other_id = edge.get(other).and_then(Value::as_i64).unwrap_or(0);
            let mut entry = names.get(&other_id.to_string()).cloned().unwrap_or_else(|| json!({"channelId": other_id}));
            if let Some(map) = entry.as_object_mut() {
                for key in ["forwards", "mentions", "weight"] {
                    map.insert(key.into(), edge.get(key).cloned().unwrap_or(Value::Null));
                }
            }
            entry
        }).collect()
    };
    let posts = list(network, "stats").iter()
        .find(|row| row.get("channel_id").and_then(Value::as_i64) == Some(id))
        .and_then(|row| row.get("posts").cloned());
    let mut signals = list(network, "signals").into_iter()
        .find(|row| row.get("channelId").and_then(Value::as_i64) == Some(id))
        .unwrap_or(Value::Null);
    // The invite link is a collector detail; the public link is the username.
    if let Some(map) = signals.as_object_mut() {
        map.remove("inviteLink");
        map.remove("inviteFetchedAt");
        map.remove("channelId");
    }
    let series: Vec<Value> = list(engagement, "series").iter().map(|day| json!({
        // The data API sends the day as seconds since 1970.
        "day": day.get("day").and_then(Value::as_i64).and_then(|seconds| chrono::DateTime::from_timestamp(seconds, 0))
            .map(|date| date.format("%Y-%m-%d").to_string()),
        "posts": day.get("posts"), "views": day.get("views"), "subscribers": day.get("subscribers"),
        "err": day.get("err"), "err24": day.get("err24"), "er": day.get("er"),
    })).collect();
    json!({
        "channel": details,
        "engagement": {"summary": engagement.get("summary"), "days": engagement.get("days"), "series": series},
        "signals": signals,
        "network": {"forwardedPosts": posts, "linksTo": neighbours("citing_id", "cited_id"),
            "linkedFrom": neighbours("cited_id", "citing_id")},
    })
}

/// The overview without the per-channel subscriber histories, which are only chart data.
fn overview(mut body: Value) -> Value {
    if let Some(map) = body.as_object_mut() {
        map.remove("subscribers");
    }
    body
}

fn ranking(body: &Value, region: Option<&str>, limit: usize) -> Value {
    let channels: Vec<Value> = list(body, "channels").into_iter()
        .filter(|channel| region.is_none_or(|region| field(channel, "bias").eq_ignore_ascii_case(region)))
        .take(limit)
        .enumerate()
        .map(|(index, mut channel)| {
            if let Some(map) = channel.as_object_mut() {
                map.insert("rank".into(), json!(index + 1));
                if let Some(bias) = map.remove("bias") { map.insert("region".into(), bias); }
            }
            channel
        })
        .collect();
    json!({"days": body.get("days"), "channels": channels})
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tool(name: &str) -> &'static Tool {
        crate::tools::TOOLS.iter().find(|tool| tool.name == name).unwrap()
    }

    fn sources() -> Vec<Value> {
        vec![
            json!({"channelId": 1, "channelName": "Rybar", "displayName": "", "username": "rybar", "bias": "ru",
                "language": "ru", "reliability": 2, "isActive": true, "accountName": "collector-1", "invite": "x"}),
            json!({"channelId": 2, "channelName": "Deep State UA", "displayName": "DeepState", "username": "DeepStateUA",
                "bias": "ua", "language": "uk", "reliability": 4, "isActive": true}),
            json!({"channelId": 3, "channelName": "Lage Ost", "displayName": null, "username": null, "bias": "de",
                "language": "de-AT", "isActive": true}),
        ]
    }

    #[test]
    fn search_matches_names_usernames_and_language() {
        let all = sources();
        let by = |query, language| search(&all, &Filter { query, language }, 10);
        assert_eq!(by(Some("deep state"), None)["total"], 1);
        assert_eq!(by(Some("@rybar"), None)["channels"][0]["channelId"], 1);
        assert_eq!(by(None, Some("de"))["channels"][0]["channelId"], 3);
        assert_eq!(by(None, Some("d"))["total"], 0);
        assert_eq!(by(None, None)["total"], 3);
        assert_eq!(search(&all, &Filter { query: None, language: None }, 2)["channels"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn summaries_leave_out_internals() {
        let value = summary(&sources()[0]);
        assert_eq!(value["name"], "Rybar");
        assert_eq!(value["url"], "https://t.me/rybar");
        assert_eq!(value["region"], "ru");
        assert!(value.get("accountName").is_none() && value.get("invite").is_none());
        assert_eq!(summary(&sources()[2])["url"], Value::Null);
    }

    #[test]
    fn finds_channels_by_username() {
        let all = sources();
        assert_eq!(by_username(&all, "@deepstateua").unwrap()["channelId"], 2);
        assert!(by_username(&all, "missing").is_none());
        assert!(valid_username("@rybar") && !valid_username("ab") && !valid_username("bad name"));
    }

    #[test]
    fn channel_report_joins_engagement_signals_and_links() {
        let network = json!({
            "channels": [{"channelId": 1, "channelName": "Rybar", "username": "rybar"},
                         {"channelId": 2, "channelName": "Deep State UA", "displayName": "DeepState", "username": "DeepStateUA"}],
            "edges": [{"citing_id": 1, "cited_id": 2, "forwards": 3, "mentions": 1, "weight": 4},
                      {"citing_id": 2, "cited_id": 1, "forwards": 0, "mentions": 9, "weight": 9},
                      {"citing_id": 1, "cited_id": 99, "forwards": 0, "mentions": 7, "weight": 7}],
            "stats": [{"channel_id": 1, "posts": 42}],
            "signals": [{"channelId": 1, "posts": 10, "corroborated": 4, "inviteLink": "secret"}]
        });
        let engagement = json!({"days": 30, "summary": {"week": {}}, "series": [{"day": 86_400, "posts": 2, "err": 1.5}]});
        let report = channel_report(&sources()[0], &engagement, &network);
        assert_eq!(report["network"]["forwardedPosts"], 42);
        assert_eq!(report["network"]["linksTo"][0]["channelId"], 99);
        assert_eq!(report["network"]["linksTo"][1]["name"], "DeepState");
        assert_eq!(report["network"]["linkedFrom"][0]["mentions"], 9);
        assert_eq!(report["signals"]["corroborated"], 4);
        assert!(report["signals"].get("inviteLink").is_none());
        assert_eq!(report["engagement"]["series"][0]["day"], "1970-01-02");
    }

    #[test]
    fn ranking_filters_by_region_and_numbers_the_rest() {
        let body = json!({"days": 30, "channels": [
            {"channelId": 1, "bias": "ru", "err": 30.0}, {"channelId": 2, "bias": "ua", "err": 20.0},
            {"channelId": 3, "bias": "UA", "err": 10.0}]});
        let ranked = ranking(&body, Some("ua"), 5);
        assert_eq!(ranked["channels"].as_array().unwrap().len(), 2);
        assert_eq!(ranked["channels"][1]["rank"], 2);
        assert_eq!(ranked["channels"][0]["region"], "ua");
        assert_eq!(ranking(&body, None, 1)["channels"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn overview_drops_subscriber_histories() {
        let value = overview(json!({"sources": {"total": 3}, "subscribers": {"a": []}}));
        assert!(value.get("subscribers").is_none());
        assert_eq!(value["sources"]["total"], 3);
    }

    #[test]
    fn validators() {
        let search = tool("newsmix_search");
        assert!((search.valid)(&json!({})));
        assert!((search.valid)(&json!({"query": "rybar", "region": "ru", "limit": 5, "active": false})));
        assert!(!(search.valid)(&json!({"limit": 0})));
        assert!(!(search.valid)(&json!({"query": 5})));
        let channel = tool("newsmix_channel");
        assert!((channel.valid)(&json!({"channel_id": 1})));
        assert!((channel.valid)(&json!({"username": "@rybar", "days": 90})));
        assert!(!(channel.valid)(&json!({})));
        assert!(!(channel.valid)(&json!({"channel_id": 1, "username": "rybar"})));
        assert!(!(channel.valid)(&json!({"username": "a b"})));
        assert!(!(channel.valid)(&json!({"channel_id": 1, "days": 3})));
        assert!((tool("newsmix_overview").valid)(&json!({})));
        assert!(!(tool("newsmix_ranking").valid)(&json!({"limit": 500})));
    }
}
