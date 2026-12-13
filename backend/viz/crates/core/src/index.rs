//! The source-independent half of ingest: turns a photo or video into searchable items and
//! records where it was posted. Used by the Telegram ingest binary and by the API's ingest
//! endpoint, so both deduplicate and store media the same way.

use anyhow::{Context, Result};
use chrono::{DateTime, Utc};
use sqlx::PgPool;
use std::collections::BTreeSet;
use std::path::Path;
use std::sync::Arc;
use uuid::Uuid;

use crate::embed::ClipVisionEmbedder;
use crate::ocr::Ocr;
use crate::storage::{ThumbStore, encode_thumbnail};
use crate::types::{MediaKind, NewMediaItem, NewSighting};
use crate::vector::VectorIndex;
use crate::{db, ffmpeg, hash, media};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MediaClass {
    Photo,
    Video,
}

impl MediaClass {
    /// Judged by magic bytes only, like the search routes.
    pub fn sniff(bytes: &[u8]) -> Option<Self> {
        if media::is_image(bytes) {
            Some(Self::Photo)
        } else if media::is_video(bytes) {
            Some(Self::Video)
        } else {
            None
        }
    }
}

/// The post a piece of media was seen in.
#[derive(Debug, Clone, PartialEq)]
pub struct Origin {
    pub channel_id: i64,
    pub channel_username: Option<String>,
    pub message_id: i64,
    pub posted_at: DateTime<Utc>,
    /// The post is in a backup channel (it then fills the result's `backup` link).
    pub is_backup: bool,
    pub caption: Option<String>,
    pub collection: String,
    /// A copy of the post in a backup channel, `(channel_id, message_id)`, recorded as a
    /// second sighting of the same media.
    pub backup_copy: Option<(i64, i64)>,
}

impl Origin {
    /// The sightings of one item in this post (and in its backup copy).
    pub fn sightings(&self, media_item_id: i64) -> Vec<NewSighting> {
        let mut sightings = vec![NewSighting {
            media_item_id,
            channel_id: self.channel_id,
            channel_username: self.channel_username.clone(),
            message_id: self.message_id,
            is_backup_channel: self.is_backup,
            posted_at: self.posted_at,
            collection: self.collection.clone(),
        }];
        if let Some((channel_id, message_id)) = self.backup_copy {
            sightings.push(NewSighting {
                media_item_id,
                channel_id,
                channel_username: None,
                message_id,
                is_backup_channel: true,
                posted_at: self.posted_at,
                collection: self.collection.clone(),
            });
        }
        sightings
    }
}

/// ffmpeg settings for videos.
#[derive(Debug, Clone)]
pub struct VideoSettings {
    pub ffmpeg_bin: String,
    pub frame_timeout_secs: u64,
    pub max_frames: usize,
}

/// One photo or frame after indexing.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Indexed {
    pub item_id: i64,
    pub dhash: i64,
    /// A new item was created; `false` when an item with the same hash already existed.
    pub new: bool,
}

pub struct Indexer {
    pub pool: PgPool,
    pub vision: Arc<ClipVisionEmbedder>,
    pub vectors: VectorIndex,
    pub thumbs: ThumbStore,
    pub ocr: Ocr,
}

impl Indexer {
    /// The existing item of a photo with the same perceptual hash, without embedding anything.
    pub async fn known_photo(&self, bytes: Vec<u8>) -> Result<Option<i64>> {
        let dhash = tokio::task::spawn_blocking(move || -> Result<_> { Ok(hash::dhash(&media::decode_image(&bytes)?)) })
            .await??;
        db::find_item_by_dhash(&self.pool, dhash, None).await
    }

    /// Indexes a photo or every scene frame of a video stored at `path` and records the post
    /// it was seen in. Returns one entry per photo or frame.
    pub async fn index_file(
        &self,
        origin: &Origin,
        class: MediaClass,
        path: &Path,
        video: &VideoSettings,
    ) -> Result<Vec<Indexed>> {
        let visuals: Vec<(Option<i64>, Vec<u8>)> = match class {
            MediaClass::Video => {
                ffmpeg::extract_scene_frames(&video.ffmpeg_bin, path, video.frame_timeout_secs, video.max_frames)
                    .await?
                    .into_iter()
                    .map(|(offset_ms, png)| (Some(offset_ms as i64), png))
                    .collect()
            }
            MediaClass::Photo => vec![(None, tokio::fs::read(path).await.context("reading the photo")?)],
        };

        let mut indexed = Vec::with_capacity(visuals.len());
        for (frame_offset_ms, bytes) in visuals {
            indexed.push(self.index_visual(origin.caption.clone(), frame_offset_ms, bytes, &origin.collection).await?);
        }
        let sightings: Vec<NewSighting> = indexed.iter().flat_map(|item| origin.sightings(item.item_id)).collect();
        // New items got their collection with the vector already.
        let fresh: BTreeSet<i64> = indexed.iter().filter(|item| item.new).map(|item| item.item_id).collect();
        self.write_sightings(&sightings, &fresh).await?;
        Ok(indexed)
    }

