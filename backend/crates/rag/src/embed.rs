//! Text embeddings from the local Ollama.

use anyhow::{anyhow, Context, Result};
use serde::Deserialize;

/// The model must be an embedding model; the default is the small multilingual
/// one commonly pulled for this purpose.
pub const DEFAULT_MODEL: &str = "nomic-embed-text";

#[derive(Deserialize)]
struct EmbedResponse {
    #[serde(default)]
    embeddings: Vec<Vec<f32>>,
}

/// Turns the raw `/api/embed` body into the vectors, or explains what was wrong.
pub fn parse_embeddings(body: &[u8]) -> Result<Vec<Vec<f32>>> {
    let response: EmbedResponse =
        serde_json::from_slice(body).context("decoding the embedding response")?;
    if response.embeddings.is_empty() {
        return Err(anyhow!("the embedding model returned no vectors"));
    }
    if response.embeddings.iter().any(|vector| vector.is_empty()) {
        return Err(anyhow!("the embedding model returned an empty vector"));
    }
    Ok(response.embeddings)
}

/// Embeds a batch of texts, keeping their order.
pub async fn embed(
    client: &reqwest::Client,
    url: &str,
    model: &str,
    texts: &[String],
) -> Result<Vec<Vec<f32>>> {
    if texts.is_empty() {
        return Ok(Vec::new());
    }
    let body = serde_json::json!({ "model": model, "input": texts });
    let response = client
        .post(format!("{}/api/embed", url.trim_end_matches('/')))
        .json(&body)
        .send()
        .await
        .context("calling the embedding model")?;
    let status = response.status();
    let bytes = response.bytes().await.context("reading the embedding response")?;
    if !status.is_success() {
        return Err(anyhow!(
            "the embedding model answered {status}: {}",
            String::from_utf8_lossy(&bytes)
        ));
    }
    let vectors = parse_embeddings(&bytes)?;
    if vectors.len() != texts.len() {
        return Err(anyhow!(
            "the embedding model returned {} vectors for {} texts",
            vectors.len(),
            texts.len()
        ));
    }
    Ok(vectors)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_vectors_in_order() {
        let body = br#"{"model":"m","embeddings":[[0.1,0.2],[0.3,0.4]]}"#;
        let vectors = parse_embeddings(body).unwrap();
        assert_eq!(vectors, vec![vec![0.1, 0.2], vec![0.3, 0.4]]);
    }

    #[test]
    fn rejects_missing_or_empty_vectors() {
        assert!(parse_embeddings(br#"{"embeddings":[]}"#).is_err());
        assert!(parse_embeddings(br#"{"embeddings":[[]]}"#).is_err());
        assert!(parse_embeddings(b"not json").is_err());
    }
}
