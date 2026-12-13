//! Throwaway Postgres for integration tests. Set TEST_DATABASE_URL to a
//! disposable database; tests skip themselves when it is not configured, so
//! `cargo test` stays green on machines without a database.
//!
//! Production code never sees this module (it is behind `test-utils`) and
//! `MN_ENV=test` makes `Config::from_env` read TEST_DATABASE_URL as well.

use std::env;

use anyhow::{Result, anyhow};

use crate::db::{self, Db};

/// True when a test database has been configured.
pub fn configured() -> bool {
	env::var("TEST_DATABASE_URL")
		.map(|value| !value.trim().is_empty())
		.unwrap_or(false)
}

/// Connect to the throwaway database. Fails loudly if it is not configured.
pub async fn connect() -> Result<Db> {
	let url = env::var("TEST_DATABASE_URL")
		.map_err(|_| anyhow!("TEST_DATABASE_URL is not set"))?;
	if url.trim().is_empty() {
		return Err(anyhow!("TEST_DATABASE_URL is empty"));
	}
	db::connect(&url, 4).await
}

/// Apply an idempotent SQL script to the test database.
pub async fn apply(db: &Db, script: &str) -> Result<()> {
	db::apply_script(db, script).await
}

/// Point the process at the test database for the duration of a test.
#[allow(dead_code)]
pub fn use_test_env() {
	// SAFETY: test-only helper, called before any threads read the environment.
	unsafe {
		env::set_var("MN_ENV", "test");
		env::set_var("DATABASE_URL", env::var("TEST_DATABASE_URL").unwrap_or_default());
	}
}
