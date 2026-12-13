use anyhow::Result;
use viz_core::config::{optional, parsed_or, required};
use viz_core::collection;
use viz_core::storage::S3Settings;

pub struct Config {
    pub bind_addr: String,
    pub allowed_origin: String,
    /// Accepted service keys: BACKEND_API_KEY, comma-separated so keys can be rotated
    /// without downtime and shared with the data API's token list.
    pub api_keys: Vec<String>,
    pub max_upload_bytes: usize,
    pub database_url: String,
    pub db_max_connections: u32,
    pub qdrant_url: String,
    pub qdrant_collection: String,
    pub public_base_url: String,
    pub clip_vision_model_path: String,
    pub clip_text_model_path: String,
    pub clip_tokenizer_path: String,
    pub ffmpeg_bin: String,
    pub frame_extract_timeout_secs: u64,
    /// Set when the API serves thumbnails itself at `/thumbs/{key}` (API_SERVE_THUMBS=true),
    /// for buckets that aren't publicly reachable.
    pub thumbs: Option<S3Settings>,
    /// Set when `POST /api/ingest` is enabled (API_INGEST=true).
    pub ingest: Option<IngestConfig>,
}

/// The ingest endpoint: other services post media they saw into the index.
pub struct IngestConfig {
    /// Collections a client may write to; the first one is the default (API_INGEST_COLLECTIONS).
    pub collections: Vec<String>,
    /// Uploads waiting for CLIP; a full queue answers 503 (API_INGEST_QUEUE).
    pub queue: usize,
    /// Uploads embedded at the same time (API_INGEST_WORKERS).
    pub workers: usize,
    /// Longest time one queued upload may take (API_INGEST_JOB_TIMEOUT_SECS).
    pub job_timeout_secs: u64,
    pub s3: S3Settings,
    pub tesseract_bin: Option<String>,
    pub tesseract_langs: String,
}

impl IngestConfig {
    fn from_env() -> Result<Self> {
        let raw = optional("API_INGEST_COLLECTIONS").unwrap_or_else(|| "newsmix".into());
        let collections = collection::parse_list(&raw).map_err(|e| anyhow::anyhow!("API_INGEST_COLLECTIONS: {e}"))?;
        anyhow::ensure!(!collections.is_empty(), "API_INGEST_COLLECTIONS holds no collection");
        Ok(Self {
            collections,
            queue: parsed_or("API_INGEST_QUEUE", 64usize)?.max(1),
            workers: parsed_or("API_INGEST_WORKERS", 1usize)?.max(1),
            job_timeout_secs: parsed_or("API_INGEST_JOB_TIMEOUT_SECS", 180u64)?.max(10),
            s3: S3Settings::from_env()?,
            tesseract_bin: optional("TESSERACT_BIN"),
            tesseract_langs: optional("TESSERACT_LANGS").unwrap_or_else(|| "eng".into()),
        })
    }
}

impl Config {
    pub fn from_env() -> Result<Self> {
        Ok(Self {
            bind_addr: optional("API_BIND_ADDR").unwrap_or_else(|| "0.0.0.0:8080".into()),
            allowed_origin: required("API_ALLOWED_ORIGIN")?,
            api_keys: api_keys(&required("BACKEND_API_KEY")?)?,
            max_upload_bytes: parsed_or("API_MAX_UPLOAD_BYTES", 25 * 1024 * 1024)?,
            database_url: required("DATABASE_URL")?,
            db_max_connections: parsed_or("API_DB_MAX_CONNECTIONS", 10)?,
            qdrant_url: required("QDRANT_URL")?,
            qdrant_collection: required("QDRANT_COLLECTION")?,
            public_base_url: required("S3_PUBLIC_BASE_URL")?,
            clip_vision_model_path: required("CLIP_VISION_MODEL_PATH")?,
            clip_text_model_path: required("CLIP_TEXT_MODEL_PATH")?,
            clip_tokenizer_path: required("CLIP_TOKENIZER_PATH")?,
            ffmpeg_bin: optional("FFMPEG_BIN").unwrap_or_else(|| "ffmpeg".into()),
            frame_extract_timeout_secs: parsed_or("FRAME_EXTRACT_TIMEOUT_SECS", 60)?,
            thumbs: if parsed_or("API_SERVE_THUMBS", false)? { Some(S3Settings::from_env()?) } else { None },
            ingest: if parsed_or("API_INGEST", false)? { Some(IngestConfig::from_env()?) } else { None },
        })
    }
}

/// Splits a comma-separated key list, dropping blanks; at least one key is required.
fn api_keys(raw: &str) -> Result<Vec<String>> {
    let keys: Vec<String> = raw.split(',').map(str::trim).filter(|k| !k.is_empty()).map(String::from).collect();
    anyhow::ensure!(!keys.is_empty(), "BACKEND_API_KEY holds no key");
    Ok(keys)
}

#[cfg(test)]
mod tests {
    use super::api_keys;

    #[test]
    fn splits_and_trims_key_lists() {
        assert_eq!(api_keys("one").unwrap(), vec!["one"]);
        assert_eq!(api_keys(" one , two,,").unwrap(), vec!["one", "two"]);
        assert!(api_keys(" , ").is_err());
    }
}
