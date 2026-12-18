//! English translations for the channel word cloud, kept in
//! `mn_word_translations` so the free LLM is asked once per word instead of
//! once per visit. Everything degrades to the original words.

use std::collections::HashMap;
use std::sync::atomic::{AtomicI64, Ordering};
use std::sync::Arc;

use serde_json::{json, Value};
use sqlx::Row;

use crate::dbutil::{self, Param};
use crate::AppState;

const SYSTEM: &str = "You translate single words from collected Telegram news posts to English. \
Keep proper nouns and place names. Answer with one line per word.";

/// The prompt asking for one translation per word.
pub fn translation_prompt(words: &[String]) -> String {
    format!(
        "Translate these single words to English. Answer with one line per word, exactly \
         `word = translation`, nothing else:\n{}",
        words.join("\n")
    )
}

/// `word = translation` lines; words lowercased, empty or overlong answers dropped.
pub fn parse_translations(answer: &str) -> Vec<(String, String)> {
    answer
        .lines()
        .filter_map(|line| {
            let (word, english) = line.split_once(['=', ':'])?;
            let word = word.trim().trim_matches('`').to_lowercase();
            let english = english.trim().trim_matches('`').trim_matches('"').to_string();
            if word.is_empty()
                || english.is_empty()
                || english.chars().count() > 60
                || word == english
            {
                return None;
            }
            Some((word, english))
        })
        .collect()
}

/// The rows with their English attached where one is known, ordering kept.
pub fn merge(words: &[(String, i64)], known: &HashMap<String, String>) -> Vec<Value> {
    words
        .iter()
        .map(|(word, count)| {
            let mut row = json!({ "word": word, "count": count });
            if let Some(english) = known.get(word) {
                row["en"] = json!(english);
            }
            row
        })
        .collect()
}

/// Translate the words without a stored English yet, then return the merged rows.
/// The LLM is asked in the background: a slow model must not hold the response,
/// and the next visit finds its answer stored in `mn_word_translations`.
pub async fn translate(state: &Arc<AppState>, words: Vec<(String, i64)>) -> Vec<Value> {
    let list: Vec<String> = words.iter().map(|(word, _)| word.clone()).collect();
    let known = stored(state, &list).await;
    let missing: Vec<String> = list.iter().filter(|word| !known.contains_key(*word)).cloned().collect();
    if !missing.is_empty() && state.llm.is_some() {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|elapsed| elapsed.as_secs() as i64)
            .unwrap_or(0);
        // One background ask per minute: a burst of visits must not queue
        // dozens of LLM calls that all spend the shared daily allowance.
        let last = LAST_FILL.load(Ordering::Relaxed);
        if now - last >= 60 && LAST_FILL.compare_exchange(last, now, Ordering::Relaxed, Ordering::Relaxed).is_ok() {
            let state = Arc::clone(state);
            tokio::spawn(async move { fill_translations(state, missing).await });
        }
    }
    merge(&words, &known)
}

/// Epoch seconds of the last background translation.
static LAST_FILL: AtomicI64 = AtomicI64::new(0);

/// Asks the LLM once for the missing words and stores the answer.
async fn fill_translations(state: Arc<AppState>, missing: Vec<String>) {
    let Some(llm) = &state.llm else { return };
    let asked = llm
        .ask(SYSTEM, &translation_prompt(&missing), |answer| {
            let pairs = parse_translations(answer);
            (!pairs.is_empty()).then_some(pairs)
        })
        .await;
    match asked {
        Ok((_model, pairs)) => store(&state, &pairs).await,
        Err(error) => tracing::debug!(%error, "word translation skipped"),
    }
}

async fn stored(state: &AppState, words: &[String]) -> HashMap<String, String> {
    // The list must bind as a text[]: as JSON text `any($1)` fails, and every
    // visit then asked the LLM again for words it had already translated.
    let lookup = dbutil::query(
        "select word, english from mn_word_translations where word = any($1)",
        vec![Param::TextArray(words.to_vec())],
    );
    match lookup.fetch_all(&state.pool).await {
        Ok(rows) => rows.iter().map(|row| (row.get(0), row.get(1))).collect(),
        Err(_) => HashMap::new(),
    }
}

async fn store(state: &AppState, pairs: &[(String, String)]) {
    if pairs.is_empty() {
        return;
    }
    // One statement for the whole answer instead of one round trip per word.
    let (words, english): (Vec<String>, Vec<String>) = pairs.iter().cloned().unzip();
    let insert = dbutil::query(
        "insert into mn_word_translations (word, english)
         select * from unnest($1::text[], $2::text[]) on conflict (word) do nothing",
        vec![Param::TextArray(words), Param::TextArray(english)],
    );
    if let Err(error) = insert.execute(&state.pool).await {
        tracing::debug!(%error, "storing word translations failed");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn prompt_lists_one_word_per_line() {
        let prompt = translation_prompt(&["ukraine".into(), "drone".into()]);
        assert!(prompt.ends_with("ukraine\ndrone"));
        assert!(prompt.contains("word = translation"));
    }

    #[test]
    fn parses_equals_and_colon_lines_and_drops_junk() {
        let pairs = parse_translations(
            "ukraine = Ukraine\ndrone: drone\nmissile = guided missile\n= empty\nx = way too long answer that goes on and on and on and on and on and on and on\n",
        );
        assert_eq!(
            pairs,
            vec![
                ("ukraine".to_string(), "Ukraine".to_string()),
                ("missile".to_string(), "guided missile".to_string())
            ]
        );
    }

    #[test]
    fn merge_keeps_order_and_only_adds_known_english() {
        let words = vec![("ukraine".to_string(), 4), ("drone".to_string(), 2)];
        let known = HashMap::from([("ukraine".to_string(), "Ukraine".to_string())]);
        let rows = merge(&words, &known);
        assert_eq!(rows[0]["word"], "ukraine");
        assert_eq!(rows[0]["en"], "Ukraine");
        assert_eq!(rows[0]["count"], 4);
        assert!(rows[1].get("en").is_none());
    }
}
