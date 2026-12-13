//! `POST /api/ingest`: other services (the Newsmix collectors) post media they saw, and it is
//! indexed like the Telegram ingest does: a repost of known media only adds a sighting.
//!
//! The request is answered quickly. A photo that is already indexed is recorded right away;
//! everything that needs CLIP (new photos, every video) goes into a bounded queue that a few
//! workers drain, so ingest never competes with searches for more than those workers.

use axum::Json;
use axum::extract::{Multipart, State};
use axum::http::StatusCode;
use chrono::{DateTime, Utc};
use serde::Serialize;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tempfile::TempDir;
use tokio::sync::mpsc;
use tokio::sync::mpsc::error::TrySendError;
use viz_core::db;
use viz_core::index::{MediaClass, Origin};

use super::multipart_error;
use crate::error::ApiError;
use crate::state::{AppState, Ingest};

/// Longest caption kept; Telegram allows 4096 characters in a message.
const MAX_CAPTION_CHARS: usize = 4096;
const MAX_FIELD_BYTES: usize = 16 * 1024;
const TEXT_FIELDS: [&str; 9] = [
    "channel_id",
    "channel_username",
    "message_id",
    "posted_at",
    "caption",
    "collection",
    "is_backup",
    "backup_channel_id",
    "backup_message_id",
];

/// One upload waiting for the workers. The temp dir (and the file in it) is removed on drop.
pub struct Job {
    pub origin: Origin,
    pub class: MediaClass,
    pub path: PathBuf,
    pub dir: TempDir,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct IngestResult {
    /// `known`: the media was indexed before, this post was added to it.
    /// `queued`: the media is indexed in the background.
    /// `skipped`: nothing to do, see `reason`.
    pub status: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<&'static str>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub item_ids: Vec<i64>,
}

fn field<'a>(fields: &'a HashMap<String, String>, name: &str) -> Option<&'a str> {
    fields.get(name).map(|v| v.trim()).filter(|v| !v.is_empty())
}

fn integer(fields: &HashMap<String, String>, name: &str) -> Result<Option<i64>, String> {
    field(fields, name).map(|v| v.parse::<i64>().map_err(|_| format!("{name} must be an integer"))).transpose()
}

fn flag(fields: &HashMap<String, String>, name: &str) -> Result<bool, String> {
    match field(fields, name).map(str::to_ascii_lowercase).as_deref() {
        None | Some("0" | "false" | "no") => Ok(false),
        Some("1" | "true" | "yes") => Ok(true),
        Some(_) => Err(format!("{name} must be true or false")),
    }
}

/// RFC 3339 or Unix seconds.
fn timestamp(raw: &str) -> Option<DateTime<Utc>> {
    match raw.parse::<i64>() {
        Ok(seconds) => DateTime::from_timestamp(seconds, 0),
        Err(_) => DateTime::parse_from_rfc3339(raw).ok().map(|at| at.to_utc()),
    }
}

/// A Telegram username without `@`, lower-cased.
fn username(raw: &str) -> Result<String, String> {
    let name = raw.trim_start_matches('@').to_ascii_lowercase();
    let valid = (1..=64).contains(&name.len()) && name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_');
    if valid { Ok(name) } else { Err("channel_username is not a Telegram username".into()) }
}

/// Validates the text fields of an ingest request. `collections` are the ones clients may
/// write to; the first is used when the request names none.
pub fn parse_origin(fields: &HashMap<String, String>, collections: &[String]) -> Result<Origin, String> {
    let channel_id = integer(fields, "channel_id")?.ok_or("channel_id is required")?;
    if channel_id == 0 {
        return Err("channel_id must not be 0".into());
    }
    let message_id = integer(fields, "message_id")?.ok_or("message_id is required")?;
    if message_id <= 0 {
        return Err("message_id must be positive".into());
    }
    let posted_at = field(fields, "posted_at").ok_or("posted_at is required")?;
    let posted_at = timestamp(posted_at).ok_or("posted_at must be RFC 3339 or Unix seconds")?;
    let collection = match field(fields, "collection") {
        None => collections.first().cloned().ok_or("no collection accepts uploads")?,
        Some(name) if collections.iter().any(|known| known == name) => name.to_string(),
        Some(name) => return Err(format!("collection {name:?} does not accept uploads")),
    };
    let backup_copy = match (integer(fields, "backup_channel_id")?, integer(fields, "backup_message_id")?) {
        (None, None) => None,
        (Some(channel), Some(message)) if channel != 0 && message > 0 => Some((channel, message)),
        (Some(_), Some(_)) => return Err("backup_channel_id and backup_message_id are invalid".into()),
        _ => return Err("backup_channel_id and backup_message_id go together".into()),
    };
    Ok(Origin {
        channel_id,
        channel_username: field(fields, "channel_username").map(username).transpose()?,
        message_id,
        posted_at,
        is_backup: flag(fields, "is_backup")?,
        caption: field(fields, "caption").map(|text| text.chars().take(MAX_CAPTION_CHARS).collect()),
        collection,
        backup_copy,
    })
}

