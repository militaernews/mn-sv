//! German translation for posts the processor publishes to the destination
//! channels: sources write in many languages, the destinations are German.
//!
//! Providers are tried in order — DeepL, Google Translate, a local
//! LibreTranslate (when `LIBRETRANSLATE_URL` is set) and free OpenRouter
//! models — and the first usable result wins. A result counts as usable when
//! it is non-empty, not an error page, keeps a sane share of the source
//! length, is not the source handed back unchanged (unless the provider
//! itself detected German) and does not stay in the source's non-Latin
//! script. When every provider fails the caller gets an error and drops the
//! post: publishing the original would put a foreign-language post in front
//! of German readers, which is exactly the failure this step exists to stop.
//!
//! Text that already looks German is returned unchanged, so German sources
//! cost no provider calls and are not lost to a provider outage.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use anyhow::{Result, anyhow};
use serde_json::{Value, json};

const DEEPL_FREE: &str = "https://api-free.deepl.com/v2/translate";
const DEEPL_PRO: &str = "https://api.deepl.com/v2/translate";
const GOOGLE_URL: &str = "https://translate.googleapis.com/translate_a/single";
const GOOGLE_COOLDOWN: Duration = Duration::from_secs(10 * 60);
const CHUNK_MAX: usize = 3500;

/// Free OpenRouter models for the last-resort LLM translation, in order.
const LLM_MODELS: [&str; 6] = [
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3-super-120b-a12b:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "nvidia/nemotron-3.5-lightning:free",
    "google/gemma-4-26b-a4b-it:free",
    "liquid/lfm-2.5-2.6b:free",
];

/// Free web endpoints occasionally answer with their error page instead of a
/// translation; treat those as failures so the cascade moves on.
const ERROR_MARKERS: [&str; 8] = [
    "Error 500",
    "That's an error",
    "That’s an error",
    "IS AN INVALID SOURCE LANGUAGE",
    "INVALID TARGET LANGUAGE",
    "PLEASE SELECT TWO DISTINCT LANGUAGES",
    "MYMEMORY WARNING",
    "QUERY LENGTH LIMIT EXCEEDED",
];

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Script {
    Latin,
    Cyrillic,
    Arabic,
    Greek,
    Hebrew,
    Cjk,
}

fn script_of(c: char) -> Option<Script> {
    match c {
        'a'..='z' | 'A'..='Z' | '\u{00C0}'..='\u{00FF}' if c != '×' && c != '÷' => {
            Some(Script::Latin)
        }
        '\u{0400}'..='\u{04FF}' => Some(Script::Cyrillic),
        '\u{0590}'..='\u{05FF}' => Some(Script::Hebrew),
        '\u{0600}'..='\u{06FF}' | '\u{0750}'..='\u{077F}' | '\u{FB50}'..='\u{FDFF}' => {
            Some(Script::Arabic)
        }
        '\u{0370}'..='\u{03FF}' => Some(Script::Greek),
        '\u{3040}'..='\u{30FF}'
        | '\u{3400}'..='\u{4DBF}'
        | '\u{4E00}'..='\u{9FFF}'
        | '\u{AC00}'..='\u{D7AF}' => Some(Script::Cjk),
        _ => None,
    }
}

/// The dominant script of a text among its letters, and that script's share.
fn dominant_script(text: &str) -> (Option<Script>, f64) {
    let mut counts = [0usize; 6];
    let mut letters = 0usize;
    for c in text.chars() {
        if let Some(script) = script_of(c) {
            counts[script as usize] += 1;
            letters += 1;
        }
    }
    if letters == 0 {
        return (None, 0.0);
    }
    let mut idx = 0;
    let mut best = 0;
    for (i, &n) in counts.iter().enumerate() {
        if n > best {
            idx = i;
            best = n;
        }
    }
    let script = match idx {
        0 => Script::Latin,
        1 => Script::Cyrillic,
        2 => Script::Arabic,
        3 => Script::Greek,
        4 => Script::Hebrew,
        _ => Script::Cjk,
    };
    (Some(script), best as f64 / letters as f64)
}

