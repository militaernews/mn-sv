use axum::{Json, extract::State};
use serde::Serialize;
use std::sync::Arc;

use crate::{error::ApiError, state::AppState};

#[derive(Serialize)]
pub struct CollectionInfo {
    name: String,
    count: i64,
}

/// The current index is exposed under its legacy name for the collection selector.
pub async fn list_collections(
    State(state): State<Arc<AppState>>,
) -> Result<Json<Vec<CollectionInfo>>, ApiError> {
    let count = viz_core::db::media_count(&state.pool)
        .await
        .map_err(ApiError::internal)?;
    Ok(Json(vec![CollectionInfo {
        name: "memes".into(),
        count,
    }]))
}
