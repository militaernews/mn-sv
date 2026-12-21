//! Tables and queries of the collector. Same tables and columns as the Python collector, so both
//! can run against the live database; every statement of the schema is idempotent.

use std::collections::{HashMap, HashSet};

use anyhow::{Context, Result};
use chrono::{NaiveDate, Utc};
use mn_core::db::Db;
use sqlx::Row;

use crate::logic::{AssignedSource, ChatEntry, Reading, Summary};

pub const SCHEMA: &str = r#"
-- Channels to collect that are known only by username; the status loop resolves
-- them to an id and adds them as statistics-only sources of that account.
CREATE TABLE IF NOT EXISTS mn_collect_requests (
    username TEXT PRIMARY KEY,
    api_id BIGINT NOT NULL,
    channel_id BIGINT,
    error TEXT,
    updated_at BIGINT
);
-- Channels collected for statistics only (not forwarded to a feed) are joined too.
ALTER TABLE sources ADD COLUMN IF NOT EXISTS collect BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS mn_collector_status (
    api_id BIGINT PRIMARY KEY,
    name TEXT,
    user_id BIGINT,
    username TEXT,
    premium BOOLEAN,
    channels INT,
    supergroups INT,
    groups INT,
    slot_limit INT,
    sources_assigned INT,
    sources_active INT,
    sources_missing INT,
    missing_sample TEXT,
    last_error TEXT,
    updated_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS mn_collector_daily (
    api_id BIGINT NOT NULL,
    day DATE NOT NULL,
    posts INT NOT NULL DEFAULT 0,
    PRIMARY KEY (api_id, day)
);
CREATE TABLE IF NOT EXISTS mn_collector_runs (
    kind TEXT NOT NULL,
    started_at BIGINT NOT NULL,
    finished_at BIGINT,
    done INT,
    failed INT,
    added INT,
    PRIMARY KEY (kind, started_at)
);
CREATE TABLE IF NOT EXISTS mn_source_profiles (
    channel_id BIGINT PRIMARY KEY,
    title TEXT,
    username TEXT,
    description TEXT,
    subscribers INT,
    posts_per_day REAL,
    forward_share REAL,
    last_post_at BIGINT,
    crawled_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS mn_source_links (
    from_channel_id BIGINT NOT NULL,
    to_channel_id BIGINT NOT NULL,
    to_username TEXT,
    to_title TEXT,
    forwards INT NOT NULL DEFAULT 0,
    mentions INT NOT NULL DEFAULT 0,
    last_seen BIGINT,
    PRIMARY KEY (from_channel_id, to_channel_id)
);
CREATE INDEX IF NOT EXISTS mn_source_links_to ON mn_source_links (to_channel_id);
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS verified BOOLEAN;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS scam BOOLEAN;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS fake BOOLEAN;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS created_at BIGINT;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS invite_link TEXT;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS invite_fetched_at BIGINT;
CREATE TABLE IF NOT EXISTS mn_source_posts_daily (
    channel_id BIGINT NOT NULL,
    day DATE NOT NULL,
    posts INT NOT NULL,
    forwards INT NOT NULL,
    PRIMARY KEY (channel_id, day)
);
-- The overview sums a day range across every channel; the primary key starts
-- with the channel and cannot serve that.
CREATE INDEX IF NOT EXISTS mn_source_posts_daily_day ON mn_source_posts_daily (day);
CREATE TABLE IF NOT EXISTS mn_post_engagement (
    channel_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    posted_at BIGINT NOT NULL,
    views INT,
    reactions INT,
    forwards INT,
    updated_at BIGINT,
    views_24h INT,
    reactions_24h INT,
    forwards_24h INT,
    age_24h INT,
    PRIMARY KEY (channel_id, message_id)
);
CREATE INDEX IF NOT EXISTS mn_post_engagement_time ON mn_post_engagement (channel_id, posted_at);
CREATE INDEX IF NOT EXISTS mn_post_engagement_posted ON mn_post_engagement (posted_at);
ALTER TABLE mn_post_engagement ADD COLUMN IF NOT EXISTS is_forward BOOLEAN;
ALTER TABLE mn_post_engagement ADD COLUMN IF NOT EXISTS media_type TEXT;
-- Edits and deletions of collected posts. The text column keeps the content
-- the post had *before* the event, so a deleted or rewritten post stays readable.
CREATE TABLE IF NOT EXISTS mn_post_events (
    channel_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    kind TEXT NOT NULL,
    text TEXT,
    at BIGINT NOT NULL,
    PRIMARY KEY (channel_id, message_id, kind, at)
);
CREATE INDEX IF NOT EXISTS mn_post_events_post ON mn_post_events (channel_id, message_id, at);
CREATE TABLE IF NOT EXISTS mn_post_text (
    channel_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    posted_at BIGINT NOT NULL,
    text TEXT NOT NULL,
    language TEXT,
    topics TEXT[],
    PRIMARY KEY (channel_id, message_id)
);
CREATE INDEX IF NOT EXISTS mn_post_text_time ON mn_post_text (channel_id, posted_at);
CREATE INDEX IF NOT EXISTS mn_post_text_posted ON mn_post_text (posted_at, channel_id);
CREATE TABLE IF NOT EXISTS mn_source_subscribers_daily (
    channel_id BIGINT NOT NULL,
    day DATE NOT NULL,
    subscribers INT NOT NULL,
    PRIMARY KEY (channel_id, day)
);
CREATE TABLE IF NOT EXISTS mn_source_backfill (
    channel_id BIGINT PRIMARY KEY,
    oldest_id BIGINT,
    oldest_at BIGINT,
    posts INT NOT NULL DEFAULT 0,
    done BOOLEAN NOT NULL DEFAULT FALSE,
    error TEXT,
    updated_at BIGINT NOT NULL
);
"#;

pub async fn ensure_schema(db: &Db) -> Result<()> {
    mn_core::db::apply_script(db, SCHEMA).await.context("applying the collector schema")
}

fn now() -> i64 {
    Utc::now().timestamp()
}

fn today() -> NaiveDate {
    Utc::now().date_naive()
}

/// A row of `accounts` (the phone number is only needed for an interactive login).
#[derive(Clone, Debug)]
pub struct Account {
    pub api_id: i64,
    pub api_hash: String,
    pub name: String,
    pub phone_number: String,
}

/// The account named by `key`: its `name` or its `api_id`.
pub async fn account(db: &Db, key: &str) -> Result<Account> {
    let row = sqlx::query(
        "SELECT api_id::bigint AS api_id, api_hash::text AS api_hash, name::text AS name,
                phone_number::text AS phone_number
         FROM accounts WHERE name = $1 OR api_id::text = $1 LIMIT 1",
    )
    .bind(key)
    .fetch_optional(db)
    .await?
    .with_context(|| format!("no row in accounts with name or api_id {key:?}"))?;
    Ok(Account {
        api_id: row.try_get("api_id")?,
        api_hash: row.try_get("api_hash")?,
        name: row.try_get("name")?,
        phone_number: row.try_get::<Option<String>, _>("phone_number")?.unwrap_or_default(),
    })
}

/// Active sources assigned to the account: the chats the listener forwards from.
pub async fn active_source_ids(db: &Db, api_id: i64) -> Result<HashSet<i64>> {
    let rows = sqlx::query("SELECT channel_id::bigint AS id FROM sources WHERE api_id = $1 AND is_active = TRUE")
        .bind(api_id)
        .fetch_all(db)
        .await?;
    rows.iter().map(|row| Ok(row.try_get("id")?)).collect()
}

pub async fn assigned_sources(db: &Db, api_id: i64) -> Result<Vec<AssignedSource>> {
    let rows = sqlx::query(
        "SELECT channel_id::bigint AS channel_id, username::text AS username, channel_name::text AS channel_name,
                COALESCE(is_active, FALSE) AS is_active, COALESCE(collect, FALSE) AS collect
         FROM sources WHERE api_id = $1",
    )
    .bind(api_id)
    .fetch_all(db)
    .await?;
    rows.iter()
        .map(|row| {
            Ok(AssignedSource {
                channel_id: row.try_get("channel_id")?,
                username: row.try_get("username")?,
                channel_name: row.try_get::<Option<String>, _>("channel_name")?.unwrap_or_default(),
                is_active: row.try_get("is_active")?,
                collect: row.try_get("collect")?,
            })
        })
        .collect()
}

/// Every source channel id with whether it is active (for the `/chats` dump).
pub async fn source_flags(db: &Db) -> Result<HashMap<i64, (bool, bool, Option<i64>)>> {
    let rows = sqlx::query(
        "SELECT channel_id::bigint AS id, COALESCE(is_active, FALSE) AS active, COALESCE(is_spread, TRUE) AS spread,
                destination::bigint AS destination FROM sources",
    )
    .fetch_all(db)
    .await?;
    rows.iter()
        .map(|row| Ok((row.try_get("id")?, (row.try_get("active")?, row.try_get("spread")?, row.try_get("destination")?))))
        .collect()
}

/// The backup message ids of already recorded source posts, keyed by source message id.
/// One query for a whole album instead of one per part.
pub async fn backup_ids(db: &Db, chat_id: i64, message_ids: &[i32]) -> Result<HashMap<i32, i32>> {
    if message_ids.is_empty() {
        return Ok(HashMap::new());
    }
    let rows = sqlx::query(
        "SELECT source_message_id AS id, backup_id::int AS backup_id FROM posts
         WHERE source_channel_id = $1 AND source_message_id = ANY($2) AND backup_id IS NOT NULL",
    )
    .bind(chat_id)
    .bind(message_ids)
    .fetch_all(db)
    .await?;
    rows.iter().map(|row| Ok((row.try_get("id")?, row.try_get("backup_id")?))).collect()
}

/// A collected post, backed up but not routed yet (`destination` NULL; the processor fills it in).
pub struct NewPost<'a> {
    pub chat_id: i64,
    pub message_id: i32,
    pub backup_id: i32,
    pub reply_id: Option<i32>,
    pub text: Option<&'a str>,
}

/// Records several forwarded posts in one statement (the same conflict rules as
/// [`record_post`], applied per row).
pub async fn record_posts(db: &Db, posts: &[NewPost<'_>]) -> Result<()> {
    if posts.is_empty() {
        return Ok(());
    }
    let chat: Vec<i64> = posts.iter().map(|p| p.chat_id).collect();
    let message: Vec<i32> = posts.iter().map(|p| p.message_id).collect();
    let backup: Vec<i32> = posts.iter().map(|p| p.backup_id).collect();
    let reply: Vec<Option<i32>> = posts.iter().map(|p| p.reply_id).collect();
    let text: Vec<Option<&str>> = posts.iter().map(|p| p.text).collect();
    sqlx::query(
        "INSERT INTO posts
           (destination, message_id, source_channel_id, source_message_id,
            backup_id, reply_id, message_text, file_id)
         SELECT NULL, p.backup_id, p.chat_id, p.message_id, p.backup_id, p.reply_id, p.text, NULL
         FROM unnest($1::bigint[], $2::int[], $3::int[], $4::int[], $5::text[])
             AS p(chat_id, message_id, backup_id, reply_id, text)
         ON CONFLICT (source_channel_id, source_message_id) DO UPDATE SET
             destination = EXCLUDED.destination,
             message_id = EXCLUDED.message_id,
             backup_id = EXCLUDED.backup_id,
             reply_id = EXCLUDED.reply_id,
             message_text = EXCLUDED.message_text,
             file_id = EXCLUDED.file_id
         WHERE posts.destination IS NULL",
    )
    .bind(chat)
    .bind(message)
    .bind(backup)
    .bind(reply)
    .bind(text)
    .execute(db)
    .await?;
    Ok(())
}

/// Adds one collected post to today's count of the account.
pub async fn count_post(db: &Db, api_id: i64) -> Result<()> {
    sqlx::query(
        "INSERT INTO mn_collector_daily (api_id, day, posts) VALUES ($1, $2, 1)
         ON CONFLICT (api_id, day) DO UPDATE SET posts = mn_collector_daily.posts + 1",
    )
    .bind(api_id)
    .bind(today())
    .execute(db)
    .await?;
    Ok(())
}

pub struct StatusRow<'a> {
    pub api_id: i64,
    pub name: &'a str,
    pub user_id: i64,
    pub username: Option<&'a str>,
    pub premium: bool,
    pub channels: i32,
    pub supergroups: i32,
    pub groups: i32,
    pub slot_limit: i32,
    pub sources_assigned: i32,
    pub sources_active: i32,
    pub sources_missing: i32,
    pub missing_sample: Option<&'a str>,
    pub last_error: Option<&'a str>,
}

pub async fn write_status(db: &Db, s: &StatusRow<'_>) -> Result<()> {
    sqlx::query(
        "INSERT INTO mn_collector_status (api_id, name, user_id, username, premium, channels, supergroups,
             groups, slot_limit, sources_assigned, sources_active, sources_missing, missing_sample,
             last_error, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         ON CONFLICT (api_id) DO UPDATE SET name = $2, user_id = $3, username = $4, premium = $5,
             channels = $6, supergroups = $7, groups = $8, slot_limit = $9, sources_assigned = $10,
             sources_active = $11, sources_missing = $12, missing_sample = $13, last_error = $14,
             updated_at = $15",
    )
    .bind(s.api_id)
    .bind(s.name)
    .bind(s.user_id)
    .bind(s.username)
    .bind(s.premium)
    .bind(s.channels)
    .bind(s.supergroups)
    .bind(s.groups)
    .bind(s.slot_limit)
    .bind(s.sources_assigned)
    .bind(s.sources_active)
    .bind(s.sources_missing)
    .bind(s.missing_sample)
    .bind(s.last_error)
    .bind(now())
    .execute(db)
    .await?;
    Ok(())
}

pub async fn status_error(db: &Db, api_id: i64, error: &str) -> Result<()> {
    sqlx::query("UPDATE mn_collector_status SET last_error = $2 WHERE api_id = $1")
        .bind(api_id)
        .bind(crate::logic::truncate(error, 500))
        .execute(db)
        .await?;
    Ok(())
}

/// One finished run. Several instances may start a run in the same second; their counts add up.
pub async fn record_run(db: &Db, kind: &str, started: i64, done: i32, failed: i32, added: i32) -> Result<()> {
    sqlx::query(
        "INSERT INTO mn_collector_runs (kind, started_at, finished_at, done, failed, added)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (kind, started_at) DO UPDATE SET finished_at = EXCLUDED.finished_at,
             done = mn_collector_runs.done + EXCLUDED.done, failed = mn_collector_runs.failed + EXCLUDED.failed,
             added = mn_collector_runs.added + EXCLUDED.added",
    )
    .bind(kind)
    .bind(started)
    .bind(now())
    .bind(done)
    .bind(failed)
    .bind(added)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn known_source_ids(db: &Db) -> Result<HashSet<i64>> {
    let rows = sqlx::query("SELECT channel_id::bigint AS id FROM sources").fetch_all(db).await?;
    rows.iter().map(|row| Ok(row.try_get("id")?)).collect()
}

/// Adds a joined channel as an inactive source of the account.
pub async fn add_source(db: &Db, entry: &ChatEntry, api_id: i64) -> Result<()> {
    let name = crate::logic::truncate(entry.title.as_deref().filter(|t| !t.is_empty()).unwrap_or(&entry.id.to_string()), 128);
    sqlx::query(
        "INSERT INTO sources (channel_id, channel_name, display_name, username, api_id, is_active)
         VALUES ($1, $2, $2, $3, $4, FALSE) ON CONFLICT (channel_id) DO NOTHING",
    )
    .bind(entry.id)
    .bind(name)
    .bind(entry.username.as_deref())
    .bind(api_id)
    .execute(db)
    .await?;
    Ok(())
}

/// Usernames this account should resolve into statistics-only sources.
pub async fn pending_requests(db: &Db, api_id: i64, limit: i64) -> Result<Vec<String>> {
    let rows = sqlx::query(
        "SELECT username::text AS username FROM mn_collect_requests
         WHERE api_id = $1 AND channel_id IS NULL AND error IS NULL LIMIT $2",
    )
    .bind(api_id)
    .bind(limit)
    .fetch_all(db)
    .await?;
    rows.iter().map(|row| Ok(row.try_get("username")?)).collect()
}

/// Adds a resolved request as a statistics-only source (or marks an existing source collected)
/// and records the channel id on the request.
pub async fn resolve_request(
    db: &Db,
    username: &str,
    channel_id: i64,
    title: Option<&str>,
    channel_username: Option<&str>,
    api_id: i64,
) -> Result<()> {
    let name = crate::logic::truncate(title.filter(|t| !t.is_empty()).unwrap_or(username), 128);
    let mut tx = db.begin().await?;
    sqlx::query(
        "INSERT INTO sources (channel_id, channel_name, display_name, username, api_id, is_active, collect)
         VALUES ($1, $2, $2, $3, $4, FALSE, TRUE)
         ON CONFLICT (channel_id) DO UPDATE SET collect = TRUE",
    )
    .bind(channel_id)
    .bind(name)
    .bind(channel_username)
    .bind(api_id)
    .execute(&mut *tx)
    .await?;
    sqlx::query("UPDATE mn_collect_requests SET channel_id = $2, updated_at = $3 WHERE username = $1")
        .bind(username)
        .bind(channel_id)
        .bind(Utc::now().timestamp())
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}

pub async fn request_error(db: &Db, username: &str, error: &str) -> Result<()> {
    sqlx::query("UPDATE mn_collect_requests SET error = $2, updated_at = $3 WHERE username = $1")
        .bind(username)
        .bind(crate::logic::truncate(error, 300))
        .bind(Utc::now().timestamp())
        .execute(db)
        .await?;
    Ok(())
}

/// Statistics-only sources this account already collects.
pub async fn collect_count(db: &Db, api_id: i64) -> Result<i64> {
    let row = sqlx::query("SELECT count(*) AS count FROM sources WHERE api_id = $1 AND collect")
        .bind(api_id)
        .fetch_one(db)
        .await?;
    Ok(row.try_get("count")?)
}

/// Free dialog slots the last status run reported, or None before its first run.
pub async fn free_slots(db: &Db, api_id: i64) -> Result<Option<i64>> {
    let row = sqlx::query(
        "SELECT slot_limit - channels AS free FROM mn_collector_status WHERE api_id = $1",
    )
    .bind(api_id)
    .fetch_optional(db)
    .await?;
    Ok(row.and_then(|row| row.try_get::<Option<i32>, _>("free").ok().flatten().map(i64::from)))
}

/// Queue linked channels that are not sources yet as collection requests of this account,
/// most-linked first. Existing requests and known sources are left alone.
pub async fn queue_linked(db: &Db, api_id: i64, limit: i64) -> Result<u64> {
    let result = sqlx::query(
        "INSERT INTO mn_collect_requests (username, api_id, updated_at)
         SELECT lower(trim(both '@' from l.to_username)), $1, $3
         FROM mn_source_links l
         WHERE l.to_username IS NOT NULL AND l.to_username <> ''
           AND l.to_channel_id NOT IN (SELECT channel_id FROM sources)
           AND lower(trim(both '@' from l.to_username)) NOT IN
               (SELECT lower(username) FROM sources WHERE username IS NOT NULL)
         GROUP BY 1
         ORDER BY sum(l.forwards + l.mentions) DESC, 1
         LIMIT $2
         ON CONFLICT (username) DO NOTHING",
    )
    .bind(api_id)
    .bind(limit)
    .bind(Utc::now().timestamp())
    .execute(db)
    .await?;
    Ok(result.rows_affected())
}

/// `created_at` and `invite_fetched_at` of a crawled profile.
pub async fn profile_extras(db: &Db, channel_id: i64) -> Result<(Option<i64>, Option<i64>)> {
    let row = sqlx::query(
        "SELECT created_at::bigint AS created_at, invite_fetched_at::bigint AS invite_fetched_at
         FROM mn_source_profiles WHERE channel_id = $1",
    )
    .bind(channel_id)
    .fetch_optional(db)
    .await?;
    match row {
        Some(row) => Ok((row.try_get("created_at")?, row.try_get("invite_fetched_at")?)),
        None => Ok((None, None)),
    }
}

pub async fn set_created(db: &Db, channel_id: i64, created_at: i64) -> Result<()> {
    sqlx::query("UPDATE mn_source_profiles SET created_at = $2 WHERE channel_id = $1")
        .bind(channel_id)
        .bind(created_at)
        .execute(db)
        .await?;
    Ok(())
}

/// Records an invite check; a check that found no link keeps the previous one.
pub async fn set_invite(db: &Db, channel_id: i64, link: Option<&str>) -> Result<()> {
    sqlx::query(
        "UPDATE mn_source_profiles SET invite_link = COALESCE($2, invite_link), invite_fetched_at = $3
         WHERE channel_id = $1",
    )
    .bind(channel_id)
    .bind(link)
    .bind(Utc::now().timestamp())
    .execute(db)
    .await?;
    Ok(())
}

/// A source due for the daily crawl.
#[derive(Clone, Debug)]
pub struct CrawlRow {
    pub channel_id: i64,
    pub username: Option<String>,
    pub crawled_at: Option<i64>,
    pub mine: bool,
}

/// Every source (for the username -> id map) and which of them this instance crawls: its own
/// and, with `unassigned`, those whose account runs no collector.
pub async fn crawl_rows(db: &Db, api_id: i64, unassigned: bool) -> Result<Vec<CrawlRow>> {
    let rows = sqlx::query(
        "SELECT s.channel_id::bigint AS channel_id, s.username::text AS username, p.crawled_at::bigint AS crawled_at,
                (s.api_id = $1 OR ($2 AND (s.api_id IS NULL OR s.api_id NOT IN (SELECT api_id FROM accounts)))) AS mine
         FROM sources s LEFT JOIN mn_source_profiles p ON p.channel_id = s.channel_id
         ORDER BY s.is_active DESC, s.channel_id",
    )
    .bind(api_id)
    .bind(unassigned)
    .fetch_all(db)
    .await?;
    rows.iter()
        .map(|row| {
            Ok(CrawlRow {
                channel_id: row.try_get("channel_id")?,
                username: row.try_get::<Option<String>, _>("username")?.filter(|u| !u.is_empty()),
                crawled_at: row.try_get("crawled_at")?,
                mine: row.try_get::<Option<bool>, _>("mine")?.unwrap_or(false),
            })
        })
        .collect()
}

/// A crawled channel profile.
pub struct Profile {
    pub title: Option<String>,
    pub username: Option<String>,
    pub description: Option<String>,
    pub subscribers: Option<i32>,
    /// Telegram's verified, scam and fake marks.
    pub verified: bool,
    pub scam: bool,
    pub fake: bool,
}

/// A link from the crawled channel to another channel.
pub struct Link {
    pub to: i64,
    pub username: Option<String>,
    pub title: Option<String>,
    pub forwards: i32,
    pub mentions: i32,
}

pub async fn store_crawl(db: &Db, source_id: i64, profile: &Profile, summary: &Summary, links: &[Link], stamp: i64) -> Result<()> {
    let mut tx = db.begin().await?;
    sqlx::query(
        "INSERT INTO mn_source_profiles (channel_id, title, username, description, subscribers,
             posts_per_day, forward_share, last_post_at, crawled_at, verified, scam, fake)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (channel_id) DO UPDATE SET title = $2, username = $3, description = $4,
             subscribers = $5, posts_per_day = $6, forward_share = $7, last_post_at = $8, crawled_at = $9,
             verified = $10, scam = $11, fake = $12",
    )
    .bind(source_id)
    .bind(profile.title.as_deref())
    .bind(profile.username.as_deref())
    .bind(profile.description.as_deref())
    .bind(profile.subscribers)
    .bind(summary.posts_per_day as f32)
    .bind(summary.forward_share.map(|v| v as f32))
    .bind(summary.last_post_at)
    .bind(stamp)
    .bind(profile.verified)
    .bind(profile.scam)
    .bind(profile.fake)
    .execute(&mut *tx)
    .await?;
    if let Some(username) = profile.username.as_deref() {
        // Renamed channels: later lookups by username must find this channel, not a newcomer.
        sqlx::query("UPDATE sources SET username = $2 WHERE channel_id = $1 AND username IS DISTINCT FROM $2")
            .bind(source_id)
            .bind(username)
            .execute(&mut *tx)
            .await?;
    }
    for (day, (posts, forwards)) in &summary.daily {
        sqlx::query(
            "INSERT INTO mn_source_posts_daily (channel_id, day, posts, forwards) VALUES ($1, $2, $3, $4)
             ON CONFLICT (channel_id, day) DO UPDATE SET posts = $3, forwards = $4",
        )
        .bind(source_id)
        .bind(day)
        .bind(posts)
        .bind(forwards)
        .execute(&mut *tx)
        .await?;
    }
    // Links describe the current window, so replace this source's edges.
    sqlx::query("DELETE FROM mn_source_links WHERE from_channel_id = $1").bind(source_id).execute(&mut *tx).await?;
    for link in links {
        sqlx::query(
            "INSERT INTO mn_source_links (from_channel_id, to_channel_id, to_username, to_title,
                 forwards, mentions, last_seen) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        )
        .bind(source_id)
        .bind(link.to)
        .bind(link.username.as_deref())
        .bind(link.title.as_deref())
        .bind(link.forwards)
        .bind(link.mentions)
        .bind(stamp)
        .execute(&mut *tx)
        .await?;
    }
    // Fill gaps only; editors' values stay.
    let title = profile.title.as_deref().map(|t| crate::logic::truncate(t, 128)).filter(|t| !t.is_empty());
    sqlx::query(
        "UPDATE sources SET display_name = COALESCE(NULLIF(display_name, ''), $2),
             username = COALESCE(NULLIF(username, ''), $3),
             description = COALESCE(NULLIF(description, ''), $4)
         WHERE channel_id = $1",
    )
    .bind(source_id)
    .bind(title)
    .bind(profile.username.as_deref())
    .bind(profile.description.as_deref())
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(())
}

