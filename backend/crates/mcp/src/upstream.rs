//! Calls to the services behind the tools: the data API (Newsmix, fwd) and litfass.

use reqwest::{Method, Url};
use serde_json::Value;

use crate::AppState;

/// `base` + `path` with `query` appended (empty values are left out).
pub fn url(base: &str, path: &str, query: &[(&str, String)]) -> Result<Url, String> {
    let mut url = Url::parse(&format!("{}{path}", base.trim_end_matches('/')))
        .map_err(|_| "The service URL is not configured correctly".to_string())?;
    {
        let mut pairs = url.query_pairs_mut();
        for (key, value) in query.iter().filter(|(_, value)| !value.is_empty()) {
            pairs.append_pair(key, value);
        }
    }
    if url.query() == Some("") {
        url.set_query(None);
    }
    Ok(url)
}

/// One data API request with the service key; the JSON body, or a message for the caller.
pub async fn data(state: &AppState, method: Method, path: &str, query: &[(&str, String)], body: Option<&Value>) -> Result<Value, String> {
    let url = url(&state.data_url, path, query)?;
    let mut request = state.api.request(method, url).bearer_auth(&state.data_key);
    if let Some(body) = body {
        request = request.json(body);
    }
    let response = request.send().await.map_err(|error| {
        tracing::warn!(%error, path, "data API unreachable");
        "The data service is unavailable. Try again shortly.".to_string()
    })?;
    let status = response.status();
    if !status.is_success() {
        tracing::warn!(%status, path, "data API request failed");
        return Err(format!("The data service answered with status {}.", status.as_u16()));
    }
    response.json().await.map_err(|_| "The data service sent an unreadable answer.".to_string())
}

pub async fn data_get(state: &AppState, path: &str, query: &[(&str, String)]) -> Result<Value, String> {
    data(state, Method::GET, path, query, None).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_urls_with_encoded_query() {
        let links = url("http://data:1/", "/fwd/links", &[("author", "mcp:5".into()), ("skip", String::new())]).unwrap();
        assert_eq!(links.as_str(), "http://data:1/fwd/links?author=mcp%3A5");
        let overview = url("http://data:1", "/newsmix/overview", &[]).unwrap();
        assert_eq!(overview.as_str(), "http://data:1/newsmix/overview");
        assert!(super::url("not a url", "/x", &[]).is_err());
    }
}
