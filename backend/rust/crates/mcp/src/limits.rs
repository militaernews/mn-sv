//! File-backed per-user hourly limits. Admins and editors are unlimited.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;

use anyhow::Result;
use tokio::fs;
use tokio::sync::Mutex;

const WINDOW_MS: i64 = 3_600_000;

#[derive(Default)]
struct Entry { call: Vec<i64>, export: Vec<i64> }

pub struct Limits {
    file: PathBuf,
    state: Mutex<HashMap<String, Entry>>,
    pub call_limit: usize,
    pub export_limit: usize,
}

impl Limits {
    pub fn from_env() -> Result<Self> {
        let file = std::env::var("MCP_USAGE_FILE").unwrap_or_else(|_| ".mcp-usage.json".into());
        Ok(Self {
            file: PathBuf::from(file),
            state: Mutex::new(HashMap::new()),
            call_limit: std::env::var("MCP_MAX_CALLS").ok().and_then(|v| v.parse().ok()).unwrap_or(60),
            export_limit: std::env::var("MCP_MAX_EXPORTS").ok().and_then(|v| v.parse().ok()).unwrap_or(10),
        })
    }

    async fn load(&self) {
        let Ok(text) = fs::read_to_string(&self.file).await else { return };
        let Ok(values) = serde_json::from_str::<serde_json::Value>(&text) else { return };
        let mut state = self.state.lock().await;
        for (key, value) in values.as_object().cloned().unwrap_or_default() {
            let entry = Entry {
                call: numbers(value.get("call")),
                export: numbers(value.get("export")),
            };
            state.insert(key, entry);
        }
    }

    pub async fn take(&self, source: &str, uid: i64, kind: &str) -> bool {
        if source != "max" { return true; }
        self.load().await;
        let now = chrono::Utc::now().timestamp_millis();
        let cutoff = now - WINDOW_MS;
        let mut state = self.state.lock().await;
        let entry = state.entry(uid.to_string()).or_default();
        entry.call.retain(|time| *time > cutoff);
        entry.export.retain(|time| *time > cutoff);
        let limit = if kind == "export" { self.export_limit } else { self.call_limit };
        let list = if kind == "export" { &mut entry.export } else { &mut entry.call };
        if list.len() >= limit { return false; }
        list.push(now);
        let snapshot = snapshot(&state);
        drop(state);
        if let Err(error) = fs::write(&self.file, serde_json::to_vec(&snapshot).unwrap_or_default()).await {
            tracing::warn!(%error, "could not persist MCP usage");
        }
        true
    }

    pub async fn usage(&self, source: &str, uid: i64) -> (usize, usize, String, String) {
        if source != "max" {
            return (0, 0, "unlimited".into(), "unlimited".into());
        }
        self.load().await;
        let cutoff = chrono::Utc::now().timestamp_millis() - WINDOW_MS;
        let state = self.state.lock().await;
        let entry = state.get(&uid.to_string());
        let calls = entry.map(|e| e.call.iter().filter(|t| **t > cutoff).count()).unwrap_or(0);
        let exports = entry.map(|e| e.export.iter().filter(|t| **t > cutoff).count()).unwrap_or(0);
        (calls, exports, self.call_limit.to_string(), self.export_limit.to_string())
    }
}

fn numbers(value: Option<&serde_json::Value>) -> Vec<i64> {
    value.and_then(serde_json::Value::as_array).cloned().unwrap_or_default()
        .into_iter().filter_map(|v| v.as_i64()).collect()
}

fn snapshot(state: &HashMap<String, Entry>) -> serde_json::Value {
    let mut map = serde_json::Map::new();
    for (key, entry) in state {
        map.insert(key.clone(), serde_json::json!({"call": entry.call, "export": entry.export}));
    }
    serde_json::Value::Object(map)
}