/// Drops a source's crawled profile, daily counts and links (they may belong to another channel).
pub async fn forget(db: &Db, source_id: i64) -> Result<()> {
    let mut tx = db.begin().await?;
    for sql in [
        "DELETE FROM mn_source_profiles WHERE channel_id = $1",
        "DELETE FROM mn_source_posts_daily WHERE channel_id = $1",
        "DELETE FROM mn_source_links WHERE from_channel_id = $1",
    ] {
        sqlx::query(sql).bind(source_id).execute(&mut *tx).await?;
    }
    tx.commit().await?;
    Ok(())
}

/// The stored text of a post, if it was collected.
pub async fn post_text(db: &Db, channel_id: i64, message_id: i64) -> Result<Option<String>> {
    let row: Option<String> = sqlx::query_scalar(
        "SELECT text FROM mn_post_text WHERE channel_id = $1 AND message_id = $2",
    )
    .bind(channel_id)
    .bind(message_id)
    .fetch_optional(db)
    .await?;
    Ok(row)
}

/// Stores a post's edited text.
pub async fn store_edited_text(db: &Db, channel_id: i64, message_id: i64, text: &str) -> Result<()> {
    sqlx::query("UPDATE mn_post_text SET text = $3 WHERE channel_id = $1 AND message_id = $2")
        .bind(channel_id)
        .bind(message_id)
        .bind(text)
        .execute(db)
        .await?;
    Ok(())
}

