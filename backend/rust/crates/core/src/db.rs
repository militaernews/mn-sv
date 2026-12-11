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

/// A SQL script's statements, comments dropped before splitting: a `;` inside
/// a comment must not cut a statement in half.
pub fn statements(script: &str) -> Vec<String> {
    let cleaned = script
        .lines()
        .filter(|line| !line.trim_start().starts_with("--"))
        .collect::<Vec<_>>()
        .join("\n");
    cleaned
        .split(';')
        .map(str::trim)
        .filter(|statement| !statement.is_empty())
        .map(String::from)
        .collect()
}

/// Run a SQL script whose statements are separated by semicolons. Each
/// statement is individually idempotent (`if not exists`, `on conflict`, …).
pub async fn apply_script(db: &Db, script: &str) -> Result<()> {
    for statement in statements(script) {
        // Schema scripts are compiled into the binary, never user input.
        sqlx::raw_sql(sqlx::AssertSqlSafe(statement)).execute(db).await?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::statements;

    #[test]
    fn a_semicolon_in_a_comment_does_not_split_a_statement() {
        let script = "create table a (id int);\n-- note; with a semicolon\ncreate table b (id int);\n";
        let statements = statements(script);
        assert_eq!(statements.len(), 2);
        assert!(statements[0].starts_with("create table a"));
        assert!(statements[1].starts_with("create table b"));
    }

    #[test]
    fn blank_fragments_are_dropped() {
        assert_eq!(statements(";;\n;"), Vec::<String>::new());
        assert_eq!(statements("select 1;\n\n").len(), 1);
    }
}
