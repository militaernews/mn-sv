//! @MilitaerBot: website login deep links, gifts and Telegram Stars invoices.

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