/// Records an edit or deletion, keeping the content the post had before it.
pub async fn record_post_event(
    db: &Db,
    channel_id: i64,
    message_id: i64,
    kind: &str,
    text: Option<&str>,
    at: i64,
) -> Result<()> {
    sqlx::query(
        "INSERT INTO mn_post_events (channel_id, message_id, kind, text, at) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (channel_id, message_id, kind, at) DO NOTHING",
    )
    .bind(channel_id)
    .bind(message_id)
    .bind(kind)
    .bind(text)
    .bind(at)
    .execute(db)
    .await?;
    Ok(())
}

/// Readings as column arrays for one `unnest` statement. Postgres refuses to
/// update the same row twice in one `ON CONFLICT DO UPDATE`, so each message
/// appears once: its last reading, as the row-by-row writes used to leave it.
#[derive(Debug, Default, PartialEq)]
struct ReadingColumns {
    message_id: Vec<i64>,
    posted_at: Vec<i64>,
    views: Vec<i32>,
    reactions: Vec<i32>,
    forwards: Vec<i32>,
    forward: Vec<bool>,
    media: Vec<&'static str>,
    /// Seconds between publication and `now`, for the 24-hour readings.
    age: Vec<i32>,
}

impl ReadingColumns {
    fn of(readings: &[Reading], now: i64) -> Self {
        let mut last: HashMap<i64, usize> = HashMap::new();
        for (index, r) in readings.iter().enumerate() {
            last.insert(r.message_id, index);
        }
        let mut columns = Self::default();
        for (index, r) in readings.iter().enumerate() {
            if last[&r.message_id] != index {
                continue;
            }
            columns.message_id.push(r.message_id);
            columns.posted_at.push(r.posted_at);
            columns.views.push(r.views);
            columns.reactions.push(r.reactions);
            columns.forwards.push(r.forwards);
            columns.forward.push(r.forward);
            columns.media.push(r.media.as_str());
            columns.age.push(i32::try_from(now - r.posted_at).unwrap_or(i32::MAX));
        }
        columns
    }
}