const GERMAN_WORDS: [&str; 51] = [
    "der", "die", "das", "den", "dem", "des", "und", "ist", "sind", "war", "ein", "eine", "einer",
    "eines", "mit", "von", "zu", "im", "am", "für", "auf", "nicht", "sich", "aus", "bei", "nach",
    "wird", "auch", "als", "wie", "aber", "wenn", "nur", "noch", "an", "in", "es", "er", "sie",
    "wir", "ihr", "ihre", "seine", "über", "unter", "zwischen", "während", "gegen", "ohne",
    "durch", "beim",
];
const ENGLISH_WORDS: [&str; 26] = [
    "the", "and", "is", "are", "was", "were", "of", "to", "for", "on", "with", "by", "at", "from",
    "has", "have", "will", "been", "it", "this", "that", "over", "after", "before", "its", "their",
];

fn function_word_counts(text: &str) -> (usize, usize) {
    let mut german = 0;
    let mut english = 0;
    for token in text.to_lowercase().split(|c: char| !c.is_alphabetic()) {
        if token.is_empty() {
            continue;
        }
        if GERMAN_WORDS.contains(&token) {
            german += 1;
        } else if ENGLISH_WORDS.contains(&token) {
            english += 1;
        }
    }
    (german, english)
}

/// Whether the text is confidently German already: a ß, or German function
/// words clearly outnumbering English ones. Short texts without function
/// words stay unclassified and go through the providers, whose own language
/// detection then decides.
pub fn looks_german(text: &str) -> bool {
    if text.contains('ß') {
        return true;
    }
    let (german, english) = function_word_counts(text);
    if german >= 3 && german > english {
        return true;
    }
    let umlauts = text
        .chars()
        .filter(|&c| matches!(c, 'ä' | 'ö' | 'ü' | 'Ä' | 'Ö' | 'Ü'))
        .count();
    umlauts >= 2 && german >= english && german >= 1
}

/// Providers that translate HTML wrap plain text in `<body>` tags
/// (LibreTranslate answers `format=html` requests that way); drop the wrapper
/// so it never reaches the destination as visible markup.
fn unwrap_html(candidate: &str) -> String {
    if !candidate.contains("<body") && !candidate.contains("</body>") {
        return candidate.to_string();
    }
    let mut out = String::with_capacity(candidate.len());
    let mut rest = candidate;
    while let Some(start) = rest.find("<body") {
        out.push_str(&rest[..start]);
        match rest[start..].find('>') {
            Some(end) => rest = &rest[start + end + 1..],
            None => break,
        }
    }
    out.push_str(rest);
    out.replace("</body>", "").trim().to_string()
}

/// German terminology the editors want used consistently: every variant is
/// replaced with the first spelling.
const GERMAN_TERMS: &[(&str, &[&str])] = &[("Luftverteidigung", &["Flugabwehr"])];

/// Unify the variants of [`GERMAN_TERMS`] in a German text.
fn normalize_german(text: &str) -> String {
    GERMAN_TERMS
        .iter()
        .flat_map(|(preferred, variants)| variants.iter().map(move |variant| (*variant, *preferred)))
        .fold(text.to_string(), |text, (variant, preferred)| {
            replace_term(&text, variant, preferred)
        })
}

/// Case-insensitive replacement of one German term, keeping the source's
/// capitalization of the first letter and adding the linking "s" for compounds
/// (`Flugabwehrsystem` -> `Luftverteidigungssystem`).
fn replace_term(text: &str, from: &str, to: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let from_lower: Vec<char> = from.chars().flat_map(char::to_lowercase).collect();
    let mut out = String::with_capacity(text.len());
    let mut i = 0;
    while i < chars.len() {
        let matches = i + from_lower.len() <= chars.len()
            && chars[i..i + from_lower.len()]
                .iter()
                .zip(&from_lower)
                .all(|(c, f)| c.to_lowercase().eq(std::iter::once(*f)));
        if !matches {
            out.push(chars[i]);
            i += 1;
            continue;
        }
        for (j, c) in to.chars().enumerate() {
            if j == 0 && chars[i].is_uppercase() {
                out.extend(c.to_uppercase());
            } else {
                out.extend(c.to_lowercase());
            }
        }
        i += from_lower.len();
        // Compounds need the linking "s": Luftverteidigung + System.
        if chars.get(i).is_some_and(|c| c.is_alphabetic()) {
            out.push('s');
        }
    }
    out
}

