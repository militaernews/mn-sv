//! File-backed per-user hourly limits. Admins and editors are unlimited.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};

use anyhow::Result;
use tokio::fs;
use tokio::sync::Mutex;

const WINDOW_MS: i64 = 3_600_000;

#[derive(Default)]
struct Entry { call: Vec<i64>, export: Vec<i64> }

pub struct Limits {
    file: PathBuf,
    state: Mutex<HashMap<String, Entry>>,
    /// Serializes the disk writes; the sequence numbers keep the newest
    /// snapshot when two writes overlap.
    writing: Mutex<()>,
    queued: AtomicU64,
    written: AtomicU64,
    pub call_limit: usize,
    pub export_limit: usize,
}

impl Limits {
    /// Read the persisted usage once; afterwards memory is the source of truth
    /// and every accepted call is written back.
    pub async fn from_env() -> Result<Self> {
        let file = PathBuf::from(mn_core::config::var_or("MCP_USAGE_FILE", ".mcp-usage.json"));
        let mut state = HashMap::new();
        if let Ok(text) = fs::read_to_string(&file).await {
            let values: serde_json::Value = serde_json::from_str(&text).unwrap_or_default();
            for (key, value) in values.as_object().cloned().unwrap_or_default() {
                state.insert(key, Entry { call: numbers(value.get("call")), export: numbers(value.get("export")) });
            }
        }
        Ok(Self {
            file,
            state: Mutex::new(state),
            writing: Mutex::new(()),
            queued: AtomicU64::new(0),
            written: AtomicU64::new(0),
            call_limit: mn_core::config::parse_or("MCP_MAX_CALLS", 60),
            export_limit: mn_core::config::parse_or("MCP_MAX_EXPORTS", 10),
        })
    }

    pub async fn take(&self, source: &str, uid: i64, kind: &str) -> bool {
        if source != "max" { return true; }
        let now = chrono::Utc::now().timestamp_millis();
        let cutoff = now - WINDOW_MS;
        let mut state = self.state.lock().await;
        // Every caller's old calls go, and callers left without any are dropped:
        // the map and the file only hold the last hour.
        prune(&mut state, cutoff);
        let entry = state.entry(uid.to_string()).or_default();
        let limit = if kind == "export" { self.export_limit } else { self.call_limit };
        let list = if kind == "export" { &mut entry.export } else { &mut entry.call };
        if list.len() >= limit { return false; }
        list.push(now);
        // The snapshot is taken under the lock, the disk write is not: a slow
        // file must not stall every other caller. The sequence numbers make
        // sure an older snapshot never overwrites a newer one.
        let seq = self.queued.fetch_add(1, Ordering::Relaxed) + 1;
        let bytes = serde_json::to_vec(&snapshot(&state)).unwrap_or_default();
        drop(state);
        let _writing = self.writing.lock().await;
        if seq > self.written.load(Ordering::Relaxed) {
            match fs::write(&self.file, bytes).await {
                Ok(()) => self.written.store(seq, Ordering::Relaxed),
                Err(error) => tracing::warn!(%error, "could not persist MCP usage"),
            }
        }
        true
    }

    pub async fn usage(&self, source: &str, uid: i64) -> (usize, usize, String, String) {
        if source != "max" {
            return (0, 0, "unlimited".into(), "unlimited".into());
        }
        let cutoff = chrono::Utc::now().timestamp_millis() - WINDOW_MS;
        let state = self.state.lock().await;
        let entry = state.get(&uid.to_string());
        let calls = entry.map(|e| e.call.iter().filter(|t| **t > cutoff).count()).unwrap_or(0);
        let exports = entry.map(|e| e.export.iter().filter(|t| **t > cutoff).count()).unwrap_or(0);
        (calls, exports, self.call_limit.to_string(), self.export_limit.to_string())
    }
}

/// Drops timestamps at or before `cutoff`, and callers with none left.
fn prune(state: &mut HashMap<String, Entry>, cutoff: i64) {
    state.retain(|_, entry| {
        entry.call.retain(|time| *time > cutoff);
        entry.export.retain(|time| *time > cutoff);
        !entry.call.is_empty() || !entry.export.is_empty()
    });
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prune_drops_old_calls_and_idle_callers() {
        let mut state = HashMap::new();
        state.insert("1".to_string(), Entry { call: vec![10, 50], export: vec![5] });
        state.insert("2".to_string(), Entry { call: vec![10], export: vec![] });
        prune(&mut state, 20);
        assert_eq!(state.len(), 1);
        assert_eq!(state["1"].call, vec![50]);
        assert!(state["1"].export.is_empty());
    }
}
