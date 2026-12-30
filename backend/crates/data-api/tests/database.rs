//! Integration tests against a throwaway Postgres. Set TEST_DATABASE_URL to
//! an empty database before running; without it these tests skip themselves.

use mn_core::test_db;
use tokio::sync::Mutex;

const SITE_SCHEMA: &str = include_str!("../../../sql/site.sql");
const NEWSMIX_SCHEMA: &str = include_str!("../../../sql/newsmix.sql");
/// Schema tests cannot run at once on the shared throwaway database.
static SCHEMA_LOCK: Mutex<()> = Mutex::const_new(());

/// Base tables the Newsmix schema extends; the production database inherited
/// them from the older mix application, a fresh test database needs them first.
async fn prepare_legacy_tables(db: &mn_core::db::Db) {
	for sql in [
		"create table if not exists sources (channel_id bigint primary key, username text)",
		"create table if not exists bloats (channel_id bigint, pattern text)",
		"create table if not exists posts (source_channel_id bigint, message_text text, destination bigint, backup_id bigint)",
		"create table if not exists destinations (channel_id bigint primary key)",
	] {
		sqlx::query(sql).execute(db).await.expect("prepare legacy table");
	}
}

#[tokio::test]
async fn applies_site_and_newsmix_schema() {
	if !test_db::configured() {
		eprintln!("skipping: TEST_DATABASE_URL is not set");
		return;
	}
	let _guard = SCHEMA_LOCK.lock().await;
	let db = test_db::connect().await.expect("connect to test database");
	prepare_legacy_tables(&db).await;

	// Both scripts are idempotent, so re-running against a populated throwaway
	// database must succeed too.
	test_db::apply(&db, SITE_SCHEMA).await.expect("apply site schema");
	test_db::apply(&db, NEWSMIX_SCHEMA).await.expect("apply newsmix schema");
	test_db::apply(&db, SITE_SCHEMA).await.expect("re-apply site schema");

	let tables: Vec<String> = sqlx::query_scalar(
		"select table_name::text from information_schema.tables where table_schema = 'public'",
	)
	.fetch_all(&db)
	.await
	.expect("list tables");
	for table in ["mn_usage", "mn_events", "mn_roles", "mn_passes", "mn_gift_codes", "mn_gift_claims", "mn_fwd_links", "mn_fwd_clicks", "mn_settings", "sources", "files"] {
		assert!(tables.iter().any(|name| name == table), "missing table {table}");
	}
}

#[tokio::test]
async fn text_lists_bind_as_arrays_but_not_as_json_text() {
	if !test_db::configured() {
		eprintln!("skipping: TEST_DATABASE_URL is not set");
		return;
	}
	let db = test_db::connect().await.expect("connect to test database");
	let words = vec!["drone".to_string(), "kyiv".to_string()];
	// The data API binds lists for `= any($1)` as a text[] ...
	let found: Vec<String> = sqlx::query_scalar("select w from unnest(array['drone', 'other']) w where w = any($1)")
		.bind(&words)
		.fetch_all(&db)
		.await
		.expect("text[] binds");
	assert_eq!(found, vec!["drone".to_string()]);
	// ... because the JSON text of the same list is rejected there.
	let json = serde_json::to_string(&words).unwrap();
	let rejected = sqlx::query("select 1 where 'drone' = any($1)").bind(json).fetch_all(&db).await;
	assert!(rejected.is_err());
}

#[tokio::test]
async fn redeemed_editor_invite_counts_only_until_revoked_or_expired() {
	if !test_db::configured() {
		eprintln!("skipping: TEST_DATABASE_URL is not set");
		return;
	}
	let db = test_db::connect().await.expect("connect to test database");
	let _guard = SCHEMA_LOCK.lock().await;
	prepare_legacy_tables(&db).await;
	test_db::apply(&db, SITE_SCHEMA).await.expect("apply site schema");
	let now = chrono::Utc::now().timestamp();
	let code = format!("invite-test-{}", chrono::Utc::now().timestamp_millis());
	sqlx::query(
		"insert into mn_editor_invites (code, telegram_id, created_by, created_at, expires_at, used_at)
		 values ($1, 4242, 1, $2, $3, $2)",
	)
	.bind(&code)
	.bind(now)
	.bind(now + 3600)
	.execute(&db)
	.await
	.expect("insert redeemable invite");
	assert!(invite_is_active(&db, 4242, now).await, "a redeemed open invite gives the editor role");
	sqlx::query("update mn_editor_invites set revoked_at=$2 where code=$1")
		.bind(&code)
		.bind(now)
		.execute(&db)
		.await
		.expect("revoke invite");
	assert!(!invite_is_active(&db, 4242, now).await, "revoked invites stop granting access");
	sqlx::query("delete from mn_editor_invites where code=$1")
		.bind(&code)
		.execute(&db)
		.await
		.expect("cleanup invite");
}

async fn invite_is_active(db: &mn_core::db::Db, telegram_id: i64, now: i64) -> bool {
	sqlx::query(
		"select 1 from mn_editor_invites
		 where telegram_id=$1 and used_at is not null and revoked_at is null
		   and expires_at > $2 and used_at + 30 * 86400 > $2 limit 1",
	)
	.bind(telegram_id)
	.bind(now)
	.fetch_optional(db)
	.await
	.expect("query invite")
	.is_some()
}

#[tokio::test]
async fn pending_edit_avatar_removal_survives_the_migration() {
	if !test_db::configured() {
		eprintln!("skipping: TEST_DATABASE_URL is not set");
		return;
	}
	let db = test_db::connect().await.expect("connect to test database");
	let _guard = SCHEMA_LOCK.lock().await;
	prepare_legacy_tables(&db).await;
	test_db::apply(&db, SITE_SCHEMA).await.expect("apply site schema");
	test_db::apply(&db, NEWSMIX_SCHEMA).await.expect("apply newsmix schema");
	// Put back the old foreign key and re-apply the schema the way an upgrade does.
	for sql in [
		"alter table pending_edits drop constraint if exists pending_edits_avatar_fkey",
		"alter table pending_edits drop constraint if exists pending_edits_avatar_files_id_fk",
		"alter table pending_edits add constraint pending_edits_avatar_fkey foreign key (avatar) references files(id) on delete set null",
	] {
		sqlx::query(sql).execute(&db).await.expect("prepare old schema");
	}
	test_db::apply(&db, NEWSMIX_SCHEMA).await.expect("upgrade schema");
	let left: i64 = sqlx::query_scalar(
		"select count(*) from pg_constraint where conname in ('pending_edits_avatar_fkey', 'pending_edits_avatar_files_id_fk')",
	)
	.fetch_one(&db)
	.await
	.expect("count constraints");
	assert_eq!(left, 0, "the avatar foreign key must be dropped by the migration");
	let user = format!("migration-test-{}", chrono::Utc::now().timestamp_millis());
	sqlx::query("insert into users (id) values ($1)").bind(&user).execute(&db).await.expect("test user");
	let id: i32 = sqlx::query_scalar("insert into pending_edits (user_id, avatar) values ($1, '') returning id")
		.bind(&user)
		.fetch_one(&db)
		.await
		.expect("the empty avatar (remove) must be stored");
	sqlx::query("delete from pending_edits where id=$1").bind(id).execute(&db).await.expect("cleanup edit");
	sqlx::query("delete from users where id=$1").bind(&user).execute(&db).await.expect("cleanup user");
}
