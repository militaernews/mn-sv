//! Adaptive pacing for Telegram downloads.
//!
//! Every download of the ingest shares one [`DownloadGate`]: it caps how many run
//! at once and spaces their starts. A flood wait from Telegram is fed back into
//! the pace (halve the rate, hold every download for the wait), and each success
//! creeps back towards the configured rate - so the ingest finds the rate the
//! account actually supports instead of a fixed guess it keeps overshooting.

use std::time::{Duration, Instant};

use tokio::sync::{Mutex, Semaphore, SemaphorePermit};

/// Pause added after a flood wait, so the retry does not land on its last second.
pub const FLOOD_MARGIN: Duration = Duration::from_secs(3);
/// Highest multiple of the configured gap a flood backoff may reach.
const MAX_BACKOFF: u32 = 32;

#[derive(Debug)]
pub struct Pace {
    base: Duration,
    gap: Duration,
    max: Duration,
    next: Option<Instant>,
}

impl Pace {
    pub fn new(per_minute: u32) -> Self {
        let base = Duration::from_secs(60) / per_minute.max(1);
        Self { base, gap: base, max: base * MAX_BACKOFF, next: None }
    }

    /// How long to wait before the next download at `now`; books that slot.
    pub fn wait(&mut self, now: Instant) -> Duration {
        let slot = self.next.filter(|next| *next > now).unwrap_or(now);
        self.next = Some(slot + self.gap);
        slot - now
    }

    /// Telegram asked for `seconds`: hold every download off and halve the rate.
    pub fn flood(&mut self, seconds: u64) {
        self.gap = (self.gap * 2).min(self.max);
        let hold = Instant::now() + Duration::from_secs(seconds) + FLOOD_MARGIN;
        self.next = Some(self.next.map_or(hold, |next| next.max(hold)));
    }

    /// A download went through: creep back towards the configured rate.
    pub fn ok(&mut self) {
        self.gap = (self.gap * 7 / 8).max(self.base);
    }

    /// The spacing currently applied, for logs and tests.
    pub fn gap(&self) -> Duration {
        self.gap
    }
}

/// Shared by all ingest workers: at most `concurrent` downloads, spaced by the pace.
pub struct DownloadGate {
    slots: Semaphore,
    pace: Mutex<Pace>,
}

impl DownloadGate {
    pub fn new(per_minute: u32, concurrent: usize) -> Self {
        Self { slots: Semaphore::new(concurrent.max(1)), pace: Mutex::new(Pace::new(per_minute)) }
    }

    /// Waits for a free download slot and the next paced start. Keep the returned
    /// permit until the download is over.
    pub async fn acquire(&self) -> SemaphorePermit<'_> {
        let permit = self.slots.acquire().await.expect("the download gate is never closed");
        let wait = self.pace.lock().await.wait(Instant::now());
        if !wait.is_zero() {
            tokio::time::sleep(wait).await;
        }
        permit
    }

    pub async fn flood(&self, seconds: u64) {
        self.pace.lock().await.flood(seconds);
    }

    pub async fn ok(&self) {
        self.pace.lock().await.ok();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn paces_starts() {
        let start = Instant::now();
        let mut pace = Pace::new(12); // one every 5 s
        assert_eq!(pace.wait(start), Duration::ZERO);
        assert_eq!(pace.wait(start), Duration::from_secs(5));
        assert_eq!(pace.wait(start + Duration::from_secs(1)), Duration::from_secs(9));
        // After a quiet spell the next download starts at once.
        assert_eq!(pace.wait(start + Duration::from_secs(60)), Duration::ZERO);
    }

    #[test]
    fn flood_slows_and_success_recovers() {
        let mut pace = Pace::new(60); // one every second
        pace.flood(10);
        assert_eq!(pace.gap(), Duration::from_secs(2));
        // Nothing may start before the wait is over.
        assert!(pace.wait(Instant::now()) >= Duration::from_secs(10));
        pace.flood(10);
        assert_eq!(pace.gap(), Duration::from_secs(4));
        for _ in 0..100 {
            pace.ok();
        }
        assert_eq!(pace.gap(), Duration::from_secs(1));
    }

    #[test]
    fn backoff_is_capped() {
        let mut pace = Pace::new(60);
        for _ in 0..100 {
            pace.flood(1);
        }
        assert_eq!(pace.gap(), Duration::from_secs(u64::from(MAX_BACKOFF)));
    }

    #[tokio::test]
    async fn gate_limits_concurrency() {
        let gate = DownloadGate::new(6000, 1); // effectively no spacing
        let first = gate.acquire().await;
        assert!(tokio::time::timeout(Duration::from_millis(50), gate.acquire()).await.is_err());
        drop(first);
        assert!(tokio::time::timeout(Duration::from_millis(50), gate.acquire()).await.is_ok());
    }
}
