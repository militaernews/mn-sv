use anyhow::{Context, Result};
use qdrant_client::Qdrant;
use qdrant_client::qdrant::point_id::PointIdOptions;
use qdrant_client::qdrant::value::Kind;
use qdrant_client::qdrant::{
    Condition, CreateCollectionBuilder, CreateFieldIndexCollectionBuilder, Distance, FieldType, Filter, ListValue,
    PointStruct, PointsIdsList, QueryPointsBuilder, SetPayloadPointsBuilder, UpsertPointsBuilder, Value,
    VectorParamsBuilder,
};
use uuid::Uuid;

use crate::collection::DEFAULT_COLLECTION;

/// Payload key holding the collections of a point's item. Points written before collections
/// existed have no such key and count as [`DEFAULT_COLLECTION`].
const COLLECTIONS_KEY: &str = "collections";

/// CLIP embeddings in Qdrant. Point ids are `media_items.embedding_id`, so results are
/// joined back to Postgres by that UUID.
pub struct VectorIndex {
    client: Qdrant,
    collection: String,
}

fn string_list(values: &[String]) -> Value {
    Value {
        kind: Some(Kind::ListValue(ListValue {
            values: values.iter().map(|v| Value { kind: Some(Kind::StringValue(v.clone())) }).collect(),
        })),
    }
}

/// Points of one viz collection; the default one also includes points without the key.
pub fn collection_filter(collection: &str) -> Filter {
    let member = Condition::matches(COLLECTIONS_KEY, collection.to_string());
    if collection == DEFAULT_COLLECTION {
        Filter::should([member, Condition::is_empty(COLLECTIONS_KEY)])
    } else {
        Filter::must([member])
    }
}

impl VectorIndex {
    pub fn connect(url: &str, collection: &str) -> Result<Self> {
        let client = Qdrant::from_url(url).build().context("building Qdrant client")?;
        Ok(Self { client, collection: collection.to_string() })
    }

    pub async fn ensure_collection(&self, dim: usize) -> Result<()> {
        if !self.client.collection_exists(&self.collection).await? {
            self.client
                .create_collection(
                    CreateCollectionBuilder::new(&self.collection)
                        .vectors_config(VectorParamsBuilder::new(dim as u64, Distance::Cosine)),
                )
                .await
                .with_context(|| format!("creating Qdrant collection {}", self.collection))?;
            tracing::info!(collection = %self.collection, dim, "created Qdrant collection");
        }
        // Filtered searches work without it, the index only makes them faster.
        let index = CreateFieldIndexCollectionBuilder::new(&self.collection, COLLECTIONS_KEY, FieldType::Keyword);
        if let Err(e) = self.client.create_field_index(index).await {
            tracing::warn!(error = %e, "creating the collections payload index failed");
        }
        Ok(())
    }

    pub async fn upsert(&self, embedding_id: Uuid, vector: Vec<f32>, dhash: i64, collections: &[String]) -> Result<()> {
        let payload = qdrant_client::Payload::from([
            ("dhash", Value::from(dhash)),
            (COLLECTIONS_KEY, string_list(collections)),
        ]);
        let point = PointStruct::new(embedding_id.to_string(), vector, payload);
        self.client.upsert_points(UpsertPointsBuilder::new(&self.collection, vec![point]).wait(true)).await?;
        Ok(())
    }

    /// Replaces the collections of an existing point.
    pub async fn set_collections(&self, embedding_id: Uuid, collections: &[String]) -> Result<()> {
        let payload = qdrant_client::Payload::from([(COLLECTIONS_KEY, string_list(collections))]);
        self.client
            .set_payload(
                SetPayloadPointsBuilder::new(&self.collection, payload)
                    .points_selector(PointsIdsList::from(vec![embedding_id.to_string()]))
                    .wait(true),
            )
            .await?;
        Ok(())
    }

    /// Returns `(embedding_id, cosine similarity)`, best first, optionally within one viz collection.
    pub async fn search(&self, vector: Vec<f32>, limit: u64, collection: Option<&str>) -> Result<Vec<(Uuid, f32)>> {
        let mut query = QueryPointsBuilder::new(&self.collection).query(vector).limit(limit);
        if let Some(collection) = collection {
            query = query.filter(collection_filter(collection));
        }
        let response = self.client.query(query).await?;
        Ok(response
            .result
            .into_iter()
            .filter_map(|point| match point.id?.point_id_options? {
                PointIdOptions::Uuid(id) => Some((Uuid::parse_str(&id).ok()?, point.score)),
                PointIdOptions::Num(_) => None,
            })
            .collect())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_collection_also_matches_points_without_collections() {
        let memes = collection_filter(DEFAULT_COLLECTION);
        assert_eq!(memes.should.len(), 2);
        assert!(memes.must.is_empty());
        let newsmix = collection_filter("newsmix");
        assert_eq!(newsmix.must.len(), 1);
        assert!(newsmix.should.is_empty());
    }
}
