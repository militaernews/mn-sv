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

    pub fn invalidate(&mut self, key: i64) {
        self.rows.remove(&key);
    }

    /// Drop expired rows; returns how many were removed.
    pub fn prune(&mut self, now: Instant) -> usize {
        let before = self.rows.len();
        self.rows
            .retain(|_, (at, _)| now.duration_since(*at) < self.ttl);
        before - self.rows.len()
    }

    pub fn len(&self) -> usize {
        self.rows.len()
    }

    pub fn is_empty(&self) -> bool {
        self.rows.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
}
