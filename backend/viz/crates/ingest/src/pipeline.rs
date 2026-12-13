use anyhow::{Context, Result, bail};
use grammers_client::Client;
use grammers_client::media::Media;
use std::sync::Arc;
use tokio::sync::{Mutex, mpsc};
use tokio::task::JoinHandle;
use viz_core::db;
use viz_core::index::{Indexer, VideoSettings};

use crate::telegram::PendingMedia;

pub struct PipelineCtx {
    pub indexer: Indexer,
    pub client: Client,
    pub video: VideoSettings,
    pub max_media_bytes: usize,
    /// viz collection the watched channels' media is recorded in.
    pub collection: String,
}

pub fn spawn_workers(ctx: Arc<PipelineCtx>, rx: mpsc::Receiver<PendingMedia>, count: usize) -> Vec<JoinHandle<()>> {
    let rx = Arc::new(Mutex::new(rx));
    (0..count)
        .map(|_| {
            let (ctx, rx) = (Arc::clone(&ctx), Arc::clone(&rx));
            tokio::spawn(async move {
                loop {
                    let next = rx.lock().await.recv().await;
                    match next {
                        Some(item) => handle(&ctx, item).await,
                        None => break,
                    }
                }
            })
        })
        .collect()
}

/// Processes one message and records the outcome; never fails, so one bad file can't stop a worker.
pub async fn handle(ctx: &PipelineCtx, item: PendingMedia) {
    let (channel_id, message_id) = (item.channel_id, item.message_id);
    match process_one(ctx, item).await {
        Ok(indexed) => {
            if indexed > 0 {
                tracing::info!(channel_id, message_id, visuals = indexed, "indexed message");
            }
            if let Err(e) = db::clear_failure(&ctx.indexer.pool, channel_id, message_id).await {
                tracing::warn!(channel_id, message_id, error = %e, "clearing failure record failed");
            }
        }
        Err(e) => {
            let error = format!("{e:#}");
            tracing::error!(channel_id, message_id, %error, "processing media failed");
            if let Err(e) = db::record_failure(&ctx.indexer.pool, channel_id, message_id, &error).await {
                tracing::error!(channel_id, message_id, error = %e, "recording failure failed");
            }
        }
    }
}

/// Returns the number of visuals (photo or video frames) recorded for the message.
pub async fn process_one(ctx: &PipelineCtx, item: PendingMedia) -> Result<usize> {
    if db::sighting_exists(&ctx.indexer.pool, item.channel_id, item.message_id).await? {
        return Ok(0);
    }
    if let Some(size) = media_size(&item.media).filter(|&size| size > ctx.max_media_bytes) {
        bail!("media is {size} bytes, above INGEST_MAX_MEDIA_BYTES={}", ctx.max_media_bytes);
    }

    // Temp dir is removed on drop, whatever happens below.
    let dir = tempfile::tempdir()?;
    let path = dir.path().join("media");
    ctx.client.download_media(&item.media, &path).await.context("downloading media")?;

    let origin = item.origin(&ctx.collection);
    Ok(ctx.indexer.index_file(&origin, item.class, &path, &ctx.video).await?.len())
}

fn media_size(media: &Media) -> Option<usize> {
    match media {
        Media::Photo(photo) => photo.size(),
        Media::Document(doc) => doc.size(),
        _ => None,
    }
}
