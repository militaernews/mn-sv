//! @MilitaerBot: website login deep links, gifts and Telegram Stars invoices.

use std::collections::HashMap;
use std::sync::Mutex;

use anyhow::Result;
use base64::Engine;
use hmac::{Hmac, KeyInit, Mac};
use serde_json::{json, Value};
use sha2::Sha256;

const STAR_PRICES: [(&str, i64); 2] = [("pro", 200), ("max", 500)];

struct Bot {
    api: String,
    client: reqwest::Client,
    token: String,
    site: String,
    name: String,
    admins: Vec<i64>,
    data_base: String,
    data_key: String,
    fwd_base: String,
    drafts: Mutex<HashMap<i64, String>>,
}

impl Bot {
    fn new() -> Result<Self> {
        let token = std::env::var("TELEGRAM_BOT_TOKEN")?;
        Ok(Self {
            api: format!("https://api.telegram.org/bot{token}"),
            client: reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(40))
                .build()?,
            token,
            site: std::env::var("MN_SITE_URL")
                .unwrap_or_else(|_| "https://militaernews.vercel.app".into())
                .trim_end_matches('/').to_string(),
            name: std::env::var("MN_BOT_NAME").unwrap_or_else(|_| "MilitärNews".into()),
            admins: std::env::var("ADMIN_TELEGRAM_IDS").unwrap_or_default()
                .split(',').filter_map(|v| v.trim().parse().ok()).collect(),
            data_base: std::env::var("API_BASE_URL")
                .or_else(|_| std::env::var("MN_DATA_API_URL")).unwrap_or_default()
                .trim_end_matches('/').to_string(),
            data_key: std::env::var("BACKEND_API_KEY")
                .or_else(|_| std::env::var("TELEGRAM_BOT_TOKEN")).unwrap_or_default(),
            fwd_base: std::env::var("FWD_BASE_URL")
                .unwrap_or_else(|_| "https://mn.tail865185.ts.net:8443/s".into())
                .trim_end_matches('/').to_string(),
            drafts: Mutex::new(HashMap::new()),
        })
    }

    async fn call(&self, method: &str, body: &Value) -> Result<Value> {
        let response = self.client.post(format!("{}/{}", self.api, method)).json(body).send().await?;
        let value: Value = response.json().await?;
        if !value.get("ok").and_then(Value::as_bool).unwrap_or(false) {
            tracing::warn!(method, response = %value, "Telegram call failed");
        }
        Ok(value)
    }

    async fn reply(&self, chat: i64, text: &str, keyboard: Option<Value>) -> Result<()> {
        let mut body = json!({"chat_id": chat, "text": text});
        if let Some(markup) = keyboard { body["reply_markup"] = markup; }
        self.call("sendMessage", &body).await?;
        Ok(())
    }

    fn webapp_button(&self, label: &str, url: &str) -> Value {
        json!({"inline_keyboard": [[{
            "text": label,
            "web_app": {"url": url}
        }]]})
    }

    fn link_button(&self, label: &str, url: &str) -> Value {
        json!({"inline_keyboard": [[{"text": label, "url": url}]]})
    }

    fn activation_token(&self, uid: i64, plan: &str) -> String {
        let payload = json!({
            "uid": uid,
            "plan": plan,
            "exp": chrono::Utc::now().timestamp() + 30 * 86400
        }).to_string();
        let body = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(payload.as_bytes());
        let mut mac = Hmac::<Sha256>::new_from_slice(self.token.as_bytes()).expect("hmac key");
        mac.update(body.as_bytes());
        format!("{body}.{}", base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes()))
    }

    async fn apply_profile(&self, chat: Option<i64>) {
        let public = [
            json!({"command": "start", "description": "Open the MilitärNews login page"}),
            json!({"command": "webapp", "description": "Open the MilitärNews WebApp"}),
            json!({"command": "shorten", "description": "Create a short link (Pro and up)"}),
            json!({"command": "links", "description": "List your short links"}),
        ];
        let mut commands = public.to_vec();
        commands.push(json!({"command": "gift", "description": "Redeem a gift code"}));
        let _ = self.call("deleteMyCommands", &json!({})).await;
        let _ = self.call("setMyCommands", &json!({"commands": public})).await;
        if let Some(chat) = chat {
            let mut admin_commands = commands.clone();
            admin_commands.push(json!({"command": "set_cmd", "description": "Refresh name, photo and commands"}));
            let _ = self.call("setMyCommands", &json!({
                "commands": admin_commands,
                "scope": {"type": "chat", "chat_id": chat}
            })).await;
        }
        let _ = self.call("setMyName", &json!({"name": self.name})).await;
        let _ = self.call("setChatMenuButton", &json!({
            "menu_button": {"type": "web_app", "text": self.name,
                "web_app": {"url": format!("{}/auth/webapp", self.site)}}
        })).await;
        tracing::info!("bot profile applied");
    }

    /// Call the shared data API with the site's bearer key.
    async fn data(&self, path: &str, body: Option<Value>) -> Result<Value> {
        if self.data_base.is_empty() { anyhow::bail!("data API is not configured"); }
        let mut request = self.client
            .post(format!("{}{}", self.data_base, path))
            .header("authorization", format!("Bearer {}", self.data_key));
        if let Some(body) = body { request = request.json(&body); }
        let response = request.send().await?;
        let status = response.status();
        let value: Value = response.json().await.unwrap_or(Value::Null);
        if !status.is_success() { anyhow::bail!("data API {path}: {status}"); }
        Ok(value)
    }

    async fn handle_fwd(&self, chat: i64, target: Option<&str>, text: &str) {
        let draft = target.map(str::to_string);
        match draft {
            None => {
                if let Ok(mut drafts) = self.drafts.lock() { drafts.insert(chat, String::new()); }
                let _ = self.reply(chat, "Send me the URL you want to shorten.", None).await;
            }
            Some(target) if target.is_empty() => {
                if !text.starts_with("http") {
                    let _ = self.reply(chat, "That is not a URL. Send a link starting with http.", None).await;
                    return;
                }
                if let Ok(mut drafts) = self.drafts.lock() { drafts.insert(chat, target.to_string()); }
                let _ = self.reply(chat, "Now send the title for this link.", None).await;
            }
            Some(target) => {
                if let Ok(mut drafts) = self.drafts.lock() { drafts.remove(&chat); }
                match self.data("/fwd/links", Some(json!({
                    "author": format!("tg:{chat}"),
                    "target": target,
                    "title": text.trim()
                }))).await {
                    Ok(link) => {
                        let short = format!("{}/{}", self.fwd_base, link.get("id").cloned().unwrap_or(Value::Null));
                        let _ = self.reply(chat, &format!("✅ Short link: {}", short),
                            Some(self.link_button("Copy / open link", &short))).await;
                    }
                    Err(error) => {
                        tracing::warn!(%error, "fwd create failed");
                        let _ = self.reply(chat, "Could not create the link. Try again later.", None).await;
                    }
                }
            }
        }
    }

    async fn handle_links(&self, chat: i64) {
        match self.data(&format!("/fwd/links?author=tg%3A{chat}"), None).await {
            Ok(value) => {
                let links = value.get("links").and_then(Value::as_array).cloned().unwrap_or_default();
                let text = if links.is_empty() {
                    "You have no short links yet. Use /shorten to create one.".to_string()
                } else {
                    let mut lines = vec!["Your short links:".to_string()];
                    for link in links.iter().take(20) {
                        lines.push(format!("• {} → {}/{}", 
                            link.get("title").and_then(Value::as_str).unwrap_or("untitled"),
                            self.fwd_base,
                            link.get("id").cloned().unwrap_or(Value::Null)));
                    }
                    lines.join("\n")
                };
                let _ = self.reply(chat, &text, None).await;
            }
            Err(error) => {
                tracing::warn!(%error, "fwd list failed");
                let _ = self.reply(chat, "Could not load your links.", None).await;
            }
        }
    }

    async fn handle_start(&self, chat: i64, text: &str) -> Result<()> {
        let arg = text.split_whitespace().nth(1).unwrap_or("");
        if let Some(reference) = arg.strip_prefix("report_") {
            let clean: String = reference.chars().take(32).filter(|c| c.is_ascii_alphanumeric() || *c == '_').collect();
            let reference = if clean.is_empty() { "unknown" } else { &clean };
            self.reply(chat, &format!(
                "MilitärNews error report\n\nRef: {reference}\nStatus: reported from {}\n\nCopy this message into the support channel: @MilitaernewsKontakt", self.site),
                Some(self.link_button("Open support channel", "https://t.me/MilitaernewsKontakt"))).await?;
            return Ok(());
        }
        if let Some(code) = arg.strip_prefix("gift_") {
            return self.reply(chat, "Gift code accepted. Open it here to redeem it with your Telegram account:",
                Some(self.webapp_button("🎁 Redeem gift", &format!("{}/gift/{}", self.site, code)))).await;
        }
        if let Some(plan) = arg.strip_prefix("buy_") {
            if let Some((_, stars)) = STAR_PRICES.iter().find(|(name, _)| *name == plan) {
                let _ = self.call("sendInvoice", &json!({
                    "chat_id": chat,
                    "title": format!("MilitärNews {}", plan.to_uppercase()),
                    "description": format!("30-day {} pass", plan.to_uppercase()),
                    "payload": format!("mn:{plan}:{chat}"),
                    "currency": "XTR",
                    "prices": [{"label": format!("{} · 30 days", plan.to_uppercase()), "amount": stars}]
                })).await;
                return self.reply(chat, &format!("After paying, open {}/profile and tap “Activate pass”.", self.site), None).await;
            }
        }
        if arg == "login" || arg == "webapp" {
            self.reply(chat, "Welcome back. Tap below to open MilitärNews inside Telegram, signed in with your Telegram account.",
                Some(self.webapp_button("🔐 Open MilitärNews WebApp", &format!("{}/auth/webapp", self.site)))).await?;
            return self.reply(chat, "Prefer a browser window? Sign in with Telegram:",
                Some(self.link_button("🔐 Log in to MilitärNews", &format!("{}/auth/telegram/callback", self.site)))).await;
        }
        self.reply(chat, &format!("MilitärNews login bot. Open {}/login to sign in.", self.site),
            Some(self.webapp_button("Open MilitärNews", &format!("{}/auth/webapp", self.site)))).await
    }

    async fn handle_update(&self, update: &Value) {
        if let Some(query) = update.get("pre_checkout_query") {
            let id = query.get("id").cloned().unwrap_or(Value::Null);
            let _ = self.call("answerPreCheckoutQuery", &json!({"pre_checkout_query_id": id, "ok": true})).await;
            return;
        }
        let Some(message) = update.get("message") else { return };
        let chat = message.get("chat").and_then(|v| v.get("id")).and_then(Value::as_i64);
        let Some(chat) = chat else { return };
        if let Some(payment) = message.get("successful_payment") {
            let payload = payment.get("invoice_payload").and_then(Value::as_str).unwrap_or("");
            let parts: Vec<&str> = payload.split(':').collect();
            let plan = if parts.len() == 3 && parts[0] == "mn" && STAR_PRICES.iter().any(|(p, _)| *p == parts[1]) {
                parts[1]
            } else { "pro" };
            let uid = parts.get(2).and_then(|v| v.parse().ok()).unwrap_or(chat);
            let token = self.activation_token(uid, plan);
            let _ = self.reply(chat, "Payment received. Tap below to activate your pass on MilitärNews.",
                Some(self.webapp_button("Activate pass", &format!("{}/stars/activate?token={}", self.site, token)))).await;
            return;
        }
        let text = message.get("text").and_then(Value::as_str).unwrap_or("");
        let user = message.get("from").and_then(|v| v.get("id")).and_then(Value::as_i64).unwrap_or(chat);
        let (command, args) = text.split_once(' ').unwrap_or((text, ""));
        // Continue an active /shorten dialogue before treating input as a command.
        if !command.starts_with('/') {
            let draft = self.drafts.lock().ok().and_then(|d| d.get(&chat).cloned());
            if let Some(target) = draft {
                self.handle_fwd(chat, Some(&target), text).await;
                return;
            }
        }
        match command {
            "/start" => { let _ = self.handle_start(chat, text).await; }
            "/webapp" => {
                let _ = self.reply(chat, "Open MilitärNews inside Telegram, signed in with your account.",
                    Some(self.webapp_button("Open MilitärNews", &format!("{}/auth/webapp", self.site)))).await;
            }
            "/gift" => {
                let code: String = args.chars().take(64).collect();
                if code.is_empty() {
                    let _ = self.reply(chat, "Send /gift CODE with the gift code.", None).await;
                } else {
                    let _ = self.reply(chat, "Redeem your gift with your Telegram account:",
                        Some(self.webapp_button("🎁 Redeem gift", &format!("{}/gift/{code}", self.site)))).await;
                }
            }
            "/shorten" => { self.handle_fwd(chat, None, "").await; }
            "/links" => { self.handle_links(chat).await; }
            "/set_cmd" if self.admins.contains(&user) => {
                self.apply_profile(Some(chat)).await;
                let _ = self.reply(chat, "Bot profile updated.", None).await;
            }
            _ => {}
        }
    }
}

#[tokio::main]
async fn main() -> Result<()> {
    mn_core::logging::init("mn-bot");
    let bot = Bot::new()?;
    bot.apply_profile(None).await;
    let mut offset = 0i64;
    tracing::info!("bot polling started");
    loop {
        let url = format!("{}/getUpdates?offset={}&timeout=25&allowed_updates=%5B%22message%22,%22pre_checkout_query%22%5D", bot.api, offset);
        let response = match bot.client.get(&url).send().await {
            Ok(response) => response,
            Err(error) => { tracing::warn!(%error, "getUpdates failed; retrying"); continue; }
        };
        let body: Value = match response.json().await {
            Ok(body) => body,
            Err(error) => { tracing::warn!(%error, "invalid getUpdates response"); continue; }
        };
        for update in body.get("result").and_then(Value::as_array).cloned().unwrap_or_default() {
            if let Some(id) = update.get("update_id").and_then(Value::as_i64) {
                offset = offset.max(id + 1);
            }
            bot.handle_update(&update).await;
        }
    }
}
