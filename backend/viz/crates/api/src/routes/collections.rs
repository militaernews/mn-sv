use axum::{Json, extract::State};
use serde::Serialize;
use std::sync::Arc;

use crate::{error::ApiError, state::AppState};

#[derive(Serialize)]
pub struct CollectionInfo {
    name: String,
    count: i64,
}

/// Every collection with its number of media items; "memes" is always listed.
pub async fn list_collections(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<CollectionInfo>>, ApiError> {
    let counts = viz_core::db::collection_counts(&state.pool)
        .await
        .map_err(ApiError::internal)?;
    Ok(Json(
        counts
            .into_iter()
            .map(|(name, count)| CollectionInfo { name, count })
            .collect(),
    ))
}