/// Reads the file and the known text fields; the overall size is bounded by `DefaultBodyLimit`.
async fn read_form(mut multipart: Multipart) -> Result<(Vec<u8>, HashMap<String, String>), ApiError> {
    let mut file = None;
    let mut fields = HashMap::new();
    while let Some(part) = multipart.next_field().await.map_err(multipart_error)? {
        let Some(name) = part.name().map(str::to_string) else { continue };
        if name == "file" {
            file = Some(part.bytes().await.map_err(multipart_error)?.to_vec());
        } else if TEXT_FIELDS.contains(&name.as_str()) {
            let value = part.bytes().await.map_err(multipart_error)?;
            if value.len() > MAX_FIELD_BYTES {
                return Err(ApiError::BadRequest(format!("field {name:?} is too long")));
            }
            let value = String::from_utf8(value.to_vec())
                .map_err(|_| ApiError::BadRequest(format!("field {name:?} is not UTF-8")))?;
            fields.insert(name, value);
        }
    }
    match file {
        Some(bytes) if !bytes.is_empty() => Ok((bytes, fields)),
        Some(_) => Err(ApiError::BadRequest("field \"file\" is empty".into())),
        None => Err(ApiError::BadRequest("missing multipart field \"file\"".into())),
    }
}

pub async fn ingest(
    State(state): State<Arc<AppState>>,
    multipart: Multipart,
) -> Result<(StatusCode, Json<IngestResult>), ApiError> {
    let Some(ingest) = &state.ingest else {
        return Err(ApiError::NotFound);
    };
    let (bytes, fields) = read_form(multipart).await?;
    let origin = parse_origin(&fields, &ingest.collections).map_err(ApiError::BadRequest)?;
    let class = MediaClass::sniff(&bytes).ok_or(ApiError::BadImage)?;

    if db::sighting_exists(&state.pool, origin.channel_id, origin.message_id).await? {
        let result = IngestResult { status: "skipped", reason: Some("already_indexed"), item_ids: Vec::new() };
        return Ok((StatusCode::OK, Json(result)));
    }
    if class == MediaClass::Photo
        && let Some(item_id) = ingest.indexer.known_photo(bytes.clone()).await.map_err(ApiError::from_media)?
    {
        ingest.indexer.record_sightings(&origin.sightings(item_id)).await?;
        tracing::debug!(item_id, channel_id = origin.channel_id, message_id = origin.message_id, "known media");
        let result = IngestResult { status: "known", reason: None, item_ids: vec![item_id] };
        return Ok((StatusCode::OK, Json(result)));
    }

    let dir = tempfile::tempdir().map_err(ApiError::internal)?;
    let path = dir.path().join("upload");
    tokio::fs::write(&path, &bytes).await.map_err(ApiError::internal)?;
    match ingest.queue.try_send(Job { origin, class, path, dir }) {
        Ok(()) => {
            let result = IngestResult { status: "queued", reason: None, item_ids: Vec::new() };
            Ok((StatusCode::ACCEPTED, Json(result)))
        }
        Err(TrySendError::Full(_)) => Err(ApiError::Busy),
        Err(TrySendError::Closed(_)) => Err(ApiError::internal("ingest queue closed")),
    }
}

/// Starts the workers that embed queued uploads.
pub fn spawn_workers(state: Arc<AppState>, rx: mpsc::Receiver<Job>, count: usize) {
    let rx = Arc::new(tokio::sync::Mutex::new(rx));
    for _ in 0..count {
        let (state, rx) = (Arc::clone(&state), Arc::clone(&rx));
        tokio::spawn(async move {
            loop {
                let next = rx.lock().await.recv().await;
                let Some(job) = next else { break };
                if let Some(ingest) = &state.ingest {
                    process(&state, ingest, job).await;
                }
            }
        });
    }
}

