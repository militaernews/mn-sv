//! Environment configuration shared by all backend binaries.

use std::env;

use anyhow::Result;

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

impl Config {
    pub fn from_env() -> Result<Self> {
        let bot_token = env::var("TELEGRAM_BOT_TOKEN").unwrap_or_default();
        let mut tokens = vec![bot_token.clone()];
        if let Ok(extra) = env::var("MN_DATA_API_TOKENS") {
            tokens.extend(extra.split(',').map(str::trim).filter(|s| !s.is_empty()).map(String::from));
        }
        if let Ok(backend) = env::var("BACKEND_API_KEY") {
            if !backend.is_empty() {
                tokens.push(backend);
            }
        }
        tokens.dedup();
        Ok(Self {
            database_url: env::var("DATABASE_URL").unwrap_or_default(),
            port: env::var("PORT").ok().and_then(|v| v.parse().ok()).unwrap_or(3793),
            site_url: env::var("MN_SITE_URL")
                .unwrap_or_else(|_| "https://militaernews.vercel.app".into()),
            bot_token,
            tokens,
            admin_ids: env::var("ADMIN_TELEGRAM_IDS")
                .unwrap_or_default()
                .split(',')
                .filter_map(|v| v.trim().parse().ok())
                .collect(),
        })
    }
}
