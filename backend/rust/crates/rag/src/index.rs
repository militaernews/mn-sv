//! The Qdrant knowledge collection: payload shape, point ids and queries.

use anyhow::{Context, Result};
use qdrant_client::qdrant::{
    Condition, CreateCollectionBuilder, Distance, Filter, PointStruct, QueryPointsBuilder,
    UpsertPointsBuilder, VectorParamsBuilder,
};
use qdrant_client::{Payload, Qdrant};
use serde_json::{json, Value};
use uuid::Uuid;

/// Where a chunk came from.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Origin {
    /// A post text, so a hit can be traced back to its channel and message.
    News { channel_id: i64, message_id: i64, posted_at: i64, language: Option<String> },
    /// A document: a title and, when it has one, a link.
    Document { title: String, url: Option<String> },
}

impl Origin {
    /// The part of a point id that is stable across re-ingests: the source
    /// location. The chunk index completes it in [`point_id`].
    fn key(&self) -> String {
        match self {
            Origin::News { channel_id, message_id, .. } => format!("news:{channel_id}:{message_id}"),
            Origin::Document { title, .. } => format!("doc:{title}"),
        }
    }
}

/// A stable id for one chunk: the same source chunk always maps to the same
/// point, so re-ingesting unchanged content overwrites instead of duplicating.
pub fn point_id(origin: &Origin, chunk_index: usize) -> Uuid {
    Uuid::new_v5(&Uuid::NAMESPACE_OID, format!("{}:{chunk_index}", origin.key()).as_bytes())
}

/// One embedded chunk, ready for Qdrant.
#[derive(Clone, Debug)]
pub struct KnowledgePoint {
    pub origin: Origin,
    pub chunk_index: usize,
    pub text: String,
    pub content_hash: String,
    pub vector: Vec<f32>,
}

impl KnowledgePoint {
    pub fn id(&self) -> Uuid {
        point_id(&self.origin, self.chunk_index)
    }

    fn payload(&self) -> Payload {
        let mut body = json!({
            "text": self.text,
            "chunk_index": self.chunk_index as i64,
            "content_hash": self.content_hash,
        });
        let map = body.as_object_mut().expect("an object");
        match &self.origin {
            Origin::News { channel_id, message_id, posted_at, language } => {
                map.insert("source".into(), json!("news"));
                map.insert("channel_id".into(), json!(channel_id));
                map.insert("message_id".into(), json!(message_id));
                map.insert("posted_at".into(), json!(posted_at));
                if let Some(language) = language {
                    map.insert("language".into(), json!(language));
                }
            }
            Origin::Document { title, url } => {
                map.insert("source".into(), json!("document"));
                map.insert("title".into(), json!(title));
                if let Some(url) = url {
                    map.insert("url".into(), json!(url));
                }
            }
        }
        // qdrant's Value mirrors JSON, so every field carries over as-is.
        let mut payload = Payload::new();
        for (key, value) in map.iter() {
            payload.insert(key.clone(), value.clone());
        }
        payload
    }
}

/// A search hit: its similarity and its full payload.
#[derive(Clone, Debug)]
pub struct Hit {
    pub score: f32,
    pub payload: Value,
}

/// What a search is restricted to.
#[derive(Clone, Debug, Default)]
pub struct SearchFilter {
    pub source: Option<String>,
    pub channel_id: Option<i64>,
    pub language: Option<String>,
}

impl SearchFilter {
    /// The Qdrant filter, or none when nothing is restricted.
    pub fn build(&self) -> Option<Filter> {
        let mut conditions = Vec::new();
        if let Some(source) = &self.source {
            conditions.push(Condition::matches("source", source.clone()));
        }
        if let Some(channel_id) = self.channel_id {
            conditions.push(Condition::matches("channel_id", channel_id));
        }
        if let Some(language) = &self.language {
            conditions.push(Condition::matches("language", language.clone()));
        }
        (!conditions.is_empty()).then(|| Filter::must(conditions))
    }
}