/// Indexes one queued upload; never fails, so one bad file can't stop a worker.
async fn process(state: &AppState, ingest: &Ingest, job: Job) {
    let (channel_id, message_id) = (job.origin.channel_id, job.origin.message_id);
    let pool = &state.pool;
    // Another request for the same post may have been queued meanwhile.
    match db::sighting_exists(pool, channel_id, message_id).await {
        Ok(true) => return,
        Ok(false) => {}
        Err(e) => tracing::warn!(channel_id, message_id, error = %format!("{e:#}"), "checking sightings failed"),
    }
    let work = ingest.indexer.index_file(&job.origin, job.class, &job.path, &ingest.video);
    let outcome = match tokio::time::timeout(Duration::from_secs(ingest.job_timeout_secs), work).await {
        Ok(result) => result,
        Err(_) => Err(anyhow::anyhow!("indexing took longer than {}s", ingest.job_timeout_secs)),
    };
    drop(job.dir);
    match outcome {
        Ok(indexed) => {
            let fresh: Vec<_> = indexed.iter().filter(|item| item.new).collect();
            if !fresh.is_empty() {
                // Searchable by hash right away instead of after the next index rebuild.
                let mut tree = state.hash_index.write().await;
                for item in &fresh {
                    tree.insert(item.dhash, item.item_id);
                }
            }
            tracing::info!(channel_id, message_id, visuals = indexed.len(), new = fresh.len(), "ingested media");
            if let Err(e) = db::clear_failure(pool, channel_id, message_id).await {
                tracing::warn!(channel_id, message_id, error = %e, "clearing failure record failed");
            }
        }
        Err(e) => {
            let error = format!("{e:#}");
            tracing::warn!(channel_id, message_id, %error, "ingesting media failed");
            if let Err(e) = db::record_failure(pool, channel_id, message_id, &error).await {
                tracing::error!(channel_id, message_id, error = %e, "recording failure failed");
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn form(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect()
    }

    fn allowed() -> Vec<String> {
        vec!["newsmix".into(), "memes".into()]
    }

    const BASE: [(&str, &str); 3] =
        [("channel_id", "-1001234567890"), ("message_id", "42"), ("posted_at", "2026-12-01T10:00:00Z")];

    #[test]
    fn parses_a_minimal_request_with_the_default_collection() {
        let origin = parse_origin(&form(&BASE), &allowed()).unwrap();
        assert_eq!((origin.channel_id, origin.message_id), (-1001234567890, 42));
        assert_eq!(origin.posted_at.to_rfc3339(), "2026-12-01T10:00:00+00:00");
        assert_eq!(origin.collection, "newsmix");
        assert!(!origin.is_backup);
        assert_eq!(origin.channel_username, None);
        assert_eq!(origin.backup_copy, None);
    }

    #[test]
    fn parses_optional_fields() {
        let mut pairs = BASE.to_vec();
        pairs.extend([
            ("posted_at", "1764583200"),
            ("channel_username", "@Some_Channel"),
            ("caption", "  hello  "),
            ("collection", "memes"),
            ("is_backup", "true"),
            ("backup_channel_id", "-1009"),
            ("backup_message_id", "77"),
        ]);
        let origin = parse_origin(&form(&pairs), &allowed()).unwrap();
        assert_eq!(origin.posted_at.timestamp(), 1_764_583_200);
        assert_eq!(origin.channel_username.as_deref(), Some("some_channel"));
        assert_eq!(origin.caption.as_deref(), Some("hello"));
        assert_eq!(origin.collection, "memes");
        assert!(origin.is_backup);
        assert_eq!(origin.backup_copy, Some((-1009, 77)));
    }

    #[test]
    fn rejects_invalid_requests() {
        let with = |extra: &[(&str, &str)]| {
            let mut pairs = BASE.to_vec();
            pairs.extend_from_slice(extra);
            parse_origin(&form(&pairs), &allowed())
        };
        assert!(parse_origin(&form(&BASE[1..]), &allowed()).is_err(), "channel_id missing");
        assert!(with(&[("channel_id", "abc")]).is_err());
        assert!(with(&[("channel_id", "0")]).is_err());
        assert!(with(&[("message_id", "-1")]).is_err());
        assert!(with(&[("posted_at", "yesterday")]).is_err());
        assert!(with(&[("collection", "private")]).is_err());
        assert!(with(&[("channel_username", "not a name")]).is_err());
        assert!(with(&[("is_backup", "maybe")]).is_err());
        assert!(with(&[("backup_channel_id", "-1009")]).is_err(), "backup message id missing");
        assert!(with(&[("backup_channel_id", "-1009"), ("backup_message_id", "0")]).is_err());
        assert!(parse_origin(&form(&BASE), &[]).is_err(), "no collection accepts uploads");
    }

    #[test]
    fn long_captions_are_cut() {
        let caption = "ä".repeat(MAX_CAPTION_CHARS + 10);
        let mut pairs = BASE.to_vec();
        pairs.push(("caption", &caption));
        let origin = parse_origin(&form(&pairs), &allowed()).unwrap();
        assert_eq!(origin.caption.unwrap().chars().count(), MAX_CAPTION_CHARS);
    }

    #[test]
    fn results_serialize_compactly() {
        let queued = IngestResult { status: "queued", reason: None, item_ids: Vec::new() };
        assert_eq!(serde_json::to_string(&queued).unwrap(), r#"{"status":"queued"}"#);
        let known = IngestResult { status: "known", reason: None, item_ids: vec![3] };
        assert_eq!(serde_json::to_string(&known).unwrap(), r#"{"status":"known","item_ids":[3]}"#);
    }
}
