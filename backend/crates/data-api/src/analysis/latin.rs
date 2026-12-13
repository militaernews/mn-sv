//! Script detection for display names: the site shows every channel under a
//! name in Latin letters, so names in Cyrillic, Arabic, Hebrew and so on get a
//! Latin translation or transliteration.

/// Letters of the Latin script (with diacritics), plus the "fancy" mathematical
/// Latin letters some channels use in their titles.
fn is_latin_letter(c: char) -> bool {
    matches!(c as u32,
        0x41..=0x5A | 0x61..=0x7A
        | 0xAA | 0xBA | 0xC0..=0xD6 | 0xD8..=0xF6 | 0xF8..=0x24F
        | 0x250..=0x2AF | 0x1D00..=0x1DBF | 0x1E00..=0x1EFF
        | 0x2C60..=0x2C7F | 0xA720..=0xA7FF | 0xAB30..=0xAB6F
        | 0xFB00..=0xFB06 | 0xFF21..=0xFF3A | 0xFF41..=0xFF5A
        | 0x1D400..=0x1D7FF | 0x1F130..=0x1F189)
}

/// True when `text` has a letter outside the Latin script. Digits, spaces,
/// punctuation and emoji are neutral.
pub fn has_non_latin(text: &str) -> bool {
    text.chars().any(|c| c.is_alphabetic() && !is_latin_letter(c))
}

/// Clean a suggested Latin name: drop emoji and other symbols, quotes and
/// surrounding punctuation, collapse spaces, cap the length (the column takes
/// 128 characters). `None` when nothing Latin is left or non-Latin remains.
pub fn clean_name(raw: &str) -> Option<String> {
    let kept: String = raw
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || matches!(c, ' ' | '-' | '.' | ',' | '&' | '\'' | '’' | '(' | ')' | '/' | '!' | '?' | ':' | '+' | '#' | '_') {
                c
            } else {
                ' '
            }
        })
        .collect();
    let joined = kept.split_whitespace().collect::<Vec<_>>().join(" ");
    let trimmed = joined.trim_matches(|c: char| matches!(c, ' ' | '-' | ',' | ':' | '\'' | '’' | '/'));
    let name: String = trimmed.chars().take(120).collect();
    let name = name.trim().to_string();
    if name.is_empty() || has_non_latin(&name) || !name.chars().any(char::is_alphanumeric) {
        return None;
    }
    Some(name)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_non_latin_letters() {
        assert!(has_non_latin("Киберпартизаны BY"));
        assert!(has_non_latin("صابرين نيوز"));
        assert!(has_non_latin("חדשות"));
        assert!(has_non_latin("Ωmega"));
        assert!(!has_non_latin("Militärnews 🇩🇪"));
        assert!(!has_non_latin("Żołnierz Wyklęty – 24/7"));
        assert!(!has_non_latin("Rybar 🇷🇺 ⚡️"));
        assert!(!has_non_latin("𝐖𝐚𝐫 𝐍𝐞𝐰𝐬"));
        assert!(!has_non_latin(""));
    }

    #[test]
    fn cleans_suggested_names() {
        assert_eq!(clean_name(" \"Cyberpartisans BY\" 🇧🇾 ").as_deref(), Some("Cyberpartisans BY"));
        assert_eq!(clean_name("⚡️ Donbas News — Live").as_deref(), Some("Donbas News Live"));
        assert_eq!(clean_name("Новости"), None);
        assert_eq!(clean_name("🔥🔥"), None);
        assert_eq!(clean_name("").as_deref(), None);
        assert_eq!(clean_name(&"a".repeat(300)).map(|name| name.len()), Some(120));
    }
}
