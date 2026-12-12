//! Environment configuration for the RAG service.

use std::env;
use std::net::SocketAddr;

use anyhow::{Context, Result};

/// Everything the service reads from the environment, with the defaults the
/// quadlet relies on. Only the database is optional: without it, document
/// ingest still works and news ingest answers that it is not configured.
#[derive(Clone, Debug)]
pub struct Config {
    pub bind: SocketAddr,
    pub database_url: Option<String>,
    pub qdrant_url: String,
    pub qdrant_collection: String,
    pub ollama_url: String,
    pub embedding_model: String,
    /// When set, every request must carry `Authorization: Bearer <token>`.
    pub api_token: Option<String>,
    pub chunk_size: usize,
    pub chunk_overlap: usize,
}

impl Config {
    pub fn from_env() -> Result<Self> {
        let bind = env::var("RAG_BIND")
            .unwrap_or_else(|_| "0.0.0.0:8088".into())
            .parse()
            .context("RAG_BIND is not an address")?;
        let number = |name: &str, default: usize| -> Result<usize> {
            match env::var(name) {
                Ok(value) => value
                    .trim()
                    .parse()
                    .with_context(|| format!("{name} is not a number: {value}")),
                Err(_) => Ok(default),
            }
        };
        Ok(Self {
            bind,
            database_url: env::var("DATABASE_URL").ok().filter(|value| !value.is_empty()),
            qdrant_url: env::var("QDRANT_URL").unwrap_or_else(|_| "http://qdrant:6334".into()),
            qdrant_collection: env::var("QDRANT_COLLECTION")
                .unwrap_or_else(|_| "knowledge".into()),
            ollama_url: env::var("OLLAMA_URL").unwrap_or_else(|_| "http://ollama:11434".into()),
            embedding_model: env::var("EMBEDDING_MODEL")
                .unwrap_or_else(|_| crate::embed::DEFAULT_MODEL.into()),
            api_token: env::var("RAG_API_TOKEN").ok().filter(|value| !value.is_empty()),
            chunk_size: number("RAG_CHUNK_SIZE", 1200)?,
            chunk_overlap: number("RAG_CHUNK_OVERLAP", 200)?,
        })
    }
}
