//! Language of the collected posts, detected locally with `whatlang`, and the
//! usual languages of a channel derived from them.

use whatlang::Lang;

/// Stored for posts whose language could not be told (too short, mixed).
pub const UNDETERMINED: &str = "und";
/// Fewer letters than this say too little about the language.
const MIN_LETTERS: usize = 20;
/// Detections below this confidence are stored as undetermined, unless
/// whatlang itself calls them reliable.
const MIN_CONFIDENCE: f64 = 0.5;

/// ISO 639-1 code where one exists (what browsers name with
/// `Intl.DisplayNames`), else whatlang's ISO 639-3 code.
pub fn iso_code(lang: Lang) -> &'static str {
    match lang {
        Lang::Epo => "eo", Lang::Eng => "en", Lang::Rus => "ru", Lang::Cmn => "zh",
        Lang::Spa => "es", Lang::Por => "pt", Lang::Ita => "it", Lang::Ben => "bn",
        Lang::Fra => "fr", Lang::Deu => "de", Lang::Ukr => "uk", Lang::Kat => "ka",
        Lang::Ara => "ar", Lang::Hin => "hi", Lang::Jpn => "ja", Lang::Heb => "he",
        Lang::Yid => "yi", Lang::Pol => "pl", Lang::Amh => "am", Lang::Jav => "jv",
        Lang::Kor => "ko", Lang::Nob => "nb", Lang::Dan => "da", Lang::Swe => "sv",
        Lang::Fin => "fi", Lang::Tur => "tr", Lang::Nld => "nl", Lang::Hun => "hu",
        Lang::Ces => "cs", Lang::Ell => "el", Lang::Bul => "bg", Lang::Bel => "be",
        Lang::Mar => "mr", Lang::Kan => "kn", Lang::Ron => "ro", Lang::Slv => "sl",
        Lang::Hrv => "hr", Lang::Srp => "sr", Lang::Mkd => "mk", Lang::Lit => "lt",
        Lang::Lav => "lv", Lang::Est => "et", Lang::Tam => "ta", Lang::Vie => "vi",
        Lang::Urd => "ur", Lang::Tha => "th", Lang::Guj => "gu", Lang::Uzb => "uz",
        Lang::Pan => "pa", Lang::Aze => "az", Lang::Ind => "id", Lang::Tel => "te",
        Lang::Pes => "fa", Lang::Mal => "ml", Lang::Ori => "or", Lang::Mya => "my",
        Lang::Nep => "ne", Lang::Sin => "si", Lang::Khm => "km", Lang::Tuk => "tk",
        Lang::Aka => "ak", Lang::Zul => "zu", Lang::Sna => "sn", Lang::Afr => "af",
        Lang::Lat => "la", Lang::Slk => "sk", Lang::Cat => "ca", Lang::Tgl => "tl",
        Lang::Hye => "hy", Lang::Cym => "cy",
    }
}

/// The post without links, mentions and hashtags, which are not language.
fn prose(text: &str) -> String {
    text.split_whitespace()
        .filter(|word| {
            let lower = word.to_lowercase();
            !(lower.starts_with("http") || lower.contains("t.me/") || lower.starts_with('@') || lower.starts_with('#'))
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// The language code of one post, or [`UNDETERMINED`].
pub fn detect(text: &str) -> &'static str {
    let text = prose(text);
    if text.chars().filter(|c| c.is_alphabetic()).count() < MIN_LETTERS {
        return UNDETERMINED;
    }
    match whatlang::detect(&text) {
        Some(info) if info.is_reliable() || info.confidence() >= MIN_CONFIDENCE => iso_code(info.lang()),
        _ => UNDETERMINED,
    }
}

/// A channel needs this many posts with a known language before its usual
/// languages are named.
pub const MIN_POSTS: i64 = 5;
/// Languages below this share of the posts are left out …
const MIN_SHARE: f64 = 0.15;
/// … and at most this many are named.
const MAX_LANGUAGES: usize = 3;

/// The usual languages of a channel from its per-language post counts: every
/// language with at least [`MIN_SHARE`] of the posts (always the most common
/// one), most common first, with its share rounded to two places.
pub fn usual(counts: &[(String, i64)]) -> Vec<(String, f64)> {
    let total: i64 = counts.iter().map(|(_, count)| count).sum();
    if total < MIN_POSTS {
        return Vec::new();
    }
    let mut sorted: Vec<&(String, i64)> = counts.iter().filter(|(code, _)| code != UNDETERMINED).collect();
    sorted.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    sorted
        .iter()
        .enumerate()
        .filter(|(index, (_, count))| *index == 0 || *count as f64 / total as f64 >= MIN_SHARE)
        .take(MAX_LANGUAGES)
        .map(|(_, (code, count))| (code.clone(), (*count as f64 / total as f64 * 100.0).round() / 100.0))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_common_languages() {
        assert_eq!(detect("Russian forces shelled the city overnight, the regional governor said on Monday."), "en");
        assert_eq!(detect("Die ukrainische Armee hat nach eigenen Angaben mehrere Drohnen über der Stadt abgeschossen."), "de");
        assert_eq!(detect("Вночі російські війська обстріляли місто, повідомив голова обласної військової адміністрації."), "uk");
        assert_eq!(detect("Ночью российские войска нанесли удар по городу, сообщил губернатор области."), "ru");
    }

    #[test]
    fn short_texts_and_links_are_undetermined() {
        assert_eq!(detect("👍"), UNDETERMINED);
        assert_eq!(detect("https://t.me/example/123 @someone #war"), UNDETERMINED);
        assert_eq!(detect("Breaking"), UNDETERMINED);
    }

    #[test]
    fn usual_languages_keep_the_main_ones() {
        let counts = vec![("ru".to_string(), 70), ("en".to_string(), 20), ("uk".to_string(), 5), ("und".to_string(), 5)];
        assert_eq!(usual(&counts), vec![("ru".to_string(), 0.7), ("en".to_string(), 0.2)]);
        assert!(usual(&[("ru".to_string(), 3)]).is_empty());
        // A channel spread over many languages still has its most common one.
        let mixed: Vec<(String, i64)> = ["a", "b", "c", "d", "e", "f", "g", "h"].iter().map(|code| (code.to_string(), 10)).collect();
        assert_eq!(usual(&mixed), vec![("a".to_string(), 0.13)]);
    }
}
