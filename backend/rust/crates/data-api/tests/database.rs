//! Integration tests against a throwaway Postgres. Set TEST_DATABASE_URL to
//! an empty database before running; without it these tests skip themselves.

use mn_core::test_db;

const SITE_SCHEMA: &str = include_str!("../../../sql/site.sql");
const NEWSMIX_SCHEMA: &str = include_str!("../../../sql/newsmix.sql");

#[tokio::test]
async fn applies_site_and_newsmix_schema() {
	if !test_db::configured() {
		eprintln!("skipping: TEST_DATABASE_URL is not set");
		return;
	}
	let db = test_db::connect().await.expect("connect to test database");

	// Both scripts are idempotent, so re-running against a populated throwaway
	// database must succeed too.
	test_db::apply(&db, SITE_SCHEMA).await.expect("apply site schema");
	test_db::apply(&db, NEWSMIX_SCHEMA).await.expect("apply newsmix schema");
	test_db::apply(&db, SITE_SCHEMA).await.expect("re-apply site schema");

	let client = db.get().await.expect("get client");
	let rows = client
		.query("select table_name from information_schema.tables where table_schema = 'public'", &[])
		.await
		.expect("list tables");
	let tables: Vec<&str> = rows.iter().map(|row| row.get::<_, &str>(0)).collect();
	for table in ["mn_usage", "mn_events", "mn_roles", "mn_fwd_links", "mn_fwd_clicks", "sources", "files"] {
		assert!(tables.contains(&table), "missing table {table}");
	}
}
