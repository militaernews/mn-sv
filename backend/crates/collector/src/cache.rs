//! A small time-limited cache for the slow lookups of the message pipeline
//! (source rows, promo patterns, destination footers), ported from the Python
//! processor's `DBCache`. Callers refetch on a miss; a stale value is never
//! served as fresh.

use std::collections::HashMap;
use std::time::{Duration, Instant};

/// Per-key values kept for a while, e.g. one channel's promo patterns.
pub struct TtlCache<T> {
    ttl: Duration,
    rows: HashMap<i64, (Instant, T)>,
}

impl<T> TtlCache<T> {
    pub fn new(ttl: Duration) -> Self {
        Self {
            ttl,
            rows: HashMap::new(),
        }
    }

    /// The value for `key`, if it was stored less than the TTL ago.
    pub fn get(&self, key: i64, now: Instant) -> Option<&T> {
        let (at, value) = self.rows.get(&key)?;
        (now.duration_since(*at) < self.ttl).then_some(value)
    }

    /// Store (or refresh) one value.
    pub fn put(&mut self, key: i64, value: T, now: Instant) {
        self.rows.insert(key, (now, value));
    }

    #[cfg(test)]
    pub fn invalidate(&mut self, key: i64) {
        self.rows.remove(&key);
    }

    /// Drop expired rows; returns how many were removed.
    #[cfg(test)]
    pub fn prune(&mut self, now: Instant) -> usize {
        let before = self.rows.len();
        self.rows
            .retain(|_, (at, _)| now.duration_since(*at) < self.ttl);
        before - self.rows.len()
    }

    #[cfg(test)]
    pub fn len(&self) -> usize {
        self.rows.len()
    }

    #[cfg(test)]
    pub fn is_empty(&self) -> bool {
        self.rows.is_empty()
    }
}

/// A channel's facts as the pipeline needs them.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SourceInfo {
    pub channel_id: i64,
    pub display_name: String,
    pub destination: Option<i64>,
    pub is_active: bool,
    pub is_spread: bool,
    /// Stored region value: flags or ISO codes.
    pub bias: Option<String>,
    pub username: Option<String>,
    pub invite: Option<String>,
    pub detail_id: Option<i64>,
}

/// The pipeline's cached lookups. Each loads on a miss through the caller's
/// function, so the database is only asked once per TTL.
pub struct Lookups {
    pub sources: TtlCache<SourceInfo>,
    pub patterns: TtlCache<Vec<String>>,
    pub footers: TtlCache<String>,
}

impl Lookups {
    pub fn new(ttl: Duration) -> Self {
        Self {
            sources: TtlCache::new(ttl),
            patterns: TtlCache::new(ttl),
            footers: TtlCache::new(ttl),
        }
    }

    /// A channel's facts, loaded by `load` when the cache has none.
    pub fn source(
        &mut self,
        id: i64,
        now: Instant,
        load: impl FnOnce() -> Option<SourceInfo>,
    ) -> Option<SourceInfo> {
        if let Some(value) = self.sources.get(id, now) {
            return Some(value.clone());
        }
        let value = load()?;
        self.sources.put(id, value.clone(), now);
        Some(value)
    }

    /// A channel's promo patterns; an empty list is cached like any other.
    pub fn patterns_of(
        &mut self,
        id: i64,
        now: Instant,
        load: impl FnOnce() -> Vec<String>,
    ) -> Vec<String> {
        if let Some(value) = self.patterns.get(id, now) {
            return value.clone();
        }
        let value = load();
        self.patterns.put(id, value.clone(), now);
        value
    }

    /// A destination's footer.
    pub fn footer_of(
        &mut self,
        id: i64,
        now: Instant,
        load: impl FnOnce() -> Option<String>,
    ) -> Option<String> {
        if let Some(value) = self.footers.get(id, now) {
            return Some(value.clone());
        }
        let value = load()?;
        self.footers.put(id, value.clone(), now);
        Some(value)
    }
}

#[cfg(test)]
mod tests {    use super::*;

    #[test]
    fn a_value_is_served_within_the_ttl_only() {
        let now = Instant::now();
        let mut cache = TtlCache::new(Duration::from_secs(60));
        cache.put(7, vec!["promo".to_string()], now);
        assert_eq!(cache.get(7, now), Some(&vec!["promo".to_string()]));
        assert_eq!(cache.get(7, now + Duration::from_secs(59)), Some(&vec!["promo".to_string()]));
        assert_eq!(cache.get(7, now + Duration::from_secs(60)), None);
        assert_eq!(cache.get(8, now), None);
    }

    #[test]
    fn storing_again_refreshes_and_invalidate_drops() {
        let now = Instant::now();
        let mut cache = TtlCache::new(Duration::from_secs(60));
        cache.put(1, "old", now);
        cache.put(1, "new", now + Duration::from_secs(50));
        assert_eq!(cache.get(1, now + Duration::from_secs(100)), Some(&"new"));
        cache.invalidate(1);
        assert_eq!(cache.get(1, now + Duration::from_secs(100)), None);
        assert!(cache.is_empty());
    }

    #[test]
    fn prune_removes_only_expired_rows() {
        let now = Instant::now();
        let mut cache = TtlCache::new(Duration::from_secs(10));
        cache.put(1, 'a', now);
        cache.put(2, 'b', now + Duration::from_secs(9));
        assert_eq!(cache.prune(now + Duration::from_secs(11)), 1);
        assert_eq!(cache.len(), 1);
        assert_eq!(cache.get(2, now + Duration::from_secs(11)), Some(&'b'));
    }

    #[test]
    fn source_lookups_load_once_and_keep_the_row() {
        let now = Instant::now();
        let mut lookups = Lookups::new(Duration::from_secs(60));
        let row = SourceInfo {
            channel_id: 7,
            display_name: "Example".into(),
            destination: Some(3),
            is_active: true,
            is_spread: true,
            bias: Some("UA".into()),
            username: None,
            invite: Some("AbC".into()),
            detail_id: Some(9),
        };
        let mut loads = 0;
        let first = lookups.source(7, now, || {
            loads += 1;
            Some(row.clone())
        });
        assert_eq!(first, Some(row.clone()));
        // Within the TTL the loader is not called again.
        let second = lookups.source(7, now + Duration::from_secs(30), || {
            loads += 1;
            None
        });
        assert_eq!(second, Some(row));
        assert_eq!(loads, 1);
        // After the TTL it is.
        assert_eq!(lookups.source(7, now + Duration::from_secs(61), || None), None);
    }

    #[test]
    fn missing_values_are_not_cached_and_empty_lists_are() {
        let now = Instant::now();
        let mut lookups = Lookups::new(Duration::from_secs(60));
        let mut calls = 0;
        for _ in 0..2 {
            assert_eq!(
                lookups.footer_of(1, now, || {
                    calls += 1;
                    None
                }),
                None
            );
        }
        assert_eq!(calls, 2);
        assert_eq!(lookups.patterns_of(1, now, Vec::new), Vec::<String>::new());
        // The empty list is cached: the loader (a panic) is never called again.
        assert_eq!(lookups.patterns_of(1, now + Duration::from_secs(1), || panic!()), Vec::<String>::new());
    }
}