    /// Writes sightings and keeps the vector payload of every item that joins a collection
    /// in step, so filtered CLIP searches find it there.
    pub async fn record_sightings(&self, sightings: &[NewSighting]) -> Result<()> {
        self.write_sightings(sightings, &BTreeSet::new()).await
    }

    async fn write_sightings(&self, sightings: &[NewSighting], fresh: &BTreeSet<i64>) -> Result<()> {
        let mut joining = BTreeSet::new();
        for s in sightings {
            if !fresh.contains(&s.media_item_id)
                && !joining.contains(&s.media_item_id)
                && db::items_in_collection(&self.pool, &[s.media_item_id], &s.collection).await?.is_empty()
            {
                joining.insert(s.media_item_id);
            }
        }
        db::insert_sightings(&self.pool, sightings).await?;
        for item_id in joining {
            let (embedding_id, collections) = db::item_collections(&self.pool, item_id).await?;
            self.vectors.set_collections(embedding_id, &collections).await?;
        }
        Ok(())
    }

    /// Hash, dedup-check, embed, thumbnail and persist one photo or frame.
    pub async fn index_visual(
        &self,
        caption: Option<String>,
        frame_offset_ms: Option<i64>,
        bytes: Vec<u8>,
        collection: &str,
    ) -> Result<Indexed> {
        let (bytes, img, dhash) = tokio::task::spawn_blocking(move || -> Result<_> {
            let img = media::decode_image(&bytes)?;
            let dhash = hash::dhash(&img);
            Ok((bytes, img, dhash))
        })
        .await??;

        if let Some(existing) = db::find_item_by_dhash(&self.pool, dhash, frame_offset_ms).await? {
            return Ok(Indexed { item_id: existing, dhash, new: false });
        }

        let vision = Arc::clone(&self.vision);
        let (embedding, thumbnail) =
            tokio::task::spawn_blocking(move || -> Result<_> { Ok((vision.embed(&img)?, encode_thumbnail(&img)?)) })
                .await??;

        let ocr_text = match self.ocr.recognize(&bytes).await {
            Ok(text) => text,
            Err(e) => {
                tracing::debug!(error = %e, "OCR failed; continuing without text");
                None
            }
        };

        let new_item = NewMediaItem {
            dhash,
            embedding_id: Uuid::new_v4(),
            thumb_key: ThumbStore::key_for_hash(dhash),
            caption,
            ocr_text,
            media_kind: if frame_offset_ms.is_some() { MediaKind::VideoFrame } else { MediaKind::Photo },
            frame_offset_ms,
        };

        // The row only becomes visible once the vector and thumbnail exist.
        let mut tx = self.pool.begin().await?;
        match db::insert_media_item(&mut tx, &new_item).await? {
            Some(id) => {
                self.vectors.upsert(new_item.embedding_id, embedding, dhash, &[collection.to_string()]).await?;
                self.thumbs.upload(&new_item.thumb_key, thumbnail).await?;
                tx.commit().await?;
                Ok(Indexed { item_id: id, dhash, new: true })
            }
            None => {
                tx.rollback().await?;
                let existing = db::find_item_by_dhash(&self.pool, dhash, frame_offset_ms)
                    .await?
                    .context("media item disappeared after a dedup conflict")?;
                Ok(Indexed { item_id: existing, dhash, new: false })
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn origin(backup_copy: Option<(i64, i64)>) -> Origin {
        Origin {
            channel_id: -1001,
            channel_username: Some("chan".into()),
            message_id: 7,
            posted_at: DateTime::from_timestamp(1_700_000_000, 0).unwrap(),
            is_backup: false,
            caption: None,
            collection: "newsmix".into(),
            backup_copy,
        }
    }

    #[test]
    fn sightings_cover_the_post_and_its_backup_copy() {
        let plain = origin(None).sightings(5);
        assert_eq!(plain.len(), 1);
        assert_eq!((plain[0].channel_id, plain[0].message_id, plain[0].is_backup_channel), (-1001, 7, false));
        assert_eq!(plain[0].collection, "newsmix");

        let with_copy = origin(Some((-1002, 99))).sightings(5);
        assert_eq!(with_copy.len(), 2);
        assert_eq!((with_copy[1].channel_id, with_copy[1].message_id), (-1002, 99));
        assert!(with_copy[1].is_backup_channel);
        assert_eq!(with_copy[1].media_item_id, 5);
        assert_eq!(with_copy[1].posted_at, with_copy[0].posted_at);
    }

    #[test]
    fn sniffs_media_class() {
        assert_eq!(MediaClass::sniff(b"\xFF\xD8\xFF\xE0rest"), Some(MediaClass::Photo));
        assert_eq!(MediaClass::sniff(b"\0\0\0\x20ftypisom\0\0\x02\0"), Some(MediaClass::Video));
        assert_eq!(MediaClass::sniff(b"%PDF-1.7"), None);
    }
}