/// Post texts to keep: the first non-empty text of each message, as the
/// row-by-row `DO NOTHING` inserts kept it.
fn texts(readings: &[Reading]) -> (Vec<i64>, Vec<i64>, Vec<&str>) {
    let mut seen = HashSet::new();
    let (mut ids, mut posted, mut texts) = (Vec::new(), Vec::new(), Vec::new());
    for r in readings.iter().filter(|r| !r.text.is_empty()) {
        if seen.insert(r.message_id) {
            ids.push(r.message_id);
            posted.push(r.posted_at);
            texts.push(r.text.as_str());
        }
    }
    (ids, posted, texts)
}

/// Latest readings (daily crawl and history backfill) with the post's text. Analysis columns of
/// `mn_post_text` (language, topics) are never touched. Two statements per batch instead of up
/// to two per post.
pub async fn store_latest(db: &Db, channel_id: i64, readings: &[Reading], now: i64) -> Result<()> {
    if readings.is_empty() {
        return Ok(());
    }
    let c = ReadingColumns::of(readings, now);
    let (text_ids, text_posted, text_bodies) = texts(readings);
    let mut tx = db.begin().await?;
    sqlx::query(
        "INSERT INTO mn_post_engagement (channel_id, message_id, posted_at, views, reactions, forwards,
             updated_at, is_forward, media_type)
         SELECT $1, r.message_id, r.posted_at, r.views, r.reactions, r.forwards, $7, r.is_forward, r.media_type
         FROM unnest($2::bigint[], $3::bigint[], $4::int[], $5::int[], $6::int[], $8::bool[], $9::text[])
             AS r(message_id, posted_at, views, reactions, forwards, is_forward, media_type)
         ON CONFLICT (channel_id, message_id) DO UPDATE SET views = EXCLUDED.views,
             reactions = EXCLUDED.reactions, forwards = EXCLUDED.forwards, updated_at = EXCLUDED.updated_at,
             is_forward = EXCLUDED.is_forward, media_type = EXCLUDED.media_type",
    )
    .bind(channel_id)
    .bind(&c.message_id)
    .bind(&c.posted_at)
    .bind(&c.views)
    .bind(&c.reactions)
    .bind(&c.forwards)
    .bind(now)
    .bind(&c.forward)
    .bind(&c.media)
    .execute(&mut *tx)
    .await?;
    if !text_ids.is_empty() {
        sqlx::query(
            "INSERT INTO mn_post_text (channel_id, message_id, posted_at, text)
             SELECT $1, t.message_id, t.posted_at, t.text
             FROM unnest($2::bigint[], $3::bigint[], $4::text[]) AS t(message_id, posted_at, text)
             ON CONFLICT (channel_id, message_id) DO NOTHING",
        )
        .bind(channel_id)
        .bind(&text_ids)
        .bind(&text_posted)
        .bind(&text_bodies)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await?;
    Ok(())
}

