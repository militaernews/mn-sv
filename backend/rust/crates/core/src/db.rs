//! PostgreSQL pool and idempotent schema application shared by the services.

use anyhow::Result;
use deadpool_postgres::{Manager, ManagerConfig, Pool, RecyclingMethod};
use tokio_postgres::NoTls;

pub type Db = Pool;

pub fn connect(database_url: &str, max_size: usize) -> Result<Db> {
    let config = database_url.parse::<tokio_postgres::Config>()?;
    let manager = Manager::from_config(
        config,
        NoTls,
        ManagerConfig { recycling_method: RecyclingMethod::Fast },
    );
    Ok(Pool::builder(manager).max_size(max_size).build()?)
}

/// Run a SQL script whose statements are separated by semicolons. Each
/// statement is individually idempotent (`if not exists`, `on conflict`, …).
pub async fn apply_script(db: &Db, script: &str) -> Result<()> {
    let client = db.get().await?;
    for raw in script.split(';') {
        let statement = raw
            .lines()
            .filter(|line| !line.trim_start().starts_with("--"))
            .collect::<Vec<_>>()
            .join("\n")
            .trim()
            .to_string();
        if statement.is_empty() { continue; }
        client.execute(&statement, &[]).await?;
    }
    Ok(())
}