/// Whether a provider result may be published as the German translation.
fn acceptable(candidate: &str, source: &str) -> bool {
    let candidate = candidate.trim();
    if candidate.is_empty() {
        return false;
    }
    if ERROR_MARKERS
        .iter()
        .any(|marker| candidate.contains(marker))
    {
        return false;
    }
    let source_chars = source.chars().count();
    if source_chars > 120 && candidate.chars().count() * 2 < source_chars {
        return false;
    }
    let (source_script, source_share) = dominant_script(source);
    let (candidate_script, candidate_share) = dominant_script(candidate);
    if source_share > 0.5
        && candidate_script == source_script
        && candidate_share > 0.5
        && source_script != Some(Script::Latin)
    {
        // Still written in the source's non-Latin script: not translated.
        return false;
    }
    if source_script != Some(Script::Cjk)
        && candidate_script == Some(Script::Cjk)
        && candidate_share > 0.1
    {
        // CJK contamination (seen from small local models guessing scripts).
        return false;
    }
    if candidate.to_lowercase() == source.trim().to_lowercase() {
        // The source handed back unchanged — only plausible when the source
        // is German or the scripts and function words give no away signal.
        let (german, english) = function_word_counts(source);
        if english > german || (source_share > 0.5 && source_script != Some(Script::Latin)) {
            return false;
        }
    }
    true
}

/// Split a post into chunks of at most [`CHUNK_MAX`] chars at paragraph
/// boundaries (a single huge paragraph is cut at a sentence or word break),
/// so each provider call stays well inside its limits. Joining the chunks
/// with a blank line rebuilds the post.
fn chunk_text(text: &str) -> Vec<String> {
    let mut chunks: Vec<String> = Vec::new();
    let mut current = String::new();
    for paragraph in text.split("\n\n") {
        if paragraph.chars().count() > CHUNK_MAX {
            if !current.is_empty() {
                chunks.push(std::mem::take(&mut current));
            }
            chunks.extend(split_long(paragraph));
            continue;
        }
        let needed = paragraph.chars().count() + if current.is_empty() { 0 } else { 2 };
        if !current.is_empty() && current.chars().count() + needed > CHUNK_MAX {
            chunks.push(std::mem::take(&mut current));
        }
        if !current.is_empty() {
            current.push_str("\n\n");
        }
        current.push_str(paragraph);
    }
    if !current.is_empty() || chunks.is_empty() {
        chunks.push(current);
    }
    chunks
}

fn split_long(paragraph: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut rest = paragraph;
    while rest.chars().count() > CHUNK_MAX {
        let cut = rest
            .char_indices()
            .take_while(|(i, _)| *i <= CHUNK_MAX)
            .map(|(i, c)| (i, c))
            .collect::<Vec<_>>();
        // Prefer the last sentence end, then the last space, inside the budget.
        let prefix: String = cut.iter().map(|(_, c)| *c).collect();
        let break_at = [". ", "! ", "? ", "\n"]
            .iter()
            .filter_map(|sep| prefix.rfind(sep).map(|i| i + sep.len()))
            .chain(prefix.rfind(' ').map(|i| i + 1))
            .max()
            .filter(|&i| i > 0)
            .unwrap_or(CHUNK_MAX.min(prefix.len()));
        let (head, tail) = rest.split_at(break_at.min(rest.len()));
        out.push(head.trim_end().to_string());
        rest = tail.trim_start();
    }
    if !rest.is_empty() {
        out.push(rest.to_string());
    }
    out
}

/// The translation providers behind one reqwest client; keys are optional per
/// provider, and a provider without a key is simply skipped.
pub struct Translator {
    http: reqwest::Client,
    deepl_key: Option<String>,
    openrouter_key: Option<String>,
    libretranslate_url: Option<String>,
    google_blocked_until: Mutex<Option<Instant>>,
}

