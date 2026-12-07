//! Text cleaning before a post is forwarded, ported from the Python
//! `debloat_message`: strip the source's promo patterns, its @mention,
//! trailing hashtags and ad links, and reject blacklisted or too-short texts.

use regex::Regex;
use std::sync::LazyLock;

/// Matches markup tags but not anchors (`<a href …>` stays).
static HTML_TAG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<[^a>]+>").unwrap());
/// Trailing hashtags, e.g. " #Ukraine #War".
static HASHTAG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(\s+#\S*)*$").unwrap());

/// Texts that never get forwarded (promos and paid placements).
const BLACKLIST: [&str; 3] = ["Нічний чат, правила стандартні:", "paypal", "patreon"];

#[derive(Debug, PartialEq, Eq)]
pub enum Reject {
    /// A blacklisted word appears in the text.
    Blacklisted,
    /// None of the source's promo patterns matched.
    NoPatternMatch,
    /// Invite links (`t.me/+…`) usually mean an advert.
    AdLink,
    /// Shorter than the caption/text minimum.
    TooShort,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Cleaned {
    Text(String),
    Rejected(Reject),
}

/// Clean one post text. `patterns` are the source channel's promo patterns
/// (plain text, tags are ignored), `username` the source's handle, `limit` the
/// minimum length (captions may need less than plain texts).
pub fn clean(text: &str, patterns: &[String], username: Option<&str>, limit: usize) -> Cleaned {
    let lowered = text.to_lowercase();
    if BLACKLIST.iter().any(|word| lowered.contains(&word.to_lowercase())) {
        return Cleaned::Rejected(Reject::Blacklisted);
    }

    let mut out = HTML_TAG.replace_all(text, "").trim_end().to_string();

    if !patterns.is_empty() {
        let plain: Vec<String> = patterns
            .iter()
            .map(|pattern| HTML_TAG.replace_all(pattern, "").trim().to_lowercase())
            .filter(|pattern| !pattern.is_empty())
            .collect();
        let haystack = out.to_lowercase();
        if !plain.is_empty() && !plain.iter().any(|pattern| haystack.contains(pattern)) {
            return Cleaned::Rejected(Reject::NoPatternMatch);
        }
        for pattern in &plain {
            let re = Regex::new(&format!("(?i){}", regex::escape(pattern))).unwrap();
            out = re.replace_all(&out, "").into_owned();
        }
    }

    if let Some(name) = username
        && !name.is_empty()
    {
        let re = Regex::new(&format!("(?i)@{}$", regex::escape(name))).unwrap();
        out = re.replace(&out, "").trim_end().to_string();
    }
    out = HASHTAG.replace(&out, "").trim_end().to_string();

    if out.contains("t.me/+") {
        return Cleaned::Rejected(Reject::AdLink);
    }
    if out.chars().count() < limit {
        return Cleaned::Rejected(Reject::TooShort);
    }
    Cleaned::Text(out)
}

/// The shortest text worth forwarding: a caption can be shorter than a text.
pub fn minimum_length(is_caption: bool) -> usize {
    if is_caption { 20 } else { 30 }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_tags_patterns_mention_and_hashtags() {
        let patterns = vec!["Subscribe to <b>Example News</b>".to_string()];
        // The mention is only removed at the end, then trailing hashtags.
        let got = clean(
            "<b>Big report</b> Subscribe to Example News #Ukraine @example",
            &patterns,
            Some("example"),
            5,
        );
        assert_eq!(got, Cleaned::Text("Big report".into()));
    }

    #[test]
    fn rejects_blacklisted_advert_and_short_texts() {
        assert_eq!(clean("PayPal me", &[], None, 5), Cleaned::Rejected(Reject::Blacklisted));
        assert_eq!(
            clean("Join t.me/+abc", &[], None, 5),
            Cleaned::Rejected(Reject::AdLink)
        );
        assert_eq!(clean("hi", &[], None, 5), Cleaned::Rejected(Reject::TooShort));
    }

    #[test]
    fn captions_may_be_shorter_than_texts() {
        assert_eq!(minimum_length(true), 20);
        assert_eq!(minimum_length(false), 30);
    }

    #[test]
    fn rejects_when_no_pattern_matches() {
        let patterns = vec!["Example News promo".to_string()];
        assert_eq!(
            clean("Just the news", &patterns, None, 3),
            Cleaned::Rejected(Reject::NoPatternMatch)
        );
        // An empty pattern never rejects a text.
        assert!(matches!(clean("Just the news", &[String::new()], None, 3), Cleaned::Text(_)));
    }

    #[test]
    fn keeps_anchor_markup_and_counts_characters() {
        let text = "<a href='https://t.me/x/1'>link</a> abc";
        let got = clean(text, &[], None, 3);
        assert_eq!(got, Cleaned::Text(text.into()));
        // Three Cyrillic letters are three characters, not six bytes.
        assert!(matches!(clean("Привіт", &[], None, 6), Cleaned::Text(_)));
    }
}
