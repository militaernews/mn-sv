//! Collections group the posts media was seen in. An item belongs to every collection one of
//! its sightings is in, so a repost of a known meme in a Newsmix channel makes the item show up
//! in both. Items without any sighting count as [`DEFAULT_COLLECTION`].

/// The original channels' collection, the default of the search page.
pub const DEFAULT_COLLECTION: &str = "memes";

const MAX_NAME_LEN: usize = 32;

/// Whether `name` is a valid collection name: 1-32 lowercase ASCII letters, digits, `_` or `-`.
pub fn is_valid_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= MAX_NAME_LEN
        && name.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_' || b == b'-')
}

/// Splits a comma-separated list of collection names, dropping blanks and duplicates.
/// Fails on the first invalid name.
pub fn parse_list(raw: &str) -> Result<Vec<String>, String> {
    let mut names: Vec<String> = Vec::new();
    for name in raw.split(',').map(str::trim).filter(|name| !name.is_empty()) {
        if !is_valid_name(name) {
            return Err(format!("invalid collection name {name:?}"));
        }
        if !names.iter().any(|known| known == name) {
            names.push(name.to_string());
        }
    }
    Ok(names)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_names() {
        assert!(is_valid_name("memes"));
        assert!(is_valid_name("news-mix_2"));
        assert!(!is_valid_name(""));
        assert!(!is_valid_name("Memes"));
        assert!(!is_valid_name("a b"));
        assert!(!is_valid_name("'; drop table"));
        assert!(!is_valid_name(&"x".repeat(33)));
    }

    #[test]
    fn parses_lists() {
        assert_eq!(parse_list(" newsmix, memes,,newsmix ").unwrap(), vec!["newsmix", "memes"]);
        assert!(parse_list("").unwrap().is_empty());
        assert!(parse_list("ok,Not Ok").is_err());
    }
}
