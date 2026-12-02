//! Environment configuration of one collector instance.

use std::path::PathBuf;

use anyhow::{bail, Result};
use mn_core::config::{list, parse_or, var, var_or};

/// Channel that receives a forward of every collected post (the processor reads it from there).
pub const DEFAULT_BACKUP_CHANNEL: i64 = -1001861018052;
/// Shared error-log group and its tg-nn topic.
pub const DEFAULT_LOG_GROUP: i64 = -1001338514957;
pub const DEFAULT_LOG_THREAD: i32 = 488;

#[derive(Clone, Debug)]
pub struct Settings {
    pub database_url: String,
    /// `accounts.name` or `accounts.api_id` of the account this instance runs.
    pub account: String,
    pub session_dir: PathBuf,
    pub session_path: Option<PathBuf>,
    pub backup_channel: i64,
    pub log_group: i64,
    pub log_thread: i32,
    pub admins: Vec<i64>,
    /// Replay updates missed while the process was down.
    pub catch_up: bool,
    pub crawl: bool,
    pub crawl_interval_hours: f64,
    /// Also crawl sources whose account is not running any collector (enable on one instance).
    pub crawl_unassigned: bool,
    /// Hourly channel statistics for the data API (enable on one instance).
    pub channel_stats: bool,
    pub data_api_url: Option<String>,
    pub data_api_token: Option<String>,
    pub stats_channels: Vec<String>,
    /// Read each joined source's history back to `backfill_days` (off with `BACKFILL_OFF=1`).
    pub backfill: bool,
    pub backfill_days: f64,
}

fn flag(name: &str, default: bool) -> bool {
    match var(name).as_deref().map(str::to_ascii_lowercase).as_deref() {
        Some("1" | "true" | "yes" | "on") => true,
        Some("0" | "false" | "no" | "off") => false,
        _ => default,
    }
}

impl Settings {
    pub fn from_env() -> Result<Self> {
        let Some(account) = var("COLLECTOR_ACCOUNT") else {
            bail!("COLLECTOR_ACCOUNT is required (accounts.name or accounts.api_id)");
        };
        Ok(Self {
            database_url: mn_core::config::database_url(),
            account,
            session_dir: PathBuf::from(var_or("COLLECTOR_SESSION_DIR", "sessions")),
            session_path: var("COLLECTOR_SESSION").map(PathBuf::from),
            backup_channel: parse_or("BACKUP_CHANNEL_ID", DEFAULT_BACKUP_CHANNEL),
            log_group: parse_or("LOG_GROUP_ID", DEFAULT_LOG_GROUP),
            log_thread: parse_or("THREAD_ID", DEFAULT_LOG_THREAD),
            admins: list("ADMIN_TELEGRAM_IDS"),
            catch_up: flag("COLLECTOR_CATCH_UP", true),
            crawl: !flag("CRAWL_OFF", false),
            crawl_interval_hours: parse_or("CRAWL_INTERVAL_HOURS", 24.0f64).max(1.0),
            crawl_unassigned: flag("COLLECTOR_CRAWL_UNASSIGNED", false),
            channel_stats: flag("COLLECTOR_CHANNEL_STATS", false),
            data_api_url: var("MN_DATA_API_URL").map(|url| url.trim_end_matches('/').to_string()),
            data_api_token: var("MN_DATA_API_TOKEN"),
            stats_channels: var("STATS_CHANNELS")
                .unwrap_or_default()
                .split(',')
                .map(|name| name.trim().trim_start_matches('@').to_string())
                .filter(|name| !name.is_empty())
                .collect(),
            backfill: !flag("BACKFILL_OFF", false),
            backfill_days: parse_or("BACKFILL_DAYS", 365.0f64).max(1.0),
        })
    }

    /// The grammers session file of `account_name`.
    pub fn session_file(&self, account_name: &str) -> PathBuf {
        self.session_path
            .clone()
            .unwrap_or_else(|| self.session_dir.join(format!("collector_{account_name}.grammers.session")))
    }
}