/// The Qdrant side of the RAG: one collection of embedded chunks.
pub struct KnowledgeIndex {
    client: Qdrant,
    collection: String,
}

impl KnowledgeIndex {
    pub fn connect(url: &str, collection: &str) -> Result<Self> {
        let client = Qdrant::from_url(url).build().context("building the Qdrant client")?;
        Ok(Self { client, collection: collection.to_string() })
    }

    pub fn collection(&self) -> &str {
        &self.collection
    }

    pub async fn exists(&self) -> Result<bool> {
        Ok(self.client.collection_exists(&self.collection).await?)
    }

    /// Creates the collection on first use; the dimension comes from the model.
    pub async fn ensure_collection(&self, dim: usize) -> Result<()> {
        if self.exists().await? {
            return Ok(());
        }
        self.client
            .create_collection(
                CreateCollectionBuilder::new(&self.collection)
                    .vectors_config(VectorParamsBuilder::new(dim as u64, Distance::Cosine)),
            )
            .await
            .with_context(|| format!("creating the Qdrant collection {}", self.collection))?;
        tracing::info!(collection = %self.collection, dim, "created the knowledge collection");
        Ok(())
    }

    /// Writes points, overwriting any with the same id.
    pub async fn upsert(&self, points: Vec<KnowledgePoint>) -> Result<usize> {
        let written = points.len();
        let points: Vec<PointStruct> = points
            .into_iter()
            .map(|point| {
                PointStruct::new(point.id().to_string(), point.vector.clone(), point.payload())
            })
            .collect();
        self.client
            .upsert_points(UpsertPointsBuilder::new(&self.collection, points).wait(true))
            .await
            .context("writing the knowledge points")?;
        Ok(written)
    }

    /// The nearest chunks to `vector`, best first.
    pub async fn search(
        &self,
        vector: Vec<f32>,
        limit: u64,
        filter: Option<Filter>,
    ) -> Result<Vec<Hit>> {
        let mut query = QueryPointsBuilder::new(&self.collection)
            .query(vector)
            .limit(limit)
            .with_payload(true);
        if let Some(filter) = filter {
            query = query.filter(filter);
        }
        let response = self.client.query(query).await.context("searching the knowledge base")?;
        Ok(response
            .result
            .into_iter()
            .map(|point| Hit {
                score: point.score,
                payload: Payload::from(point.payload).into(),
            })
            .collect())
    }

    pub async fn count(&self) -> Result<u64> {
        let info = self.client.collection_info(&self.collection).await?;
        Ok(info.result.map(|result| result.points_count.unwrap_or_default()).unwrap_or_default())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn news() -> Origin {
        Origin::News { channel_id: -100, message_id: 7, posted_at: 1_790_000_000, language: None }
    }

    #[test]
    fn point_ids_are_stable_per_chunk() {
        assert_eq!(point_id(&news(), 0), point_id(&news(), 0));
        assert_ne!(point_id(&news(), 0), point_id(&news(), 1));
        let other = Origin::News { channel_id: -100, message_id: 8, posted_at: 0, language: None };
        assert_ne!(point_id(&news(), 0), point_id(&other, 0));
    }

    #[test]
    fn filters_only_hold_what_was_restricted() {
        assert!(SearchFilter::default().build().is_none());
        let filter = SearchFilter { source: Some("news".into()), channel_id: Some(42), language: None };
        let built = filter.build().unwrap();
        assert_eq!(built.must.len(), 2);
    }

    #[test]
    fn payloads_carry_their_origin() {
        let point = KnowledgePoint {
            origin: news(),
            chunk_index: 2,
            text: "hello".into(),
            content_hash: "abc".into(),
            vector: vec![0.1, 0.2],
        };
        let payload: Value = Payload::from(point.payload()).into();
        assert_eq!(payload["source"], "news");
        assert_eq!(payload["channel_id"], -100);
        assert_eq!(payload["chunk_index"], 2);
        assert_eq!(payload["text"], "hello");
    }
}