/// 24-hour readings; a reading closer to 24 hours replaces an earlier one. One statement per batch.
pub async fn store_24h(db: &Db, channel_id: i64, readings: &[Reading], now: i64) -> Result<()> {
    if readings.is_empty() {
        return Ok(());
    }
    let c = ReadingColumns::of(readings, now);
    sqlx::query(
        "INSERT INTO mn_post_engagement (channel_id, message_id, posted_at, views, reactions, forwards,
             updated_at, views_24h, reactions_24h, forwards_24h, age_24h, media_type)
         SELECT $1, r.message_id, r.posted_at, r.views, r.reactions, r.forwards, $7,
                r.views, r.reactions, r.forwards, r.age, r.media_type
         FROM unnest($2::bigint[], $3::bigint[], $4::int[], $5::int[], $6::int[], $8::int[], $9::text[])
             AS r(message_id, posted_at, views, reactions, forwards, age, media_type)
         ON CONFLICT (channel_id, message_id) DO UPDATE SET
             views = EXCLUDED.views, reactions = EXCLUDED.reactions, forwards = EXCLUDED.forwards,
             updated_at = EXCLUDED.updated_at,
             views_24h = EXCLUDED.views_24h, reactions_24h = EXCLUDED.reactions_24h,
             forwards_24h = EXCLUDED.forwards_24h, age_24h = EXCLUDED.age_24h,
             media_type = coalesce(EXCLUDED.media_type, mn_post_engagement.media_type)
         WHERE mn_post_engagement.age_24h IS NULL
            OR abs(EXCLUDED.age_24h - 86400) < abs(mn_post_engagement.age_24h - 86400)",
    )
    .bind(channel_id)
    .bind(&c.message_id)
    .bind(&c.posted_at)
    .bind(&c.views)
    .bind(&c.reactions)
    .bind(&c.forwards)
    .bind(now)
    .bind(&c.age)
    .bind(&c.media)
    .execute(db)
    .await?;
    Ok(())
}

