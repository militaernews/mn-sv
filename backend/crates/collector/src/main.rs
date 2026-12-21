//! mn-collector: the Newsmix collector for one Telegram account.
//!
//! Forwards new posts of the account's active sources to the backup channel and records them,
//! keeps the account's joined channels in line with its assigned sources, crawls the sources
//! daily, samples 24-hour engagement and backfills history. Run one process per account.
//!
//! Usage:
//!   mn-collector [run]                         run the collector for COLLECTOR_ACCOUNT
//!   mn-collector login                         log COLLECTOR_ACCOUNT in interactively
//!   mn-collector import-pyrogram <src> <dest>  convert a Pyrogram session file

mod album;
mod app;
mod cache;
mod config;
mod debloat;
mod extension;
mod delivery;
mod format;
mod giveaway;
mod llm;
mod pipeline;
mod post;
mod processor;
mod processor_runtime;
mod route;
mod db;
mod dedup;
mod listener;
mod logic;
mod session;
mod tasks;
mod tg;
mod translate;
mod viz;

use std::path::PathBuf;

use anyhow::{bail, Context, Result};

use crate::app::App;
use crate::config::Settings;

#[tokio::main]
async fn main() {
    mn_core::logging::init("mn-collector");
    let args: Vec<String> = std::env::args().skip(1).collect();
    let outcome = match args.first().map(String::as_str) {
        None | Some("run") => run().await,
        Some("login") => login().await,
        Some("import-pyrogram") => match (args.get(1), args.get(2)) {
            (Some(source), Some(dest)) => import(PathBuf::from(source), PathBuf::from(dest)).await,
            _ => Err(anyhow::anyhow!("usage: mn-collector import-pyrogram <pyrogram.session> <dest.session>")),
        },
        Some("chats") => match args.get(1) {
            Some(session) => chats(PathBuf::from(session)).await,
            None => Err(anyhow::anyhow!("usage: mn-collector chats <session>")),
        },
        Some(other) => Err(anyhow::anyhow!("unknown command {other:?}; expected run, login, import-pyrogram or chats")),
    };
    if let Err(error) = outcome {
        tracing::error!(error = format!("{error:#}"), "mn-collector stopped");
        eprintln!("error: {error:#}");
        std::process::exit(1);
    }
}

async fn import(source: PathBuf, dest: PathBuf) -> Result<()> {
    let imported = session::import_pyrogram(&source, &dest).await?;
    println!(
        "imported {} into {}: home DC {}, user {}, {} cached peers",
        source.display(),
        dest.display(),
        imported.dc_id,
        imported.user_id.map(|id| id.to_string()).unwrap_or_else(|| "unknown".into()),
        imported.peers
    );
    Ok(())
}

async fn login() -> Result<()> {
    let settings = Settings::from_env()?;
    let pool = mn_core::db::connect(&settings.database_url, 2).await?;
    let account = db::account(&pool, &settings.account).await?;
    let path = settings.session_file(&account.name);
    let (tg, _updates) = tg::connect(api_id(account.api_id)?, &path).await?;
    if account.phone_number.is_empty() {
        bail!("accounts.phone_number is empty for {}", account.name);
    }
    session::login(&tg.client, &account.phone_number, &account.api_hash).await?;
    // Caches the access hashes of every dialog in the session.
    let dialogs = tg.dialogs().await?;
    println!("logged in as {}; session {} with {} dialogs", account.name, path.display(), dialogs.len());
    Ok(())
}

fn api_id(api_id: i64) -> Result<i32> {
    i32::try_from(api_id).context("accounts.api_id does not fit an i32")
}

/// Every dialog of a session as JSON, so an account's channels can be listed and
/// saved without the bot: `TG_API_ID` and `TG_API_HASH` come from the environment.
async fn chats(session: PathBuf) -> Result<()> {
    if !session.exists() {
        bail!("no session at {}", session.display());
    }
    let api_id: i32 = std::env::var("TG_API_ID")
        .context("TG_API_ID is not set")?
        .parse()
        .context("TG_API_ID is not a number")?;
    let (tg, _updates) = tg::connect(api_id, &session).await?;
    if !tg.client.is_authorized().await.context("checking the session")? {
        bail!("session {} is not logged in", session.display());
    }
    let entries = tg.dialogs().await.context("loading dialogs")?;
    let rows: Vec<serde_json::Value> = entries
        .iter()
        .map(|entry| {
            serde_json::json!({
                "id": entry.id,
                "kind": format!("{:?}", entry.kind).to_lowercase(),
                "title": entry.title,
                "username": entry.username,
                "members": entry.members,
                "left": entry.left
            })
        })
        .collect();
    println!("{}", serde_json::to_string_pretty(&rows)?);
    Ok(())
}

async fn run() -> Result<()> {
    let settings = Settings::from_env()?;
    let pool = mn_core::db::connect(&settings.database_url, 4).await?;
    db::ensure_schema(&pool).await?;
    let account = db::account(&pool, &settings.account).await?;
    let path = settings.session_file(&account.name);
    if !path.exists() {
        bail!("no session at {}; run `mn-collector login` or `import-pyrogram` first", path.display());
    }
    let (tg, updates) = tg::connect(api_id(account.api_id)?, &path).await?;
    if !tg.client.is_authorized().await.context("checking the session")? {
        bail!("session {} is not logged in; run `mn-collector login`", path.display());
    }
    // The dialogs carry the access hashes of every joined source and of the backup channel.
    let dialogs = tg.dialogs().await.context("loading dialogs")?;
    let (user_id, username, premium) = tg.me().await?;
    let app = App::new(settings, account, pool, tg);
    let sources = app.refresh_sources().await?;
    *app.me_username.write().await = username;
    tracing::info!(account = %app.account.name, user_id, premium, dialogs = dialogs.len(), sources, "collector started");

    tokio::spawn(tasks::heartbeat(app.clone()));
    tokio::spawn(tasks::status_loop(app.clone()));
    tokio::spawn(tasks::crawl_loop(app.clone()));
    tokio::spawn(tasks::expand_loop(app.clone()));
    tokio::spawn(tasks::sample_loop(app.clone()));
    tokio::spawn(tasks::backfill_loop(app.clone()));
    tokio::spawn(tasks::channel_stats_loop(app.clone()));
    listener::run(app, updates).await
}
