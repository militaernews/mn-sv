//! @MilitaerBot: website login deep links, gifts and Telegram Stars invoices.

use std::collections::HashMap;
use std::sync::Mutex;

use anyhow::Result;
use mn_core::auth::{pass_expiry, sign_pass, telegram_login_query, Pass};
use mn_core::config::{list, var, var_or};
use serde_json::{json, Value};

const STAR_PRICES: [(&str, i64); 2] = [("pro", 200), ("max", 900)];

/// The next step of the /shorten dialogue: the draft holds nothing (just
/// started), an empty string (waiting for the URL) or the URL (waiting for the
/// title).
#[derive(Debug, PartialEq)]
enum FwdStep {
    AskUrl,
    NotUrl,
    AskTitle(String),
    Create { target: String, title: String },
}

/// A reqwest error without its URL. Bot API URLs carry the bot token
/// (`/bot<token>/method`), and these errors end up in the logs.
fn hide_url(error: reqwest::Error) -> anyhow::Error {
    error.without_url().into()
}

/// Escape what Telegram's HTML parse mode treats as markup.
fn escape_html(text: &str) -> String {
    text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;")
}

/// The text of an error report posted to the shared bot log group.
fn error_report(context: &str, error: &str) -> String {
    let clip = |text: &str, max: usize| -> String {
        if text.chars().count() <= max {
            text.to_string()
        } else {
            format!("{}…", text.chars().take(max).collect::<String>())
        }
    };
    format!(
        "<b>🚨 Error in @MilitaerBot</b>\n\n\
         <b>Context:</b> {}\n\n\
         <b>Error:</b>\n<pre>{}</pre>",
        escape_html(&clip(context, 200)),
        escape_html(&clip(error, 3000)),
    )
}

fn login_keyboard(
    site: &str,
    user_id: i64,
    first_name: Option<&str>,
    username: Option<&str>,
    token: &str,
    auth_date: i64,
) -> Value {
    let site = site.trim_end_matches('/');
    let query = telegram_login_query(user_id, first_name, username, token, auth_date);
    let browser = format!("{site}/auth/telegram/callback?{query}");
    json!({"inline_keyboard": [
        [{"text": "🌐 Sign in in this browser", "url": browser}],
        [{"text": "🔐 Open MilitärNews", "web_app": {"url": format!("{site}/auth/webapp")}}]
    ]})
}

fn fwd_step(draft: Option<&str>, text: &str) -> FwdStep {
    match draft {
        None => FwdStep::AskUrl,
        Some("") if text.trim().starts_with("http") => FwdStep::AskTitle(text.trim().to_string()),
        Some("") => FwdStep::NotUrl,
        Some(target) => FwdStep::Create { target: target.to_string(), title: text.trim().to_string() },
    }
}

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
    /// Error-report group and its topic, if configured.
    log_group: Option<i64>,
    log_thread: Option<i64>,
}

