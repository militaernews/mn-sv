use anyhow::Result;
use sqlx::PgPool;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{RwLock, mpsc};
use viz_core::embed::{ClipTextEmbedder, ClipVisionEmbedder};
use viz_core::hash::BkTree;
use viz_core::index::{Indexer, VideoSettings};
use viz_core::ocr::Ocr;
use viz_core::storage::ThumbStore;
use viz_core::vector::VectorIndex;

use crate::config::{Config, IngestConfig};
use crate::routes::ingest::Job;

const HASH_INDEX_REFRESH: Duration = Duration::from_secs(5 * 60);

pub struct AppState {
    pub pool: PgPool,
    pub vectors: VectorIndex,
    pub hash_index: RwLock<BkTree>,
    pub vision: Arc<ClipVisionEmbedder>,
    pub text: Arc<ClipTextEmbedder>,
    pub public_base_url: String,
    pub api_keys: Vec<String>,
    pub ffmpeg_bin: String,
    pub frame_extract_timeout_secs: u64,
    pub thumbs: Option<ThumbStore>,
    /// Set when the ingest endpoint is enabled.
    pub ingest: Option<Ingest>,
}

/// What `POST /api/ingest` and its workers need.
pub struct Ingest {
    pub indexer: Indexer,
    pub queue: mpsc::Sender<Job>,
    pub collections: Vec<String>,
    pub video: VideoSettings,
    pub job_timeout_secs: u64,
    pub workers: usize,
}

impl Ingest {
    async fn init(
        cfg: &Config,
        ingest: &IngestConfig,
        pool: PgPool,
        vision: Arc<ClipVisionEmbedder>,
    ) -> Result<(Self, mpsc::Receiver<Job>)> {
        let thumbs = ThumbStore::new(&ingest.s3).await?;
        thumbs.ensure_bucket().await?;
        let ocr = Ocr::new(ingest.tesseract_bin.clone(), ingest.tesseract_langs.clone());
        let indexer = Indexer {
            pool,
            vision,
            vectors: VectorIndex::connect(&cfg.qdrant_url, &cfg.qdrant_collection)?,
            thumbs,
            ocr,
        };
        let (queue, rx) = mpsc::channel(ingest.queue);
        let video = VideoSettings {
            ffmpeg_bin: cfg.ffmpeg_bin.clone(),
            frame_timeout_secs: cfg.frame_extract_timeout_secs,
            max_frames: viz_core::ffmpeg::MAX_FRAMES_PER_VIDEO,
        };
        let (queue_size, workers) = (ingest.queue, ingest.workers);
        tracing::info!(collections = ?ingest.collections, queue = queue_size, workers, "ingest enabled");
        let state = Self {
            indexer,
            queue,
            collections: ingest.collections.clone(),
            video,
            job_timeout_secs: ingest.job_timeout_secs,
            workers: ingest.workers,
        };
        Ok((state, rx))
    }
}

impl AppState {
    /// Also returns the ingest queue's receiving end when ingest is enabled.
    pub async fn init(cfg: &Config) -> Result<(Self, Option<mpsc::Receiver<Job>>)> {
        // Own pool, separate from ingest's, so search load can't starve ingest writes.
        let pool = viz_core::db::connect(&cfg.database_url, cfg.db_max_connections).await?;
        let vectors = VectorIndex::connect(&cfg.qdrant_url, &cfg.qdrant_collection)?;
        let tree = build_hash_index(&pool).await?;

        let (vision_path, text_path, tokenizer_path) =
            (cfg.clip_vision_model_path.clone(), cfg.clip_text_model_path.clone(), cfg.clip_tokenizer_path.clone());
        let (vision, text) = tokio::task::spawn_blocking(move || -> Result<_> {
            Ok((ClipVisionEmbedder::load(&vision_path)?, ClipTextEmbedder::load(&text_path, &tokenizer_path)?))
        })
        .await??;
        vectors.ensure_collection(vision.dim()).await?;
        let thumbs = match &cfg.thumbs {
            Some(settings) => Some(ThumbStore::new(settings).await?),
            None => None,
        };

        let vision = Arc::new(vision);
        let (ingest, ingest_rx) = match &cfg.ingest {
            Some(settings) => {
                let (ingest, rx) = Ingest::init(cfg, settings, pool.clone(), Arc::clone(&vision)).await?;
                (Some(ingest), Some(rx))
            }
            None => (None, None),
        };

        let state = Self {
            pool,
            vectors,
            hash_index: RwLock::new(tree),
            vision,
            text: Arc::new(text),
            public_base_url: cfg.public_base_url.clone(),
            api_keys: cfg.api_keys.clone(),
            ffmpeg_bin: cfg.ffmpeg_bin.clone(),
            frame_extract_timeout_secs: cfg.frame_extract_timeout_secs,
            thumbs,
            ingest,
        };
        Ok((state, ingest_rx))
    }
}

async fn build_hash_index(pool: &PgPool) -> Result<BkTree> {
    let rows = viz_core::db::fetch_all_dhashes(pool).await?;
    Ok(tokio::task::spawn_blocking(move || {
        let mut tree = BkTree::new();
        for (item_id, dhash) in rows {
            tree.insert(dhash, item_id);
        }
        tree
    })
    .await?)
}

/// Rebuilds the BK-tree periodically so newly ingested items become searchable without a
/// restart. The tree is built off-lock and swapped in, so searches only wait for the swap.
pub fn spawn_hash_index_refresh(state: Arc<AppState>) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(HASH_INDEX_REFRESH);
        interval.tick().await;
        loop {
            interval.tick().await;
            match build_hash_index(&state.pool).await {
                Ok(tree) => {
                    let size = tree.len();
                    *state.hash_index.write().await = tree;
                    tracing::info!(items = size, "hash index refreshed");
                }
                Err(e) => {
                    tracing::warn!(error = %format!("{e:#}"), "hash index refresh failed; keeping the old one")
                }
            }
        }
    });
}
