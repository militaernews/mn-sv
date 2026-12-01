//! PostgreSQL connection pool shared by the services.

use anyhow::Result;
use sqlx::postgres::PgPoolOptions;

pub type Db = sqlx::postgres::PgPool;

pub async fn connect(database_url: &str, max_size: usize) -> Result<Db> {
    let pool = PgPoolOptions::new()
        .max_connections(max_size as u32)
        .connect(database_url)
        .await
        .map_err(|e| anyhow::anyhow!("db connect: {e}"))?;
    Ok(pool)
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
