//! PostgreSQL connection pool shared by the services.

use std::time::Duration;

use anyhow::{Context, Result};
use sqlx::postgres::PgPoolOptions;

pub type Db = sqlx::postgres::PgPool;

/// A small pool: connections open lazily and close after five idle minutes,
/// and a request waits at most five seconds for one instead of hanging.
pub async fn connect(database_url: &str, max_size: u32) -> Result<Db> {
    PgPoolOptions::new()
        .max_connections(max_size)
        .min_connections(0)
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(Duration::from_secs(300))
        .connect(database_url)
        .await
        .context("connecting to Postgres")
}

/// Run a SQL script whose statements are separated by semicolons. Each
/// statement is individually idempotent (`if not exists`, `on conflict`, …).
pub async fn apply_script(db: &Db, script: &str) -> Result<()> {
    for raw in script.split(';') {
        let statement = raw
            .lines()
            .filter(|line| !line.trim_start().starts_with("--"))
            .collect::<Vec<_>>()
            .join("\n")
            .trim()
            .to_string();
        if statement.is_empty() { continue; }
        // Schema scripts are compiled into the binary, never user input.
        sqlx::raw_sql(sqlx::AssertSqlSafe(statement)).execute(db).await?;
    }
    Ok(())
}
