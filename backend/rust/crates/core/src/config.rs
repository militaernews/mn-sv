//! Environment configuration shared by all backend binaries.

use std::env;
use std::str::FromStr;

use anyhow::Result;

/// A non-empty environment variable.
pub fn var(name: &str) -> Option<String> {
    env::var(name).ok().map(|v| v.trim().to_string()).filter(|v| !v.is_empty())
}

/// An environment variable or a default.
pub fn var_or(name: &str, default: &str) -> String {
    var(name).unwrap_or_else(|| default.to_string())
}

/// A parsed environment variable, falling back to `default` when unset or invalid.
pub fn parse_or<T: FromStr>(name: &str, default: T) -> T {
    var(name).and_then(|v| v.parse().ok()).unwrap_or(default)
}

/// A comma-separated list, skipping entries that don't parse.
pub fn list<T: FromStr>(name: &str) -> Vec<T> {
    var(name)
        .unwrap_or_default()
        .split(',')
        .filter_map(|v| v.trim().parse().ok())
        .collect()
}

#[derive(Clone, Debug)]
pub struct Config {
    pub database_url: String,
    pub port: u16,
    pub site_url: String,
    pub bot_token: String,
    /// Every bearer key accepted by the data API.
    pub tokens: Vec<String>,
    pub admin_ids: Vec<i64>,
}

/// Which URL a process connects to. `MN_ENV=test` selects TEST_DATABASE_URL,
/// so the same binary can be exercised against a throwaway database without
/// ever touching production data. Production defaults to DATABASE_URL.
pub fn database_url() -> String {
    let key = if var("MN_ENV").as_deref() == Some("test") { "TEST_DATABASE_URL" } else { "DATABASE_URL" };
    var(key).unwrap_or_default()
}

impl Config {
    pub fn from_env() -> Result<Self> {
        let bot_token = var("TELEGRAM_BOT_TOKEN").unwrap_or_default();
        let mut tokens: Vec<String> = std::iter::once(bot_token.clone())
            .chain(list::<String>("MN_DATA_API_TOKENS"))
            .chain(var("BACKEND_API_KEY"))
            .filter(|t| !t.is_empty())
            .collect();
        tokens.sort();
        tokens.dedup();
        Ok(Self {
            database_url: database_url(),
            port: parse_or("PORT", 3793),
            site_url: var_or("MN_SITE_URL", "https://militaernews.vercel.app"),
            bot_token,
            tokens,
            admin_ids: list("ADMIN_TELEGRAM_IDS"),
        })
    }
}