impl Translator {
    pub fn new(
        http: reqwest::Client,
        deepl_key: Option<String>,
        openrouter_key: Option<String>,
        libretranslate_url: Option<String>,
    ) -> Self {
        Self {
            http,
            deepl_key,
            openrouter_key,
            libretranslate_url,
            google_blocked_until: Mutex::new(None),
        }
    }

    /// Translate a post to German. Ok with the translation (the original text
    /// when it already looks German); Err when no provider produced a usable
    /// translation, so the caller can drop the post instead of publishing
    /// the original language to a German channel.
    pub async fn to_german(&self, text: &str) -> Result<String> {
        if looks_german(text) {
            tracing::debug!(
                chars = text.chars().count(),
                "text looks German, skipping translation"
            );
            return Ok(normalize_german(text));
        }
        let mut translated = Vec::new();
        for chunk in chunk_text(text) {
            if chunk.trim().is_empty() {
                translated.push(chunk);
                continue;
            }
            translated.push(self.translate_chunk(&chunk).await?);
        }
        Ok(normalize_german(&translated.join("\n\n")))
    }

    async fn translate_chunk(&self, text: &str) -> Result<String> {
        let mut failures: Vec<String> = Vec::new();

        if let Some(key) = &self.deepl_key {
            match self.deepl(key, text).await {
                Some((candidate, detected))
                    if acceptable(&candidate, text) || detected.as_deref() == Some("DE") =>
                {
                    tracing::info!(
                        provider = "deepl",
                        chars = text.chars().count(),
                        "translated post to German"
                    );
                    return Ok(unwrap_html(candidate.trim()));
                }
                Some(_) => failures.push("deepl: unusable result".into()),
                None => failures.push("deepl: request failed".into()),
            }
        }

        match self.google(text).await {
            Some((candidate, detected))
                if acceptable(&candidate, text) || detected.as_deref() == Some("de") =>
            {
                tracing::info!(
                    provider = "google",
                    chars = text.chars().count(),
                    "translated post to German"
                );
                return Ok(unwrap_html(candidate.trim()));
            }
            Some(_) => failures.push("google: unusable result".into()),
            None => failures.push("google: request failed".into()),
        }

        if let Some(url) = &self.libretranslate_url {
            match self.libretranslate(url, text).await {
                Some(candidate) if acceptable(&candidate, text) => {
                    tracing::info!(
                        provider = "libretranslate",
                        chars = text.chars().count(),
                        "translated post to German"
                    );
                    return Ok(unwrap_html(candidate.trim()));
                }
                Some(_) => failures.push("libretranslate: unusable result".into()),
                None => failures.push("libretranslate: request failed".into()),
            }
        }

        if let Some(key) = &self.openrouter_key {
            match self.llm(key, text).await {
                Some(candidate) if acceptable(&candidate, text) => {
                    tracing::info!(
                        provider = "openrouter llm",
                        chars = text.chars().count(),
                        "translated post to German"
                    );
                    return Ok(unwrap_html(candidate.trim()));
                }
                Some(_) => failures.push("openrouter llm: unusable result".into()),
                None => failures.push("openrouter llm: request failed".into()),
            }
        }

        Err(anyhow!(
            "all translation providers failed: {}",
            failures.join("; ")
        ))
    }

    /// DeepL REST: `(text, detected source language)` on an HTTP success.
    async fn deepl(&self, key: &str, text: &str) -> Option<(String, Option<String>)> {
        let url = if key.ends_with(":fx") {
            DEEPL_FREE
        } else {
            DEEPL_PRO
        };
        let form = [
            ("text", text),
            ("target_lang", "DE"),
            ("preserve_formatting", "1"),
        ];
        let response = self
            .http
            .post(url)
            .timeout(Duration::from_secs(20))
            .header("Authorization", format!("DeepL-Auth-Key {key}"))
            .form(&form)
            .send()
            .await
            .ok()?;
        if !response.status().is_success() {
            tracing::warn!(status = %response.status(), "deepl translation failed");
            return None;
        }
        let body: Value = response.json().await.ok()?;
        let first = body.pointer("/translations/0")?;
        let translated = first.pointer("/text")?.as_str()?.to_string();
        let detected = first
            .pointer("/detected_source_language")
            .and_then(Value::as_str)
            .map(str::to_string);
        Some((translated, detected))
    }