pub async fn store_subscribers(db: &Db, channel_id: i64, subscribers: Option<i32>) -> Result<()> {
    let Some(subscribers) = subscribers else { return Ok(()) };
    sqlx::query(
        "INSERT INTO mn_source_subscribers_daily (channel_id, day, subscribers) VALUES ($1, $2, $3)
         ON CONFLICT (channel_id, day) DO UPDATE SET subscribers = $3",
    )
    .bind(channel_id)
    .bind(today())
    .bind(subscribers)
    .execute(db)
    .await?;
    Ok(())
}

/// The account's sources, for the engagement sampler.
pub async fn account_source_ids(db: &Db, api_id: i64) -> Result<Vec<i64>> {
    let rows = sqlx::query("SELECT channel_id::bigint AS id FROM sources WHERE api_id = $1 ORDER BY channel_id")
        .bind(api_id)
        .fetch_all(db)
        .await?;
    rows.iter().map(|row| Ok(row.try_get("id")?)).collect()
}

/// The account's sources whose history backfill is not finished, with where it stopped.
pub async fn backfill_rows(db: &Db, api_id: i64) -> Result<Vec<(i64, Option<i64>)>> {
    let rows = sqlx::query(
        "SELECT s.channel_id::bigint AS channel_id, b.oldest_id::bigint AS oldest_id FROM sources s
         LEFT JOIN mn_source_backfill b ON b.channel_id = s.channel_id
         WHERE s.api_id = $1 AND NOT COALESCE(b.done, FALSE)
         ORDER BY s.is_active DESC, s.channel_id",
    )
    .bind(api_id)
    .fetch_all(db)
    .await?;
    rows.iter().map(|row| Ok((row.try_get("channel_id")?, row.try_get("oldest_id")?))).collect()
}

