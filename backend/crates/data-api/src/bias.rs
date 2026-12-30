//! A source's `bias` names the countries it reports for or from, stored as a
//! string of flag emoji (`"🇺🇦"`, or `"🇸🇩🇷🇺"` for Sudan and Russia) or as
//! ISO 3166-1 alpha-2 codes (`"UA"`, `"SD RU"`, `"UA,RU"`). A flag is a pair of
//! regional indicator symbols, so flag strings are read two symbols at a time.
//! The first country is the primary one: it decides a source's colour in the
//! network and leads every list; aggregates count every country once.
//!
//! [`codes`] normalises either form to canonical uppercase codes, which is what
//! new rows should store. Values that hold neither a flag nor a code (legacy
//! free text) are kept whole, as one "country", so nothing silently disappears
//! from the statistics.

use std::collections::HashMap;

const REGIONAL_A: u32 = 0x1F1E6;

fn is_regional(c: char) -> bool {
    (REGIONAL_A..REGIONAL_A + 26).contains(&(c as u32))
}

fn flag_to_code(flag: &str) -> Option<String> {
    let points: Vec<u32> = flag.chars().map(|c| c as u32).collect();
    if points.len() != 2 || !points.iter().all(|&p| (REGIONAL_A..REGIONAL_A + 26).contains(&p)) {
        return None;
    }
    Some(points.iter().map(|&p| char::from_u32(p - REGIONAL_A + 'A' as u32).unwrap()).collect())
}

fn is_code(value: &str) -> bool {
    let chars: Vec<char> = value.chars().collect();
    chars.len() == 2 && chars.iter().all(|c| c.is_ascii_alphabetic())
}

/// The countries in `bias` as canonical ISO alpha-2 codes, in order, without
/// duplicates. Flags become codes, codes are uppercased, anything else is kept
/// whole as one entry.
pub fn codes(bias: &str) -> Vec<String> {
    let trimmed = bias.trim();
    let symbols: Vec<char> = trimmed.chars().filter(|&c| is_regional(c)).collect();
    let mut out: Vec<String> = Vec::new();
    if symbols.len() >= 2 {
        for pair in symbols.chunks_exact(2) {
            let flag: String = pair.iter().collect();
            if let Some(code) = flag_to_code(&flag)
                && !out.contains(&code)
            {
                out.push(code);
            }
        }
        return out;
    }
    for token in trimmed.split(|c: char| c == ',' || c == ';' || c.is_whitespace()) {
        let token = token.trim();
        if token.is_empty() {
            continue;
        }
        let code = if is_code(token) { token.to_uppercase() } else { token.to_string() };
        if !out.contains(&code) {
            out.push(code);
        }
    }
    out
}

/// The countries in `bias` as stored, in order and without duplicates: flags for
/// flag input, codes for code input.
#[cfg(test)]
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

/// A query value names exactly one country, as a flag or an ISO code.
pub fn is_country(value: &str) -> bool {
    is_flag(value) || is_code(value.trim())
}

/// A query value names exactly one country flag.
pub fn is_flag(value: &str) -> bool {
    let chars: Vec<char> = value.trim().chars().collect();
    chars.len() == 2 && chars.iter().all(|&c| is_regional(c))
}

/// The flag emoji for a two-letter ISO code, for queries that must also match
/// rows still stored as flags.
pub fn flag_for_code(code: &str) -> Option<String> {
    let trimmed = code.trim();
    if !is_code(trimmed) {
        return None;
    }
    let mut flag = String::new();
    for ch in trimmed.to_uppercase().chars() {
        flag.push(char::from_u32(REGIONAL_A + (ch as u32 - 'A' as u32))?);
    }
    Some(flag)
}

/// Sources per country (ISO code), most first (ties by code), from
/// `(bias, sources)` groups: a source filed under two countries counts once for
/// each. Rows without a country key stay under the empty string.
pub fn count(groups: &[(Option<String>, i64)]) -> Vec<(String, i64)> {
    let mut totals: HashMap<String, i64> = HashMap::new();
    for (bias, sources) in groups {
        let list = codes(bias.as_deref().unwrap_or(""));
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
        assert!(is_country("🇺🇦"));
        assert!(is_country("UA"));
        assert!(!is_country("🇸🇩🇷🇺"));
        assert!(!is_country("pro-Kremlin"));
        assert_eq!(flag_for_code("ua").as_deref(), Some("🇺🇦"));
        assert_eq!(flag_for_code("pro-Kremlin"), None);
    }

    #[test]
    fn codes_normalise_flags_and_codes_alike() {
        assert_eq!(codes("🇺🇦"), vec!["UA"]);
        assert_eq!(codes("🇸🇩🇷🇺"), vec!["SD", "RU"]);
        assert_eq!(codes("UA"), vec!["UA"]);
        assert_eq!(codes("ua, ru"), vec!["UA", "RU"]);
        assert_eq!(codes("UA RU UA"), vec!["UA", "RU"]);
        assert_eq!(codes(""), Vec::<String>::new());
        assert_eq!(codes("pro-Kremlin"), vec!["pro-Kremlin"]);
    }

    #[test]
    fn counts_every_country_once_per_source() {
        let rows = count(&[
            (Some("🇺🇦".into()), 5),
            (Some("🇸🇩🇷🇺".into()), 2),
            (Some("RU".into()), 4),
            (None, 1),
            (Some(String::new()), 1),
        ]);
        assert_eq!(rows, vec![("RU".into(), 6), ("UA".into(), 5), ("".into(), 2), ("SD".into(), 2)]);
    }
}
