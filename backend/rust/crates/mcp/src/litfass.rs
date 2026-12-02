//! litfass tools: the caller's adverts and their statistics, read-only.
//!
//! The litfass server trusts the site to vouch for a user: a shared secret
//! (`LITFASS_SITE_TOKEN`) plus the user's id on litfass, which for Telegram accounts is the
//! Telegram user id. This server only vouches for an id Telegram itself signed (Mini App init
//! data). The numeric id in a site pass is not always a Telegram id, so vouching for it could
//! expose someone else's adverts; pass callers get an explanation instead.

use serde_json::{json, Value};

use crate::tools::{allowed, data, denied, error, is_object, report, Tool};
use crate::{AppState, Caller};

const NOT_VERIFIED: &str = "litfass adverts belong to a Telegram account, and this connection does not prove \
    which one: a site pass carries no verified Telegram id. Open the litfass manager on the site, or connect \
    through the Telegram Mini App.";
const NOT_CONFIGURED: &str = "litfass is not connected to this MCP server.";

pub struct Config {
    origin: String,
    site_token: String,
}

impl Config {
    /// The same settings the site uses to reach litfass.
    pub fn from_env() -> Self {
        Self {
            origin: mn_core::config::var("LITFASS_API_ORIGIN").unwrap_or_default().trim_end_matches('/').to_string(),
            site_token: mn_core::config::var("LITFASS_SITE_TOKEN").unwrap_or_default(),
        }
    }

    fn ready(&self) -> bool {
        !self.origin.is_empty() && !self.site_token.is_empty()
    }
}

pub fn tools() -> Vec<Tool> {
    vec![
        Tool {
            name: "litfass_ads",
            description: "Your litfass adverts (all adverts for litfass admins) with texts, link, schedule, \
                placements, categories and whether they are paused, paid or boosted, plus your Stars balance \
                and publisher earnings. Needs a Telegram-verified connection.",
            schema: json!({"type": "object", "properties": {}}),
            valid: is_object,
            run: |caller, _args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let (me, ads) = tokio::join!(
                    call(caller, state, json!({"action": "me"})),
                    call(caller, state, json!({"action": "list_ads"})),
                );
                let (me, ads) = match (me, ads) {
                    (Ok(me), Ok(ads)) => (me, ads),
                    (Err(message), _) | (_, Err(message)) => return error(&message),
                };
                report(caller, state, "call", "litfass_ads").await;
                data(adverts(&me, &ads))
            }),
        },
        Tool {
            name: "litfass_stats",
            description: "Statistics of your litfass adverts and placements over 7, 30 or 90 days: views, clicks \
                and rewards against the previous period, a daily series, breakdowns per advert and placement, \
                and per-campaign totals with click-through rate. Needs a Telegram-verified connection.",
            schema: json!({
                "type": "object",
                "properties": {"days": {"type": "integer", "enum": [7, 30, 90], "description": "Period length (default 30)"}}
            }),
            valid: |args| is_object(args) && match args.get("days") {
                None | Some(Value::Null) => true,
                Some(days) => matches!(days.as_i64(), Some(7 | 30 | 90)),
            },
            run: |caller, args, state| Box::pin(async move {
                if !allowed(caller, "call", state).await { return denied(state, "call").await; }
                let days = args.get("days").and_then(Value::as_i64).unwrap_or(30);
                let body = match call(caller, state, json!({"action": "stats", "days": days})).await {
                    Ok(body) => body,
                    Err(message) => return error(&message),
                };
                report(caller, state, "call", "litfass_stats").await;
                data(json!({"days": days, "stats": body.get("stats"), "campaigns": body.get("campaigns")}))
            }),
        },
    ]
}

/// The litfass id this server may vouch for: only a Telegram-signed user id.
fn litfass_uid(caller: &Caller) -> Option<i64> {
    (caller.telegram && caller.uid > 0).then_some(caller.uid)
}

