//! Album buffering: Telegram delivers every part of an album as its own update. The parts are
//! collected until no new part arrived for a short quiet period, then forwarded to the backup
//! channel in one call so Telegram keeps them grouped there.

use std::collections::HashMap;
use std::time::{Duration, Instant};

/// Wait this long after the latest part before forwarding an album.
pub const QUIET: Duration = Duration::from_secs(2);
/// Forward an album at the latest this long after its first part, even if parts keep coming.
pub const MAX_WAIT: Duration = Duration::from_secs(10);

/// The parts of a post the collector records.
#[derive(Clone, Debug, PartialEq)]
pub struct Part {
    pub chat_id: i64,
    pub message_id: i32,
    pub reply_to: Option<i32>,
    pub text: Option<String>,
    /// The photo or video to send to viz once the part is stored.
    pub viz: Option<crate::viz::Pending>,
}

#[derive(Debug)]
struct Pending {
    chat_id: i64,
    parts: Vec<Part>,
    first: Instant,
    last: Instant,
}

/// A complete album, parts sorted by message id.
#[derive(Debug, PartialEq)]
pub struct Album {
    pub chat_id: i64,
    pub grouped_id: i64,
    pub parts: Vec<Part>,
}

/// The part whose caption is formatted: Telegram puts the caption on one part
/// only, not necessarily the first. Falls back to the first part.
#[cfg(test)]
pub fn caption_part(parts: &[Part]) -> Option<&Part> {
    parts
        .iter()
        .find(|part| part.text.as_deref().is_some_and(|text| !text.trim().is_empty()))
        .or_else(|| parts.first())
}

/// The part a forwarded album is anchored on: always the first, so the caption
/// ends up on the first entry in the destination.
#[cfg(test)]
pub fn anchor(parts: &[Part]) -> Option<&Part> {
    parts.first()
}

#[derive(Debug, Default)]
pub struct AlbumBuffer {
    pending: HashMap<(i64, i64), Pending>,
}

impl AlbumBuffer {
    /// Adds a part. Duplicates of a part already buffered are ignored.
    pub fn push(&mut self, grouped_id: i64, part: Part, now: Instant) {
        let entry = self.pending.entry((part.chat_id, grouped_id)).or_insert_with(|| Pending {
            chat_id: part.chat_id,
            parts: Vec::new(),
            first: now,
            last: now,
        });
        entry.last = now;
        if !entry.parts.iter().any(|p| p.message_id == part.message_id) {
            entry.parts.push(part);
        }
    }

    /// Removes and returns every album that is complete at `now`.
    pub fn take_due(&mut self, now: Instant) -> Vec<Album> {
        let due: Vec<(i64, i64)> = self
            .pending
            .iter()
            .filter(|(_, p)| now.duration_since(p.last) >= QUIET || now.duration_since(p.first) >= MAX_WAIT)
            .map(|(key, _)| *key)
            .collect();
        let mut albums: Vec<Album> = due
            .into_iter()
            .filter_map(|key| self.pending.remove(&key).map(|p| (key.1, p)))
            .map(|(grouped_id, mut p)| {
                p.parts.sort_by_key(|part| part.message_id);
                Album { chat_id: p.chat_id, grouped_id, parts: p.parts }
            })
            .collect();
        albums.sort_by_key(|album| album.parts.first().map(|p| p.message_id));
        albums
    }

    #[cfg(test)]
    pub fn len(&self) -> usize {
        self.pending.len()
    }

    #[cfg(test)]
    pub fn is_empty(&self) -> bool {
        self.pending.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn part(chat_id: i64, message_id: i32) -> Part {
        Part { chat_id, message_id, reply_to: None, text: None, viz: None }
    }

    #[test]
    fn album_is_released_after_quiet_period_sorted() {
        let start = Instant::now();
        let mut buffer = AlbumBuffer::default();
        buffer.push(9, part(-100, 12), start);
        buffer.push(9, part(-100, 11), start + Duration::from_millis(300));
        buffer.push(9, part(-100, 11), start + Duration::from_millis(400));
        assert!(buffer.take_due(start + Duration::from_millis(1500)).is_empty());
        let albums = buffer.take_due(start + Duration::from_millis(2500));
        assert_eq!(albums.len(), 1);
        assert_eq!(albums[0].parts.iter().map(|p| p.message_id).collect::<Vec<_>>(), vec![11, 12]);
        assert!(buffer.is_empty());
    }

    #[test]
    fn albums_of_different_chats_stay_apart() {
        let start = Instant::now();
        let mut buffer = AlbumBuffer::default();
        buffer.push(1, part(-100, 5), start);
        buffer.push(1, part(-200, 5), start);
        assert_eq!(buffer.len(), 2);
        assert_eq!(buffer.take_due(start + QUIET).len(), 2);
    }

    #[test]
    fn a_long_album_is_released_after_max_wait() {
        let start = Instant::now();
        let mut buffer = AlbumBuffer::default();
        let mut at = start;
        for id in 0..12 {
            buffer.push(3, part(-1, id), at);
            at += Duration::from_secs(1);
            if at.duration_since(start) >= MAX_WAIT {
                break;
            }
        }
        let albums = buffer.take_due(start + MAX_WAIT);
        assert_eq!(albums.len(), 1);
        assert_eq!(albums[0].parts.len(), 10);
    }
    #[test]
    fn caption_comes_from_the_part_that_has_one() {
        let mut parts = vec![part(1, 10), part(1, 11), part(1, 12)];
        assert_eq!(caption_part(&parts).map(|p| p.message_id), Some(10));
        parts[1].text = Some("the caption".into());
        assert_eq!(caption_part(&parts).map(|p| p.message_id), Some(11));
        // Blank text is not a caption.
        parts[1].text = Some("   ".into());
        assert_eq!(caption_part(&parts).map(|p| p.message_id), Some(10));
        assert_eq!(caption_part(&[]), None);
    }

    #[test]
    fn the_group_is_anchored_on_its_first_part() {
        let parts = vec![part(1, 10), part(1, 11)];
        assert_eq!(anchor(&parts).map(|p| p.message_id), Some(10));
        assert_eq!(anchor(&[]), None);
    }

}