/// Progress of one backfill visit.
pub struct BackfillState {
    pub oldest_id: Option<i64>,
    pub oldest_at: Option<i64>,
    pub posts: i32,
    pub done: bool,
}

pub async fn save_backfill(db: &Db, channel_id: i64, state: &BackfillState) -> Result<()> {
    sqlx::query(
        "INSERT INTO mn_source_backfill (channel_id, oldest_id, oldest_at, posts, done, error, updated_at)
         VALUES ($1, $2, $3, $4, $5, NULL, $6)
         ON CONFLICT (channel_id) DO UPDATE SET
             oldest_id = COALESCE($2, mn_source_backfill.oldest_id),
             oldest_at = COALESCE($3, mn_source_backfill.oldest_at),
             posts = mn_source_backfill.posts + $4, done = $5, error = NULL, updated_at = $6",
    )
    .bind(channel_id)
    .bind(state.oldest_id)
    .bind(state.oldest_at)
    .bind(state.posts)
    .bind(state.done)
    .bind(now())
    .execute(db)
    .await?;
    Ok(())
}

pub async fn backfill_error(db: &Db, channel_id: i64, error: &str) -> Result<()> {
    sqlx::query(
        "INSERT INTO mn_source_backfill (channel_id, error, updated_at) VALUES ($1, $2, $3)
         ON CONFLICT (channel_id) DO UPDATE SET error = $2, updated_at = $3",
    )
    .bind(channel_id)
    .bind(crate::logic::truncate(error, 500))
    .bind(now())
    .execute(db)
    .await?;
    Ok(())
}

// ── Processor lookups ───────────────────────────────────────────────────────

/// One source with everything the processor's cache needs.
pub async fn source_info(db: &Db, channel_id: i64) -> Result<Option<crate::cache::SourceInfo>> {
    let row = sqlx::query(
        "SELECT channel_id::bigint AS channel_id,
                COALESCE(NULLIF(display_name, ''), NULLIF(channel_name, ''), channel_id::text) AS display_name,
                destination::bigint AS destination,
                COALESCE(is_active, FALSE) AS is_active,
                COALESCE(is_spread, TRUE) AS is_spread,
                bias, username, invite, detail_id
         FROM sources WHERE channel_id = $1",
    )
    .bind(channel_id)
    .fetch_optional(db)
    .await?;
    let Some(row) = row else { return Ok(None) };
    Ok(Some(crate::cache::SourceInfo {
        channel_id: row.try_get("channel_id")?,
        display_name: row.try_get("display_name")?,
        destination: row.try_get("destination")?,
        is_active: row.try_get("is_active")?,
        is_spread: row.try_get("is_spread")?,
        bias: row.try_get("bias")?,
        username: row.try_get("username")?,
        invite: row.try_get("invite")?,
        detail_id: row.try_get("detail_id")?,
    }))
}

