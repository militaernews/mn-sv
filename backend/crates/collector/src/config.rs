//! Environment configuration of one collector instance.

use std::path::PathBuf;

use anyhow::{bail, Result};
use mn_core::config::{list, parse_or, var, var_or};

/// Channel that receives a forward of every collected post (the processor reads it from there).
pub const DEFAULT_BACKUP_CHANNEL: i64 = -1001861018052;
/// Shared error-log group and its Newsmix topic.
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
    /// Read each joined source's history back `backfill_days` days; 0 reads to the first post
    /// (off with `BACKFILL_OFF=1`).
    pub backfill: bool,
    pub backfill_days: f64,
    /// Stop reading history before this date (`BACKFILL_SINCE`, `YYYY-MM-DD`), if set.
    pub backfill_since: Option<String>,
    /// Keep joining linked channels for the crawl while this account collects fewer.
    /// `COLLECT_LIMIT=0` turns the expansion off.
    pub collect_limit: i64,
    /// A linked channel is only collected when it has at least this many subscribers.
    pub collect_min_subscribers: i64,
    /// Where giveaways go; `None` turns that handling off.
    pub giveaway_destination: Option<i64>,
    /// Run the processor loop (the Python processor must be off then).
    pub processor: bool,
    /// Routing models tried in order; empty keeps every source's destination.
    pub route_models: Vec<String>,
    /// OpenRouter key for routing; without it the source destination is kept.
    pub openrouter_api_key: Option<String>,
    /// DeepL key for translating posts to German; without it the cascade
    /// falls back to Google, LibreTranslate and the LLM models.
    pub deepl_key: Option<String>,
    /// Self-hosted LibreTranslate base URL, when one is configured.
    pub libretranslate_url: Option<String>,
    /// Send the photos and videos of new posts to viz (`None` when off).
    pub viz: Option<VizSettings>,
}

/// viz's ingest endpoint and how hard the collector may use it.
#[derive(Clone, Debug)]
pub struct VizSettings {
    /// Base URL without a trailing slash; the collector posts to `{url}/api/ingest`.
    pub url: String,
    pub key: String,
    pub collection: String,
    /// Media above this size is neither downloaded nor sent.
    pub max_bytes: usize,
    /// Downloads per minute at most.
    pub per_minute: u32,
    /// Jobs waiting for the worker; more are dropped.
    pub queue: usize,
}

/// Default of `VIZ_MAX_BYTES`: 20 MiB.
pub const DEFAULT_VIZ_MAX_BYTES: usize = 20 * 1024 * 1024;

/// The free OpenRouter models the Python processor routes with, in its order.
pub const DEFAULT_ROUTE_MODELS: [&str; 4] = [
    "google/gemini-2.0-flash-lite-preview-02-05:free",
    "google/gemini-2.0-flash-exp:free",
    "meta-llama/llama-3.1-8b-instruct:free",
    "mistralai/mistral-7b-instruct:free",
];

impl VizSettings {
    /// On when `VIZ_API_URL` and `VIZ_API_KEY` are set, unless `VIZ_INGEST=0`; `VIZ_INGEST=1`
    /// without them is an error.
    pub fn from_env() -> Result<Option<Self>> {
        let (url, key) = (var("VIZ_API_URL"), var("VIZ_API_KEY"));
        if !viz_wanted(var("VIZ_INGEST").as_deref(), url.is_some() && key.is_some())? {
            return Ok(None);
        }
        let (Some(url), Some(key)) = (url, key) else { return Ok(None) };
        let collection = var_or("VIZ_COLLECTION", "newsmix");
        if !valid_collection(&collection) {
            bail!("VIZ_COLLECTION={collection:?} is not a valid collection name");
        }
        Ok(Some(Self {
            url: url.trim_end_matches('/').to_string(),
            key,
            collection,
            max_bytes: parse_or("VIZ_MAX_BYTES", DEFAULT_VIZ_MAX_BYTES).max(1024),
            per_minute: parse_or("VIZ_PER_MINUTE", 20u32).max(1),
            queue: parse_or("VIZ_QUEUE", 200usize).max(1),
        }))
    }
}

/// Whether viz ingest runs: by default when URL and key are set; `VIZ_INGEST=0` turns it
/// off, and `VIZ_INGEST=1` without URL or key is a configuration error.
pub fn viz_wanted(flag: Option<&str>, configured: bool) -> Result<bool> {
    match flag.map(str::to_ascii_lowercase).as_deref() {
        None => Ok(configured),
        Some("0" | "false" | "no" | "off") => Ok(false),
        Some("1" | "true" | "yes" | "on") if configured => Ok(true),
        Some("1" | "true" | "yes" | "on") => bail!("VIZ_INGEST=1 needs VIZ_API_URL and VIZ_API_KEY"),
        Some(other) => bail!("VIZ_INGEST={other:?} must be 0 or 1"),
    }
}

/// Same rule as viz: 1-32 lowercase ASCII letters, digits, `_` or `-`.
pub fn valid_collection(name: &str) -> bool {
    (1..=32).contains(&name.len())
        && name.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_' || b == b'-')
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
            backfill_days: parse_or("BACKFILL_DAYS", 0.0f64).max(0.0),
            backfill_since: var("BACKFILL_SINCE").filter(|value| !value.trim().is_empty()),
            collect_limit: parse_or("COLLECT_LIMIT", 100i64).max(0),
            collect_min_subscribers: parse_or("COLLECT_MIN_SUBSCRIBERS", 30_000i64).max(0),
            giveaway_destination: var("GIVEAWAY_DESTINATION").and_then(|v| v.trim().parse().ok()),
            processor: flag("COLLECTOR_PROCESSOR", false),
            route_models: var("ROUTE_MODELS")
                .unwrap_or_else(|| DEFAULT_ROUTE_MODELS.join(","))
                .split(',')
                .map(|name| name.trim().to_string())
                .filter(|name| !name.is_empty())
                .collect(),
            openrouter_api_key: var("OPENROUTER_API_KEY").filter(|key| !key.trim().is_empty()),
            deepl_key: var("DEEPL")
                .or_else(|| var("DEEPL_API_KEY"))
                .filter(|key| !key.trim().is_empty()),
            libretranslate_url: var("LIBRETRANSLATE_URL").filter(|url| !url.trim().is_empty()),
            viz: VizSettings::from_env()?,
        })
    }

    /// The grammers session file of `account_name`.
    pub fn session_file(&self, account_name: &str) -> PathBuf {
        self.session_path
            .clone()
            .unwrap_or_else(|| self.session_dir.join(format!("collector_{account_name}.grammers.session")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn viz_ingest_follows_the_configuration() {
        assert!(viz_wanted(None, true).unwrap());
        assert!(!viz_wanted(None, false).unwrap());
        assert!(!viz_wanted(Some("0"), true).unwrap());
        assert!(viz_wanted(Some("1"), true).unwrap());
        assert!(viz_wanted(Some("1"), false).is_err());
        assert!(viz_wanted(Some("maybe"), true).is_err());
    }

    #[test]
    fn collection_names_follow_viz() {
        assert!(valid_collection("newsmix"));
        assert!(!valid_collection(""));
        assert!(!valid_collection("News"));
        assert!(!valid_collection(&"x".repeat(33)));
    }
}
