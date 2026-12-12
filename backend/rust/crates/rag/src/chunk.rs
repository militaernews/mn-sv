//! Splitting long texts into overlapping chunks for embedding.

use sha2::{Digest, Sha256};

/// One piece of a document, with its position in it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Chunk {
    pub index: usize,
    pub text: String,
}

/// The text without runs of whitespace, as it is hashed and embedded.
pub fn normalise(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// A stable id for a text: the same content always hashes the same, so
/// re-ingesting a document is recognisable as a no-op.
pub fn content_hash(text: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(normalise(text).as_bytes());
    hex::encode(hasher.finalize())
}

/// Splits `text` into chunks of at most `size` characters, `overlap` characters
/// repeated between neighbours so a sentence cut at a border is still found.
/// Breaks prefer whitespace. Empty text gives no chunks.
pub fn chunk(text: &str, size: usize, overlap: usize) -> Vec<Chunk> {
    let chars: Vec<char> = normalise(text).chars().collect();
    let size = size.max(16);
    let overlap = overlap.min(size / 2);
    if chars.is_empty() {
        return Vec::new();
    }
    let mut chunks = Vec::new();
    let mut start = 0;
    while start < chars.len() {
        let end = (start + size).min(chars.len());
        let mut stop = end;
        // Prefer cutting at the last space, if that keeps most of the window.
        if end < chars.len() {
            if let Some(space) = chars[start..end].iter().rposition(|&c| c.is_whitespace()) {
                if space > size / 2 {
                    stop = start + space;
                }
            }
        }
        let slice: String = chars[start..stop].iter().collect();
        let trimmed = slice.trim().to_string();
        if !trimmed.is_empty() {
            chunks.push(Chunk { index: chunks.len(), text: trimmed });
        }
        if stop >= chars.len() {
            break;
        }
        start = stop.saturating_sub(overlap).max(start + 1);
    }
    chunks
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn short_texts_stay_one_chunk() {
        let chunks = chunk("Hello world", 100, 10);
        assert_eq!(chunks.len(), 1);
        assert_eq!(chunks[0].text, "Hello world");
        assert!(chunk("   ", 100, 10).is_empty());
    }

    #[test]
    fn long_texts_are_covered_with_overlap() {
        let words: Vec<String> = (0..200).map(|i| format!("word{i}")).collect();
        let text = words.join(" ");
        let chunks = chunk(&text, 120, 20);
        assert!(chunks.len() > 3);
        // Every word lands in at least one chunk.
        let joined = chunks.iter().map(|c| c.text.clone()).collect::<Vec<_>>().join(" ");
        for word in &words {
            assert!(joined.contains(word.as_str()), "{word} missing");
        }
        // None exceeds the size, and neighbours share text (the overlap).
        assert!(chunks.iter().all(|c| c.text.chars().count() <= 120));
        let first_tail: String =
            chunks[0].text.chars().rev().take(12).collect::<String>().chars().rev().collect();
        assert!(chunks[1].text.contains(first_tail.trim()));
    }

    #[test]
    fn breaks_at_whitespace_when_possible() {
        let chunks = chunk("aaa bbb ccc ddd eee fff ggg hhh", 20, 4);
        for chunk in &chunks {
            assert!(!chunk.text.starts_with(' '));
            assert!(!chunk.text.ends_with(' '));
        }
    }

    #[test]
    fn content_hashes_are_stable_and_distinct() {
        assert_eq!(content_hash(" a  b\nc "), content_hash("a b c"));
        assert_ne!(content_hash("a b c"), content_hash("a b d"));
        assert_eq!(content_hash("abc").len(), 64);
    }
}
