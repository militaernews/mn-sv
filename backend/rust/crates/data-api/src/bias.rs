//! A source's `bias` names the countries it reports for or from, stored as a
//! string of flag emoji (`"🇺🇦"`, or `"🇸🇩🇷🇺"` for Sudan and Russia). A flag is
//! a pair of regional indicator symbols, so the string is read two symbols at a
//! time. The first country is the primary one: it decides a source's colour in
//! the network and leads every list; aggregates count every country once.
//!
//! Values that hold no flag at all (legacy free text) are kept whole, as one
//! "country", so nothing silently disappears from the statistics.

use std::collections::HashMap;

const REGIONAL_A: u32 = 0x1F1E6;

fn is_regional(c: char) -> bool {
    (REGIONAL_A..REGIONAL_A + 26).contains(&(c as u32))
}

/// The countries in `bias`, in order and without duplicates.
pub fn countries(bias: &str) -> Vec<String> {
    let trimmed = bias.trim();
    let symbols: Vec<char> = trimmed.chars().filter(|&c| is_regional(c)).collect();
    if symbols.len() < 2 {
        return if trimmed.is_empty() { Vec::new() } else { vec![trimmed.to_string()] };
    }
    let mut out: Vec<String> = Vec::new();
    for pair in symbols.chunks_exact(2) {
        let flag: String = pair.iter().collect();
        if !out.contains(&flag) {
            out.push(flag);
        }
    }
    out
}

/// A query value names exactly one country flag.
pub fn is_flag(value: &str) -> bool {
    let chars: Vec<char> = value.trim().chars().collect();
    chars.len() == 2 && chars.iter().all(|&c| is_regional(c))
}

/// Sources per country, most first (ties by flag), from `(bias, sources)`
/// groups: a source filed under two countries counts once for each.
pub fn count(groups: &[(Option<String>, i64)]) -> Vec<(String, i64)> {
    let mut totals: HashMap<String, i64> = HashMap::new();
    for (bias, sources) in groups {
        let list = countries(bias.as_deref().unwrap_or(""));
        if list.is_empty() {
            *totals.entry(String::new()).or_default() += sources;
        }
        for country in list {
            *totals.entry(country).or_default() += sources;
        }
    }
    let mut rows: Vec<(String, i64)> = totals.into_iter().collect();
    rows.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    rows
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_flags_into_countries() {
        assert_eq!(countries("🇺🇦"), vec!["🇺🇦"]);
        assert_eq!(countries("🇸🇩🇷🇺"), vec!["🇸🇩", "🇷🇺"]);
        assert_eq!(countries(" 🇸🇩 🇷🇺 🇸🇩"), vec!["🇸🇩", "🇷🇺"]);
        assert_eq!(countries(""), Vec::<String>::new());
        assert_eq!(countries("pro-Kremlin"), vec!["pro-Kremlin"]);
    }

    #[test]
    fn pairs_are_read_in_order_not_as_substrings() {
        // "🇦🇩🇪🇸" (Andorra, Spain) contains the symbols of "🇩🇪" in the middle.
        assert_eq!(countries("🇦🇩🇪🇸"), vec!["🇦🇩", "🇪🇸"]);
        assert_eq!(countries("🇸🇩🇷🇺").first().map(String::as_str), Some("🇸🇩"));
    }

    #[test]
    fn flags_are_recognised() {
        assert!(is_flag("🇺🇦"));
        assert!(!is_flag("🇸🇩🇷🇺"));
        assert!(!is_flag("UA"));
    }

    #[test]
    fn counts_every_country_once_per_source() {
        let rows = count(&[
            (Some("🇺🇦".into()), 5),
            (Some("🇸🇩🇷🇺".into()), 2),
            (Some("🇷🇺".into()), 4),
            (None, 1),
            (Some(String::new()), 1),
        ]);
        assert_eq!(rows, vec![("🇷🇺".into(), 6), ("🇺🇦".into(), 5), ("".into(), 2), ("🇸🇩".into(), 2)]);
    }
}