    /// Google's JSON endpoint (the one the browser extension uses):
    /// `(text, detected source language)` on success. A 429 parks the
    /// provider for a while instead of hammering it on every chunk.
    async fn google(&self, text: &str) -> Option<(String, Option<String>)> {
        if self
            .google_blocked_until
            .lock()
            .unwrap()
            .is_some_and(|until| Instant::now() < until)
        {
            return None;
        }
        let url = format!("{GOOGLE_URL}?client=gtx&sl=auto&tl=de&dt=t");
        let response = self
            .http
            .post(url)
            .timeout(Duration::from_secs(20))
            .form(&[("q", text)])
            .send()
            .await
            .ok()?;
        if response.status() == reqwest::StatusCode::TOO_MANY_REQUESTS {
            *self.google_blocked_until.lock().unwrap() = Some(Instant::now() + GOOGLE_COOLDOWN);
            tracing::warn!("google translation rate-limited, cooling down");
            return None;
        }
        if !response.status().is_success() {
            tracing::warn!(status = %response.status(), "google translation failed");
            return None;
        }
        let body: Value = response.json().await.ok()?;
        let segments = body.get(0)?.as_array()?;
        let mut translated = String::new();
        for segment in segments {
            if let Some(part) = segment.get(0).and_then(Value::as_str) {
                translated.push_str(part);
            }
        }
        if translated.is_empty() {
            return None;
        }
        let detected = body.get(2).and_then(Value::as_str).map(str::to_string);
        Some((translated, detected))
    }

    /// A self-hosted LibreTranslate instance, translation only.
    async fn libretranslate(&self, base: &str, text: &str) -> Option<String> {
        let url = format!("{}/translate", base.trim_end_matches('/'));
        let response = self
            .http
            .post(url)
            .timeout(Duration::from_secs(30))
            .json(&json!({"q": text, "source": "auto", "target": "de", "format": "text"}))
            .send()
            .await
            .ok()?;
        if !response.status().is_success() {
            tracing::warn!(status = %response.status(), "libretranslate failed");
            return None;
        }
        let body: Value = response.json().await.ok()?;
        body.pointer("/translatedText")
            .and_then(Value::as_str)
            .map(str::to_string)
    }