/// One manager action as the caller, through the site's server-to-server path.
async fn call(caller: &Caller, state: &AppState, payload: Value) -> Result<Value, String> {
    let Some(uid) = litfass_uid(caller) else { return Err(NOT_VERIFIED.into()) };
    if !state.litfass.ready() { return Err(NOT_CONFIGURED.into()); }
    let response = state.api.post(format!("{}/litfass/v1/admin/ui", state.litfass.origin))
        .header("x-litfass-site-token", &state.litfass.site_token)
        .header("x-litfass-uid", uid.to_string())
        .json(&payload)
        .send().await
        .map_err(|error| {
            tracing::warn!(%error, "litfass unreachable");
            "litfass is unavailable. Try again shortly.".to_string()
        })?;
    let status = response.status();
    let body: Value = response.json().await.unwrap_or(Value::Null);
    if !status.is_success() || body.get("ok") != Some(&Value::Bool(true)) {
        let reason = body.get("error").and_then(Value::as_str).unwrap_or("request failed");
        return Err(format!("litfass answered with status {}: {reason}", status.as_u16()));
    }
    Ok(body)
}

/// The adverts in a compact form, with the account figures from `me`.
fn adverts(me: &Value, ads: &Value) -> Value {
    let list: Vec<Value> = ads.get("ads").and_then(Value::as_array).into_iter().flatten().map(|ad| {
        let texts = ad.get("text").cloned().unwrap_or(Value::Null);
        let title = texts.get("en").or_else(|| texts.as_object().and_then(|map| map.values().next()))
            .and_then(|text| text.get("title")).cloned().unwrap_or(Value::Null);
        let mut entry = json!({"id": ad.get("id"), "title": title, "texts": texts});
        if let Some(map) = entry.as_object_mut() {
            for key in ["url", "emoji", "video", "start", "end", "paused", "paid", "weight",
                "placements", "categories", "boosted_until", "created_at"] {
                if let Some(value) = ad.get(key) { map.insert(key.into(), value.clone()); }
            }
        }
        entry
    }).collect();
    json!({
        "account": {"admin": me.get("admin"), "stars": me.get("stars"), "earnings": me.get("earnings")},
        "total": list.len(),
        "ads": list,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tool(name: &str) -> &'static Tool {
        crate::tools::TOOLS.iter().find(|tool| tool.name == name).unwrap()
    }

    #[test]
    fn only_telegram_signed_ids_are_vouched_for() {
        assert_eq!(litfass_uid(&Caller { uid: 42, source: "admin", telegram: true }), Some(42));
        assert_eq!(litfass_uid(&Caller { uid: 42, source: "max", telegram: false }), None);
        assert_eq!(litfass_uid(&Caller { uid: -1, source: "admin", telegram: true }), None);
    }

    #[test]
    fn adverts_are_compact() {
        let me = json!({"ok": true, "admin": false, "stars": 12, "earnings": 3, "user": {"id": 42}});
        let ads = json!({"ok": true, "ads": [
            {"id": "a1", "url": "https://x.org", "paused": false, "created_by": 42, "style": {},
             "text": {"de": {"title": "Hallo"}, "en": {"title": "Hello"}}},
            {"id": "a2", "text": {"de": {"title": "Nur Deutsch"}}}]});
        let value = adverts(&me, &ads);
        assert_eq!(value["account"]["stars"], 12);
        assert_eq!(value["total"], 2);
        assert_eq!(value["ads"][0]["title"], "Hello");
        assert_eq!(value["ads"][1]["title"], "Nur Deutsch");
        assert!(value["ads"][0].get("created_by").is_none());
        assert_eq!(value["ads"][0]["url"], "https://x.org");
    }

    #[test]
    fn validators() {
        assert!((tool("litfass_ads").valid)(&json!({})));
        assert!((tool("litfass_stats").valid)(&json!({"days": 90})));
        assert!((tool("litfass_stats").valid)(&json!({})));
        assert!(!(tool("litfass_stats").valid)(&json!({"days": 14})));
    }
}