impl Bot {
    fn new() -> Result<Self> {
        let token = var("TELEGRAM_BOT_TOKEN").ok_or_else(|| anyhow::anyhow!("TELEGRAM_BOT_TOKEN is required"))?;
        let trimmed = |value: String| value.trim_end_matches('/').to_string();
        Ok(Self {
            api: format!("https://api.telegram.org/bot{token}"),
            // Long polling holds requests for 25 s; allow some slack on top.
            client: reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(40))
                .connect_timeout(std::time::Duration::from_secs(10))
                .build()?,
            site: trimmed(var_or("MN_SITE_URL", "https://militaernews.vercel.app")),
            name: var_or("MN_BOT_NAME", "MilitärNews"),
            admins: list("ADMIN_TELEGRAM_IDS"),
            data_base: trimmed(var("API_BASE_URL").or_else(|| var("MN_DATA_API_URL")).unwrap_or_default()),
            data_key: var("BACKEND_API_KEY").unwrap_or_else(|| token.clone()),
            fwd_base: trimmed(var_or("FWD_BASE_URL", "https://militaernews.vercel.app/s")),
            drafts: Mutex::new(HashMap::new()),
            log_group: var("LOG_GROUP_ID").and_then(|value| value.parse().ok()),
            log_thread: var("THREAD_ID").and_then(|value| value.parse().ok()),
            token,
        })
    }

    /// Post an error to the shared log group topic. Never fails the caller.
    async fn report(&self, context: &str, error: &str) {
        tracing::error!(context, error, "mn-bot error");
        let Some(group) = self.log_group else { return };
        let mut body = json!({
            "chat_id": group,
            "text": error_report(context, error),
            "parse_mode": "HTML",
        });
        if let Some(thread) = self.log_thread {
            body["message_thread_id"] = json!(thread);
        }
        // Raw client call instead of call(): a failing report must not try to report itself.
        match self.client.post(format!("{}/sendMessage", self.api)).json(&body).send().await {
            Ok(response) if !response.status().is_success() => {
                tracing::warn!(status = %response.status(), "posting the error report failed");
            }
            Ok(_) => {}
            Err(error) => tracing::warn!(error = %hide_url(error), "posting the error report failed"),
        }
    }

    async fn call(&self, method: &str, body: &Value) -> Result<Value> {
        let response = self.client.post(format!("{}/{}", self.api, method)).json(body).send().await.map_err(hide_url)?;
        let value: Value = response.json().await.map_err(hide_url)?;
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

    /// A 30-day pass the site redeems at /stars/activate (exp in milliseconds).
    fn activation_token(&self, uid: i64, plan: &str) -> String {
        let exp = pass_expiry(chrono::Utc::now().timestamp_millis(), 30);
        sign_pass(&Pass { uid, plan: plan.to_string(), exp }, &self.token)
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
        let _ = self.call("setMyShortDescription", &json!({"short_description":
            "Sign in to MilitärNews, redeem gift codes and buy Stars passes."})).await;
        let _ = self.call("setMyDescription", &json!({"description":
            "I am the MilitärNews helper. Open the app to sign in with your Telegram account, redeem a gift code or buy a Stars pass. Everything runs on militaernews.vercel.app."})).await;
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

    async fn handle_fwd(&self, chat: i64, draft: Option<&str>, text: &str) {
        match fwd_step(draft, text) {
            FwdStep::AskUrl => {
                if let Ok(mut drafts) = self.drafts.lock() { drafts.insert(chat, String::new()); }
                let _ = self.reply(chat, "Send me the URL you want to shorten.", None).await;
            }
            FwdStep::NotUrl => {
                let _ = self.reply(chat, "That is not a URL. Send a link starting with http.", None).await;
            }
            FwdStep::AskTitle(target) => {
                if let Ok(mut drafts) = self.drafts.lock() { drafts.insert(chat, target); }
                let _ = self.reply(chat, "Now send the title for this link.", None).await;
            }
            FwdStep::Create { target, title } => {
                if let Ok(mut drafts) = self.drafts.lock() { drafts.remove(&chat); }
                match self.data("/fwd/links", Some(json!({
                    "author": format!("tg:{chat}"),
                    "target": target,
                    "title": title
                }))).await {
                    Ok(link) => {
                        let short = format!("{}/{}", self.fwd_base, link.get("id").cloned().unwrap_or(Value::Null));
                        let _ = self.reply(chat, &format!("✅ Short link: {}", short),
                            Some(self.link_button("Copy / open link", &short))).await;
                    }
                    Err(error) => {
                        tracing::warn!(%error, "fwd create failed");
                        self.report("short link create", &format!("{error:#}")).await;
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
                self.report("short link list", &format!("{error:#}")).await;
                let _ = self.reply(chat, "Could not load your links.", None).await;
            }
        }
    }

    async fn handle_start(&self, chat: i64, text: &str, from: &Value) -> Result<()> {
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
                return self.reply(chat, &format!("After paying, your pass activates automatically on {}.", self.site), None).await;
            }
        }
        let name = from.get("first_name").and_then(Value::as_str).unwrap_or("");
        let user_id = from.get("id").and_then(Value::as_i64).unwrap_or(chat);
        let username = from.get("username").and_then(Value::as_str);
        let keyboard = login_keyboard(&self.site, user_id, Some(name), username, &self.token, chrono::Utc::now().timestamp());
        if arg == "login" || arg == "webapp" {
            let greeting = if name.is_empty() { "Welcome back!".to_string() } else { format!("Welcome back, {name}!") };
            return self.reply(chat, &format!("{greeting} Sign in to MilitärNews in this browser, or open the app inside Telegram."), Some(keyboard)).await;
        }
        self.reply(chat, &format!("MilitärNews\n\nI sign you in to {site}, redeem gift codes and handle Stars passes.\n\nUse the browser button to sign in on this device, or open the app inside Telegram.", site = self.site), Some(keyboard)).await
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
            let exp = pass_expiry(chrono::Utc::now().timestamp_millis(), 30);
            // Store the pass on the account: the site picks it up on the next
            // request, so no activation tap is needed after paying.
            let stored = self.data("/pass", Some(json!({
                "uid": uid, "plan": plan, "exp": exp, "source": "stars"
            }))).await;
            match stored {
                Ok(_) => {
                    let _ = self.reply(chat, "Payment received - your pass is active on MilitärNews.",
                        Some(self.webapp_button("Open MilitärNews", &format!("{}/profile", self.site)))).await;
                }
                Err(error) => {
                    tracing::warn!(%error, "pass store failed; falling back to the activation link");
                    self.report("Stars pass store", &format!("{error:#}")).await;
                    let token = self.activation_token(uid, plan);
                    let _ = self.reply(chat, "Payment received. Tap below to activate your pass on MilitärNews.",
                        Some(self.webapp_button("Activate pass", &format!("{}/stars/activate?token={}", self.site, token)))).await;
                }
            }
            return;
        }
        let text = message.get("text").and_then(Value::as_str).unwrap_or("");
        let from = message.get("from").cloned().unwrap_or_else(|| json!({}));
        let user = from.get("id").and_then(Value::as_i64).unwrap_or(chat);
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
            "/start" => { let _ = self.handle_start(chat, text, &from).await; }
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

impl Bot {
    /// One long-poll round. Returns the updates or an error to back off on.
    async fn updates(&self, offset: i64) -> Result<Vec<Value>> {
        let url = format!(
            "{}/getUpdates?offset={offset}&timeout=25&allowed_updates=%5B%22message%22,%22pre_checkout_query%22%5D",
            self.api
        );
        let body: Value = self.client.get(&url).send().await
            .and_then(reqwest::Response::error_for_status).map_err(hide_url)?
            .json().await.map_err(hide_url)?;
        Ok(body.get("result").and_then(Value::as_array).cloned().unwrap_or_default())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn logged_request_errors_leave_the_token_out() {
        // Nothing listens on port 1, so the request fails with a URL-carrying error.
        let error = reqwest::Client::new().get("http://127.0.0.1:1/bot123:SECRET/getUpdates")
            .send().await.expect_err("connection refused");
        assert!(format!("{error}").contains("SECRET"), "reqwest names the URL");
        let hidden = hide_url(error);
        assert!(!format!("{hidden:#}").contains("SECRET"));
        assert!(!format!("{hidden:?}").contains("SECRET"));
    }

    #[test]
    fn error_reports_escape_html_and_clip_long_text() {
        let report = error_report("short link create", "boom <script> & \"quotes\"");
        assert!(report.contains("short link create"));
        assert!(report.contains("boom &lt;script&gt; &amp; \"quotes\""));
        assert!(!report.contains("<script>"));

        let report = error_report("ctx", &"x".repeat(4000));
        assert!(report.contains('…'));
        assert!(report.chars().count() < 3500);
    }

    #[test]
    fn error_reports_do_not_panic_on_multibyte_truncation() {
        // Clipping by bytes would split a multibyte character here.
        let report = error_report(&"ä".repeat(500), &"ü".repeat(4000));
        assert!(report.contains('…'));
    }

    #[test]
    fn login_keyboard_offers_browser_and_app_sign_in() {
        let keyboard = login_keyboard(
            "https://site.example/",
            42,
            Some("Ada"),
            Some("ada"),
            "secret",
            1_700_000_000,
        );
        let rows = keyboard["inline_keyboard"].as_array().expect("inline keyboard");
        let browser = rows[0][0]["url"].as_str().expect("browser button URL");
        assert!(browser.starts_with("https://site.example/auth/telegram/callback?"));
        assert!(browser.contains("id=42"));
        assert!(browser.contains("auth_date=1700000000"));
        assert!(browser.contains("hash="));
        assert_eq!(rows[1][0]["web_app"]["url"], "https://site.example/auth/webapp");
    }

    #[test]
    fn the_shorten_dialogue_keeps_the_url_for_the_title() {
        assert_eq!(fwd_step(None, ""), FwdStep::AskUrl);
        assert_eq!(fwd_step(Some(""), "not a link"), FwdStep::NotUrl);
        // The URL the user sent is what the next step needs, not the empty draft.
        let FwdStep::AskTitle(url) = fwd_step(Some(""), " https://example.org/a ") else {
            panic!("expected the title question");
        };
        assert_eq!(url, "https://example.org/a");
        assert_eq!(
            fwd_step(Some(&url), " My link "),
            FwdStep::Create { target: "https://example.org/a".into(), title: "My link".into() }
        );
    }
}

// One long-poll loop that handles updates one at a time: a single thread is
// enough, and a multi-threaded runtime would start one idle worker per core.
#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<()> {
    mn_core::logging::init("mn-bot");
    let bot = Bot::new()?;
    bot.apply_profile(None).await;
    let poll = async {
        let mut offset = 0i64;
        let mut backoff = 1u64;
        tracing::info!("polling");
        loop {
            match bot.updates(offset).await {
                Ok(updates) => {
                    backoff = 1;
                    for update in updates {
                        if let Some(id) = update.get("update_id").and_then(Value::as_i64) {
                            offset = offset.max(id + 1);
                        }
                        bot.handle_update(&update).await;
                    }
                }
                Err(error) => {
                    tracing::warn!(%error, retry_in_s = backoff, "getUpdates failed");
                    bot.report("getUpdates", &format!("{error:#}")).await;
                    tokio::time::sleep(std::time::Duration::from_secs(backoff)).await;
                    backoff = (backoff * 2).min(60);
                }
            }
        }
    };
    tokio::select! {
        _ = poll => {}
        _ = mn_core::http::shutdown_signal() => {}
    }
    Ok(())
}