    /// Last resort: free OpenRouter chat models, told to reply with only the
    /// translation.
    async fn llm(&self, key: &str, text: &str) -> Option<String> {
        let prompt = format!(
            "Translate the following text into German. Preserve any HTML tags exactly as-is \
             and reply with ONLY the translation, no comments or explanations. \
             Use \"Luftverteidigung\", never \"Flugabwehr\".\n\n{text}"
        );
        let max_tokens = ((text.chars().count() / 2) + 256).clamp(256, 2000) as u64;
        for model in LLM_MODELS {
            let body = json!({
                "model": model,
                "messages": [{ "role": "user", "content": prompt }],
                "temperature": 0.2,
                "max_tokens": max_tokens,
            });
            let response = self
                .http
                .post("https://openrouter.ai/api/v1/chat/completions")
                .timeout(Duration::from_secs(30))
                .bearer_auth(key)
                .header("HTTP-Referer", "https://github.com/militaernews/mn-sv")
                .header("X-Title", "MilitärNews translation")
                .json(&body)
                .send()
                .await;
            let response = match response {
                Ok(response) if response.status().is_success() => response,
                Ok(response) => {
                    tracing::warn!(model, status = %response.status(), "llm translation failed");
                    continue;
                }
                Err(error) => {
                    tracing::warn!(model, %error, "llm translation failed");
                    continue;
                }
            };
            let parsed: Value = match response.json().await {
                Ok(parsed) => parsed,
                Err(_) => continue,
            };
            if let Some(translated) = crate::llm::content_of(&parsed) {
                return Some(translated);
            }
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn html_body_wrappers_are_dropped() {
        assert_eq!(unwrap_html("Hallo Welt"), "Hallo Welt");
        assert_eq!(
            unwrap_html("<body translator=\"no\">Hallo Welt"),
            "Hallo Welt"
        );
        assert_eq!(
            unwrap_html("<body><body translator=\"no\">Hallo</body>"),
            "Hallo"
        );
        // The source's own markup is untouched: only body tags are dropped.
        assert_eq!(
            unwrap_html("<a href='x'>Hallo</a>"),
            "<a href='x'>Hallo</a>"
        );
    }

    #[test]
    fn air_defence_terms_are_unified() {
        assert_eq!(normalize_german("Die Flugabwehr wurde verstärkt."), "Die Luftverteidigung wurde verstärkt.");
        assert_eq!(normalize_german("die flugabwehr"), "die luftverteidigung");
        // Compounds keep their grammar with the linking "s".
        assert_eq!(normalize_german("Ein Flugabwehrsystem"), "Ein Luftverteidigungssystem");
        assert_eq!(normalize_german("Flugabwehrraketen"), "Luftverteidigungsraketen");
        // Already consistent text is untouched.
        assert_eq!(normalize_german("Die Luftverteidigung"), "Die Luftverteidigung");
        assert_eq!(normalize_german("Kein Begriff hier"), "Kein Begriff hier");
    }

    #[test]
    fn german_text_is_recognised() {
        assert!(looks_german(
            "Die ukrainischen Truppen haben in der Nacht ein Munitionslager angegriffen"
        ));
        assert!(looks_german(
            "Russland meldet, dass die eigenen Verluste deutlich geringer sind als im Westen dargestellt wird"
        ));
        assert!(looks_german("Große Schäden nach dem Angriff auf die Stadt"));
        assert!(!looks_german(
            "Russian troops attacked a depot near the front line during the night"
        ));
        assert!(!looks_german(
            "Українські війська атакували склад боєприпасів"
        ));
        assert!(!looks_german(""));
    }

    #[test]
    fn unusable_results_are_rejected() {
        let german_source = "Die russischen Truppen haben gestern Nacht die Stadt angegriffen und viele Haeuser zerstoert";
        // An echo of this German-looking source is acceptable (provider detected de).
        assert!(acceptable(german_source, german_source));

        let ukrainian = "Українські війська атакували склад боєприпасів уночі";
        assert!(
            !acceptable(ukrainian, ukrainian),
            "cyrillic echo must be rejected"
        );

        let english =
            "Russian troops attacked the depot during the night and destroyed it completely";
        assert!(
            !acceptable(english, english),
            "english echo must be rejected"
        );

        assert!(acceptable(
            "Russische Truppen griffen das Depot an und zerstörten es vollständig",
            english
        ));
        assert!(!acceptable("", english));
        assert!(!acceptable("Error 500", english));
        // Drastically shortened results are truncated garbage, not translations.
        assert!(!acceptable("Kurz.", &"word ".repeat(60)));
        // A result still in the source script is no translation.
        let arabic = "هاجمت القوات الروسية مستودع الذخيرة ليلة أمس ودمرته بالكامل";
        assert!(!acceptable(arabic, arabic));
        assert!(acceptable(
            "Russische Truppen trafen das Munitionslager und zerstörten es",
            arabic
        ));
    }

    #[test]
    fn chunking_keeps_paragraphs_together() {
        let text = "First paragraph.";
        assert_eq!(chunk_text(text), vec![text.to_string()]);

        let many = (0..200)
            .map(|i| format!("Paragraph {i} with some words in it"))
            .collect::<Vec<_>>()
            .join("\n\n");
        let chunks = chunk_text(&many);
        assert!(chunks.len() > 1);
        assert!(chunks.iter().all(|c| c.chars().count() <= CHUNK_MAX));
        assert_eq!(chunks.join("\n\n"), many);
    }

    #[test]
    fn chunking_splits_one_huge_paragraph() {
        let text = "Satz. ".repeat(2000);
        let chunks = chunk_text(&text);
        assert!(chunks.len() > 1);
        assert!(chunks.iter().all(|c| c.chars().count() <= CHUNK_MAX + 6));
        assert!(chunks.join(" ").contains("Satz."));
    }
}
