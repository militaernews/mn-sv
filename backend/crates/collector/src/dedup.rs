//! Duplicate gate for the message pipeline, ported from the Python processor's
//! `DBCache.is_duplicate_message`: a bounded memory of recently seen
//! (channel, message) pairs, oldest evicted first.

use std::collections::{HashSet, VecDeque};

/// Remembers recently seen source posts so the same forward is not processed twice.
pub struct Dedup {
    seen: HashSet<(i64, i32)>,
    order: VecDeque<(i64, i32)>,
    capacity: usize,
}

impl Dedup {
    /// A gate holding at most `capacity` posts (at least one).
    pub fn new(capacity: usize) -> Self {
        Self {
            seen: HashSet::new(),
            order: VecDeque::new(),
            capacity: capacity.max(1),
        }
    }

    /// True when the post is new; records it either way.
    pub fn check_and_add(&mut self, chat: i64, message: i32) -> bool {
        let key = (chat, message);
        if self.seen.contains(&key) {
            return false;
        }
        self.seen.insert(key);
        self.order.push_back(key);
        while self.order.len() > self.capacity {
            if let Some(old) = self.order.pop_front() {
                self.seen.remove(&old);
            }
        }
        true
    }

    /// Whether the post is remembered without recording it.
    #[cfg(test)]
    pub fn contains(&self, chat: i64, message: i32) -> bool {
        self.seen.contains(&(chat, message))
    }

    #[cfg(test)]
    pub fn len(&self) -> usize {
        self.seen.len()
    }

    #[cfg(test)]
    pub fn is_empty(&self) -> bool {
        self.seen.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_first_sighting_is_new_and_repeats_are_not() {
        let mut gate = Dedup::new(4);
        assert!(gate.check_and_add(-100, 7));
        assert!(!gate.check_and_add(-100, 7));
        assert!(gate.check_and_add(-100, 8));
        assert!(gate.check_and_add(-200, 7));
        assert_eq!(gate.len(), 3);
    }

    #[test]
    fn the_oldest_entry_is_evicted_first() {
        let mut gate = Dedup::new(2);
        assert!(gate.check_and_add(1, 1));
        assert!(gate.check_and_add(1, 2));
        assert!(gate.check_and_add(1, 3));
        assert_eq!(gate.len(), 2);
        assert!(!gate.contains(1, 1));
        assert!(gate.contains(1, 2));
        // An evicted post counts as new again.
        assert!(gate.check_and_add(1, 1));
    }

    #[test]
    fn a_zero_capacity_still_works() {
        let mut gate = Dedup::new(0);
        assert!(gate.check_and_add(1, 1));
        assert_eq!(gate.len(), 1);
        assert!(gate.check_and_add(1, 2));
        assert!(!gate.contains(1, 1));
    }

    #[test]
    fn starts_empty() {
        let gate = Dedup::new(3);
        assert!(gate.is_empty());
        assert_eq!(gate.len(), 0);
    }
}
