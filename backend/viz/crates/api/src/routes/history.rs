use axum::Json;
use axum::extract::{Path, State};
use std::sync::Arc;
use viz_core::db;
use viz_core::types::Sighting;

use crate::error::ApiError;
use crate::state::AppState;

/// All channels that posted the same media, oldest first: the origin and its reposts.
pub async fn history(
    State(state): State<Arc<AppState>>,
    Path(id): Path<i64>,
) -> Result<Json<Vec<Sighting>>, ApiError> {
    Ok(Json(db::fetch_sightings_by_item_id(&state.pool, id).await?))
}
