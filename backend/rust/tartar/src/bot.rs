use std::env;
use std::error::Error;

use reqwest::multipart::Form;
use serde_json::json;
use sqlx::{query, Pool, Postgres};
use teloxide::utils::command::BotCommands;
use teloxide_core::adaptors::DefaultParseMode;
use teloxide_core::prelude::Requester;
use teloxide_core::errors::RequestError;
use teloxide_core::requests::ResponseResult;
use teloxide_core::types::{CallbackQuery, Message};
use teloxide_core::Bot;

const NAME: &str = "Tartaros";
const DESCRIPTION: &str =
    "Eine gemeinsame Sperrliste gegen Spammer und Betrüger auf Telegram. Melde verdächtige Nutzer direkt aus der Gruppe an die Moderation.";
const SHORT_DESCRIPTION: &str = "Spammer und Betrüger melden – gemeinsame Sperrliste.";

#[derive(BotCommands, Clone)]
#[command(rename_rule = "lowercase", description = "These commands are supported:")]
pub enum Command {
    #[command(description = "Start the bot")]
    Start,
    #[command(description = "Set the bot's profile and command menu (admins only)")]
    SetCmd,
}

/// An administrator applies the bot's public appearance on demand; the menus are cheap and can
/// also be refreshed by /set_cmd whenever the texts change.
pub async fn commands(bot: DefaultParseMode<Bot>, msg: Message, cmd: Command) -> ResponseResult<()> {
    match cmd {
        Command::Start => {
            bot.send_message(msg.chat.id, Command::descriptions().to_string()).await?;
        }
        Command::SetCmd => {
            let answer = if is_admin(&msg) {
                let report = apply_profile(&bot).await;
                if report.is_empty() {
                    format!("✅ {NAME}: Profilbild, Name, Beschreibung und Befehle gesetzt.")
                } else {
                    format!("⚠️ {NAME}: nicht alles konnte gesetzt werden:\n{}", report.join("\n"))
                }
            } else {
                "Dieser Befehl ist nur für Admins.".to_string()
            };
            bot.send_message(msg.chat.id, answer).await?;
        }
    }
    Ok(())
}

async fn check(response: reqwest::Response, label: &str, errors: &mut Vec<String>) {
    let status = response.status();
    let body = response.text().await.unwrap_or_default();
    if !status.is_success() {
        errors.push(format!("{label}: HTTP {status} – {body}"));
    }
}

/// Set the bot's name, descriptions, profile photo and command menu, like /set_cmd in the other
/// bots of the fleet. Returns one line per failed API call; an empty list means everything worked.
pub async fn apply_profile(bot: &DefaultParseMode<Bot>) -> Vec<String> {
    let mut errors = Vec::new();
    let client = reqwest::Client::new();
    let api = format!("https://api.telegram.org/bot{}", bot.inner().token());

    let steps = [
        ("Name", "setMyName", "name", NAME),
        ("Description", "setMyDescription", "description", DESCRIPTION),
        ("Short description", "setMyShortDescription", "short_description", SHORT_DESCRIPTION),
    ];
    for (label, method, field, value) in steps {
        match client.post(format!("{api}/{method}")).form(&[(field, value)]).send().await {
            Ok(response) => check(response, label, &mut errors).await,
            Err(error) => errors.push(format!("{label}: {error}")),
        }
    }

    let menu = json!({
        "commands": [
            { "command": "start", "description": "Bot information" },
            { "command": "set_cmd", "description": "Set the bot's profile and commands (admin)" }
        ]
    });
    match client.post(format!("{api}/setMyCommands")).json(&menu).send().await {
        Ok(response) => check(response, "Commands", &mut errors).await,
        Err(error) => errors.push(format!("Commands: {error}")),
    }

    let photo = env::var("PROFILE_PHOTO").unwrap_or_else(|_| "brand/logo.png".to_string());
    let photo_bytes = tokio::fs::read(&photo).await;
    match photo_bytes {
        Ok(bytes) => {
            let form = Form::new().part(
                "photo",
                reqwest::multipart::Part::bytes(bytes).file_name("profile.png"),
            );
            match client
                .post(format!("{api}/setMyProfilePhoto"))
                .multipart(form)
                .send()
                .await
            {
                Ok(response) => check(response, "Profile photo", &mut errors).await,
                Err(error) => errors.push(format!("Profile photo: {error}")),
            }
        }
        Err(error) => errors.push(format!("Profile photo ({photo}): {error}")),
    }

    errors
}

fn is_admin(msg: &Message) -> bool {
    let Some(user) = msg.from.as_ref() else { return false };
    let admins = env::var("ADMIN_IDS").unwrap_or_default();
    admins.split(',').filter_map(|id| id.trim().parse::<u64>().ok()).any(|id| id == user.id.0)
}

pub async fn callback_handler(
    q: CallbackQuery,
    bot: DefaultParseMode<Bot>,
    pool: Pool<Postgres>,
) -> Result<(), RequestError> {
    tracing::debug!("callback clicked");

    if let (Some(report), Some(message)) = (q.data, q.message) {
        let Some(message) = message.regular_message() else { return Ok(()) };
        let ban: char = report.chars().next().unwrap();
        let report_id: i32 = report[1..report.len()].parse::<i32>().unwrap();

        tracing::info!(%ban, report_id, "report decision");

        match ban {
            'y' => {
                let _result = sqlx::query("update reports set is_banned = true where id = $1").bind(report_id)
                    .execute(&pool).await.map_err(|e| RequestError::Api(teloxide_core::errors::ApiError::Unknown(e.to_string())))?;
                bot.edit_message_text(message.chat.id, message.id, format!("{}\n\nUser banned ✅️", message.text().unwrap())).await?;
            }
            'n' => {
                bot.edit_message_text(message.chat.id, message.id, format!("{}\n\nReport cancelled 🚫", message.text().unwrap())).await?;
            }
            _ => {}
        }

        bot.edit_message_reply_markup(message.chat.id, message.id).await?;
    }

    Ok(())
}