/// A source's promo patterns, the `bloats` table the editors maintain.
pub async fn promo_patterns(db: &Db, channel_id: i64) -> Result<Vec<String>> {
    let rows = sqlx::query("SELECT pattern FROM bloats WHERE channel_id = $1 ORDER BY pattern")
        .bind(channel_id)
        .fetch_all(db)
        .await?;
    rows.iter().map(|row| Ok(row.try_get("pattern")?)).collect()
}

/// A destination's footer.
pub async fn destination_footer(db: &Db, channel_id: i64) -> Result<Option<String>> {
    let row = sqlx::query("SELECT footer FROM destinations WHERE channel_id = $1")
        .bind(channel_id)
        .fetch_optional(db)
        .await?;
    Ok(match row {
        Some(row) => row.try_get("footer")?,
        None => None,
    })
}

/// Region and topic names of every destination, lowercased for routing.
pub async fn destinations(db: &Db) -> Result<HashMap<String, i64>> {
    let rows = sqlx::query("SELECT channel_id::bigint AS id, name FROM destinations")
        .fetch_all(db)
        .await?;
    rows.iter()
        .map(|row| Ok((row.try_get::<String, _>("name")?.to_lowercase(), row.try_get("id")?)))
        .collect()
}

/// A stored post, as the processor's checks read it.
pub struct StoredPost {
    /// NULL until the post was delivered.
    pub destination: Option<i64>,
    pub message_id: i64,
}

pub async fn source_post(db: &Db, chat_id: i64, message_id: i32) -> Result<Option<StoredPost>> {
    let row = sqlx::query(
        "SELECT destination::bigint AS destination, message_id FROM posts
         WHERE source_channel_id = $1 AND source_message_id = $2",
    )
    .bind(chat_id)
    .bind(message_id)
    .fetch_optional(db)
    .await?;
    Ok(match row {
        Some(row) => Some(StoredPost {
            destination: row.try_get("destination")?,
            message_id: row.try_get::<Option<i32>, _>("message_id")?.map_or(0, i64::from),
        }),
        None => None,
    })
}

/// The stored post a backup message came from, with where it was delivered.
/// The backup row is the source row, so one query answers what used to take two.
pub async fn backup_delivery(db: &Db, backup_id: i32) -> Result<Option<StoredPost>> {
    let row = sqlx::query(
        "SELECT destination::bigint AS destination, message_id FROM posts
         WHERE backup_id = $1 ORDER BY created_at DESC LIMIT 1",
    )
    .bind(backup_id)
    .fetch_optional(db)
    .await?;
    Ok(match row {
        Some(row) => Some(StoredPost {
            destination: row.try_get("destination")?,
            message_id: row.try_get::<Option<i32>, _>("message_id")?.map_or(0, i64::from),
        }),
        None => None,
    })
}

/// Fills in where a backed-up post was delivered (the Python `set_post`).
pub async fn record_delivery(db: &Db, post: &crate::delivery::PostRecord) -> Result<()> {
    sqlx::query(
        "INSERT INTO posts
           (destination, message_id, source_channel_id, source_message_id,
            backup_id, reply_id, message_text, file_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NULL)
         ON CONFLICT (source_channel_id, source_message_id) DO UPDATE SET
             destination = EXCLUDED.destination,
             message_id = EXCLUDED.message_id,
             backup_id = EXCLUDED.backup_id,
             reply_id = EXCLUDED.reply_id,
             message_text = EXCLUDED.message_text",
    )
    .bind(post.destination)
    .bind(post.message_id)
    .bind(post.source_channel_id)
    .bind(post.source_message_id)
    .bind(post.backup_id)
    .bind(post.reply_id)
    .bind(&post.message_text)
    .execute(db)
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::logic::MediaKind;

    fn reading(message_id: i64, views: i32, text: &str) -> Reading {
        Reading {
            forward: false,
            media: MediaKind::Image,
            text: text.to_string(),
            message_id,
            posted_at: 1_000 + message_id,
            views,
            reactions: 1,
            forwards: 2,
        }
    }

    #[test]
    fn a_batch_keeps_each_message_once_with_its_last_reading() {
        let readings = [reading(1, 10, "first"), reading(2, 20, ""), reading(1, 15, "later")];
        let columns = ReadingColumns::of(&readings, 87_401);
        assert_eq!(columns.message_id, vec![2, 1]);
        assert_eq!(columns.views, vec![20, 15]);
        assert_eq!(columns.media, vec!["image", "image"]);
        assert_eq!(columns.age, vec![86_399, 86_400]);
        // Every column has one value per row.
        for len in [columns.posted_at.len(), columns.reactions.len(), columns.forwards.len(), columns.forward.len()] {
            assert_eq!(len, 2);
        }
    }

    #[test]
    fn texts_keep_the_first_non_empty_text_per_message() {
        let readings = [reading(1, 10, ""), reading(1, 10, "first"), reading(2, 1, ""), reading(1, 10, "later")];
        let (ids, posted, bodies) = texts(&readings);
        assert_eq!(ids, vec![1]);
        assert_eq!(posted, vec![1_001]);
        assert_eq!(bodies, vec!["first"]);
    }
}
