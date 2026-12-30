//! Text cleaning before a post is forwarded, ported from the Python
//! `debloat_message`: strip the source's promo patterns, its @mention,
//! trailing hashtags and ad links, and reject blacklisted or too-short texts.

use regex::Regex;
use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};

/// Matches markup tags but not anchors (`<a href …>` stays).
static HTML_TAG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<[^a>]+>").unwrap());
/// Trailing hashtags, e.g. " #Ukraine #War".
static HASHTAG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(\s+#\S*)*$").unwrap());

/// Compiled promo and mention patterns, keyed by their regex source: the same few
/// patterns are cleaned for every post of a source, so compile them once.
static PATTERN_CACHE: LazyLock<Mutex<HashMap<String, Regex>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));
const PATTERN_CACHE_MAX: usize = 256;

fn cached_regex(source: String) -> Regex {
    let mut cache = PATTERN_CACHE.lock().unwrap_or_else(|poison| poison.into_inner());
    if let Some(re) = cache.get(&source) {
        return re.clone();
    }
    let re = Regex::new(&source).unwrap();
    // The cache only holds patterns of configured sources; clearing it when it
    // grows past the cap keeps memory bounded without any eviction bookkeeping.
    if cache.len() >= PATTERN_CACHE_MAX {
        cache.clear();
    }
    cache.insert(source, re.clone());
    re
}

/// Texts that never get forwarded (promos and paid placements).
const BLACKLIST: [&str; 3] = ["Нічний чат, правила стандартні:", "paypal", "patreon"];

/// A Telegram bot link, e.g. `t.me/ExampleBot`: news links to channels or
/// websites, paid placements push a bot.
static BOT_LINK: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)t\.me/[a-z0-9_]+bot\b").unwrap());

/// Words that, next to a bot link, mark a giveaway or crypto advert.
const AD_MARKERS: [&str; 12] = [
    "usdt", "crypto", "airdrop", "prize", "bonus", "gift", "ticket", "deposit", "referral",
    "bet", "casino", "pump",
];

/// Whether a text is a bot advert: it links to a Telegram bot and talks like a
/// giveaway. One marker is not enough, so a news post mentioning a bot and a
/// crypto term survives.
fn is_bot_ad(text: &str) -> bool {
    if !BOT_LINK.is_match(text) {
        return false;
    }
    let lowered = text.to_lowercase();
    AD_MARKERS.iter().filter(|marker| lowered.contains(**marker)).count() >= 2
}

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

/// Candidates of one promo pattern: the whole unescaped literal first, then
/// `|`-separated alternatives (`\|` stays a literal pipe), with markup removed.
fn pattern_candidates(pattern: &str) -> Vec<String> {
    let stripped = HTML_TAG.replace_all(pattern, "").trim().to_string();
    if stripped.is_empty() {
        return Vec::new();
    }
    let mut alternatives: Vec<String> = Vec::new();
    let mut current = String::new();
    let mut chars = stripped.chars();
    while let Some(ch) = chars.next() {
        if ch == '\\' {
            if let Some('|') = chars.clone().next() {
                current.push('|');
                chars.next();
            } else {
                current.push(ch);
            }
        } else if ch == '|' {
            let part = current.trim().to_lowercase();
            if !part.is_empty() {
                alternatives.push(part);
            }
            current.clear();
        } else {
            current.push(ch);
        }
    }
    let last = current.trim().to_lowercase();
    if !last.is_empty() {
        alternatives.push(last);
    }
    let mut whole = String::new();
    let mut whole_chars = stripped.chars();
    while let Some(ch) = whole_chars.next() {
        if ch == '\\' && whole_chars.clone().next() == Some('|') {
            whole.push('|');
            whole_chars.next();
        } else {
            whole.push(ch);
        }
    }
    let mut out: Vec<String> = Vec::new();
    let whole = whole.trim().to_lowercase();
    if !whole.is_empty() {
        out.push(whole);
    }
    for part in alternatives {
        if !out.contains(&part) {
            out.push(part);
        }
    }
    out
}

/// Clean one post text. `patterns` are the source channel's promo patterns
/// (plain text or `a|b` alternatives, tags are ignored), `username` the
/// source's handle, `limit` the minimum length (captions may need less).
pub fn clean(text: &str, patterns: &[String], username: Option<&str>, limit: usize) -> Cleaned {
    let lowered = text.to_lowercase();
    if BLACKLIST.iter().any(|word| lowered.contains(&word.to_lowercase())) {
        return Cleaned::Rejected(Reject::Blacklisted);
    }
    if is_bot_ad(text) {
        return Cleaned::Rejected(Reject::Blacklisted);
    }

    let mut out = HTML_TAG.replace_all(text, "").trim_end().to_string();

    if !patterns.is_empty() {
        let candidates: Vec<String> = patterns
            .iter()
            .flat_map(|pattern| pattern_candidates(pattern))
            .collect();
        let haystack = out.to_lowercase();
        if !candidates.is_empty() && !candidates.iter().any(|pattern| haystack.contains(pattern)) {
            return Cleaned::Rejected(Reject::NoPatternMatch);
        }
        for pattern in &candidates {
            let re = cached_regex(format!("(?i){}", regex::escape(pattern)));
            out = re.replace_all(&out, "").into_owned();
        }
    }

    if let Some(name) = username
        && !name.is_empty()
    {
        let re = cached_regex(format!("(?i)@{}$", regex::escape(name)));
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
    fn rejects_giveaway_ads_that_push_a_bot() {
        let ad = "Welcome to CryptoPuzzle! Join USDT prize draws right inside Telegram. \
                   Your first ticket is on us, invite friends for bonuses. \
                   Open CryptoPuzzle t.me/CryptoPuzzleGames_bot";
        assert_eq!(clean(ad, &[], None, 5), Cleaned::Rejected(Reject::Blacklisted));
        // A bot link alone is not an ad, and crypto news without one stays.
        assert!(matches!(clean("Handy tool: t.me/some_tool_bot", &[], None, 3), Cleaned::Text(_)));
        assert!(matches!(
            clean("Crypto exchange reports record USDT volume", &[], None, 3),
            Cleaned::Text(_)
        ));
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
    fn pipe_patterns_match_either_alternative_and_keep_escaped_pipes() {
        let patterns = vec!["Alpha|Beta".to_string()];
        assert_eq!(clean("Alpha report from the front", &patterns, None, 3), Cleaned::Text(" report from the front".into()));
        assert_eq!(clean("Beta report from the front", &patterns, None, 3), Cleaned::Text(" report from the front".into()));
        assert_eq!(clean("Just the news", &patterns, None, 3), Cleaned::Rejected(Reject::NoPatternMatch));
        // A literal `\|` still matches a real pipe in the text.
        let literal = vec!["Alpha\\|Beta".to_string()];
        assert!(matches!(clean("Alpha|Beta report here", &literal, None, 3), Cleaned::Text(_)));
        assert_eq!(clean("Alpha report here", &literal, None, 3), Cleaned::Rejected(Reject::NoPatternMatch));
        // Whole-literal match is kept, and markup inside an alternative is ignored.
        let markup = vec!["<b>Alpha</b> | <i>Beta</i>".to_string()];
        assert!(matches!(clean("Alpha report here", &markup, None, 3), Cleaned::Text(_)));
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
