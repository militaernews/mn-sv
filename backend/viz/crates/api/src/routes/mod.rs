pub mod collections;
pub mod health;
pub mod history;
pub mod ingest;
pub mod search;
pub mod thumbs;

use axum::extract::Multipart;
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use viz_core::types::{Link, SearchHit};
use viz_core::{collection, db, hash, storage};

use crate::error::ApiError;
use crate::state::AppState;

/// Upper bound on hits returned by any search.
pub const MAX_RESULTS: usize = 50;
/// Candidates fetched from Qdrant per query vector.
pub const VECTOR_CANDIDATES: u64 = 20;
const MAX_DISTANCE_CAP: u32 = 16;

#[derive(Debug, Deserialize)]
pub struct HashParams {
    /// Hamming radius for the perceptual hash match (default 8, capped at 16).
    pub max_distance: Option<u32>,
    pub collection: Option<String>,
}

impl HashParams {
    pub fn max_distance(&self) -> u32 {
        self.max_distance.unwrap_or(hash::DEFAULT_MAX_DISTANCE).min(MAX_DISTANCE_CAP)
    }
}

#[derive(Debug, Deserialize)]
pub struct CollectionParams {
    pub collection: Option<String>,
}

/// The `?collection=` a search is limited to; absent or empty searches every collection.
pub fn collection_param(raw: Option<&str>) -> Result<Option<&str>, ApiError> {
    match raw.map(str::trim).filter(|name| !name.is_empty()) {
        None => Ok(None),
        Some(name) if collection::is_valid_name(name) => Ok(Some(name)),
        Some(_) => Err(ApiError::BadRequest("invalid collection".into())),
    }
}

/// Reads the multipart field named "file". The overall size is bounded by `DefaultBodyLimit`.
pub async fn read_file_field(mut multipart: Multipart) -> Result<Vec<u8>, ApiError> {
    while let Some(field) = multipart.next_field().await.map_err(multipart_error)? {
        if field.name() == Some("file") {
            let bytes = field.bytes().await.map_err(multipart_error)?;
            if bytes.is_empty() {
                return Err(ApiError::BadRequest("field \"file\" is empty".into()));
            }
            return Ok(bytes.to_vec());
        }
    }
    Err(ApiError::BadRequest("missing multipart field \"file\"".into()))
}

pub(crate) fn multipart_error(e: axum::extract::multipart::MultipartError) -> ApiError {
    if e.status() == axum::http::StatusCode::PAYLOAD_TOO_LARGE {
        ApiError::PayloadTooLarge
    } else {
        ApiError::BadRequest(format!("invalid multipart body: {}", e.body_text()))
    }
}

/// Keeps the best score per item, then orders by score (ties keep first-seen order).
#[derive(Default)]
pub struct Ranked {
    order: Vec<i64>,
    scores: HashMap<i64, f32>,
}

impl Ranked {
    pub fn add(&mut self, item_id: i64, score: f32) {
        match self.scores.get_mut(&item_id) {
            Some(best) => *best = best.max(score),
            None => {
                self.order.push(item_id);
                self.scores.insert(item_id, score);
            }
        }
    }

    pub fn is_empty(&self) -> bool {
        self.order.is_empty()
    }

    pub fn ids(&self) -> &[i64] {
        &self.order
    }

    /// Drops every item not in `keep`.
    pub fn retain(&mut self, keep: &HashSet<i64>) {
        self.order.retain(|id| keep.contains(id));
        self.scores.retain(|id, _| keep.contains(id));
    }

    pub fn into_sorted(self) -> Vec<(i64, f32)> {
        let mut ranked: Vec<(i64, f32)> = self.order.iter().map(|id| (*id, self.scores[id])).collect();
        ranked.sort_by(|a, b| b.1.total_cmp(&a.1));
        ranked.truncate(MAX_RESULTS);
        ranked
    }
}

/// Keeps only the items of `collection` (no-op without one).
pub async fn restrict(state: &AppState, ranked: &mut Ranked, collection: Option<&str>) -> Result<(), ApiError> {
    let Some(collection) = collection else { return Ok(()) };
    if ranked.is_empty() {
        return Ok(());
    }
    let keep: HashSet<i64> =
        db::items_in_collection(&state.pool, ranked.ids(), collection).await?.into_iter().collect();
    ranked.retain(&keep);
    Ok(())
}

/// Adds the Qdrant neighbours of `vector` to `ranked`, scored by cosine similarity.
pub async fn add_vector_hits(
    state: &AppState,
    vector: Vec<f32>,
    ranked: &mut Ranked,
    collection: Option<&str>,
) -> Result<(), ApiError> {
    let neighbours = state.vectors.search(vector, VECTOR_CANDIDATES, collection).await?;
    let ids: Vec<_> = neighbours.iter().map(|(id, _)| *id).collect();
    let item_ids = db::item_ids_by_embedding_ids(&state.pool, &ids).await?;
    for (embedding_id, score) in neighbours {
        // Vectors whose row was rolled back or deleted are simply skipped.
        if let Some(item_id) = item_ids.get(&embedding_id) {
            ranked.add(*item_id, score);
        }
    }
    Ok(())
}

pub async fn build_search_hits(state: &AppState, ranked: &[(i64, f32)]) -> Result<Vec<SearchHit>, ApiError> {
    let ids: Vec<i64> = ranked.iter().map(|(id, _)| *id).collect();
    let scores: HashMap<i64, f32> = ranked.iter().copied().collect();
    let rows = db::fetch_hits_by_item_ids(&state.pool, &ids).await?;
    Ok(rows
        .into_iter()
        .map(|(item, sightings)| SearchHit {
            item_id: item.id,
            thumb_url: storage::public_url(&state.public_base_url, &item.thumb_key),
            score: scores.get(&item.id).copied().unwrap_or_default(),
            // Sightings are oldest first, so these are the earliest posts on each side.
            origin: sightings.iter().find(|s| !s.is_backup_channel).map(Link::from),
            backup: sightings.iter().find(|s| s.is_backup_channel).map(Link::from),
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ranked_keeps_best_score_and_sorts() {
        let mut ranked = Ranked::default();
        ranked.add(1, 0.5);
        ranked.add(2, 0.9);
        ranked.add(1, 0.95);
        ranked.add(3, 0.9);
        assert_eq!(ranked.into_sorted(), vec![(1, 0.95), (2, 0.9), (3, 0.9)]);
    }

    #[test]
    fn ranked_retain_drops_other_items() {
        let mut ranked = Ranked::default();
        ranked.add(1, 0.5);
        ranked.add(2, 0.9);
        ranked.add(3, 0.7);
        ranked.retain(&HashSet::from([1, 3]));
        assert_eq!(ranked.ids(), &[1, 3]);
        assert_eq!(ranked.into_sorted(), vec![(3, 0.7), (1, 0.5)]);
    }

    #[test]
    fn max_distance_is_capped() {
        assert_eq!(HashParams { max_distance: None, collection: None }.max_distance(), hash::DEFAULT_MAX_DISTANCE);
        assert_eq!(HashParams { max_distance: Some(64), collection: None }.max_distance(), MAX_DISTANCE_CAP);
    }

    #[test]
    fn collection_param_is_optional_and_validated() {
        assert_eq!(collection_param(None).unwrap(), None);
        assert_eq!(collection_param(Some(" ")).unwrap(), None);
        assert_eq!(collection_param(Some("newsmix")).unwrap(), Some("newsmix"));
        assert!(collection_param(Some("News Mix")).is_err());
    }
}
