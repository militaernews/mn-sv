//! Destination routing, ported from the Python processor's `destination.py`:
//! a source has a default destination, and a confident classification can
//! override it for the region or topic a post is mainly about.

use std::collections::HashMap;

/// Destinations defined by subject rather than geography. Their sources always
/// post there, and a post mainly about the subject is routed there too.
pub const TOPIC_DESTINATIONS: [(&str, &str); 1] = [(
    "it is interesting",
    "informatics, IT, software, programming, cybersecurity, hacking, data leaks, AI",
)];

/// Short descriptions that teach the classifier the regional buckets.
const REGION_HINTS: [(&str, &str); 6] = [
    ("kaukasus", "Armenia, Azerbaijan, Georgia"),
    ("südamerika", "South America"),
    ("afrika", "Africa"),
    ("ukraine", "Ukraine, Russia-Ukraine war"),
    ("asien", "Asia (China, India, Japan, Korea, SE Asia)"),
    ("naher osten", "Middle East (Syria, Iran, Turkey, Saudi Arabia, Israel, Palestine)"),
];

/// An answer needs at least this confidence to override the default.
pub const MIN_CONFIDENCE: f64 = 0.5;

/// Build the classifier prompt for `text` over the known regions.
pub fn prompt(text: &str, regions: &[String]) -> String {
    // LLMs do not need more than ~500 characters to classify a region.
    let snippet: String = text.chars().take(500).collect::<String>().replace('\n', " ");
    let snippet = snippet.trim();
    let mut out = format!(
        "Classify this news snippet into exactly ONE category: {}.\n\nRegions:\n",
        regions.join(", ")
    );
    for (name, hint) in REGION_HINTS {
        out.push_str(&format!("- {name}: {hint}\n"));
    }
    let topics: String = TOPIC_DESTINATIONS
        .iter()
        .filter(|(name, _)| regions.iter().any(|region| region == name))
        .map(|(name, subject)| format!("- {name}: {subject}\n"))
        .collect();
    if !topics.is_empty() {
        out.push_str(&format!(
            "\nTopics (pick these over a region when the snippet is mainly about the topic):\n{topics}"
        ));
    }
    out.push_str(&format!(
        "\nText: \"{snippet}\"\n\nReturn ONLY JSON: {{\"region\": \"category_name\", \"confidence\": 0.0-1.0}}"
    ));
    out
}

/// Extract `(region, confidence)` from the model's JSON answer, tolerating
/// markdown fences and a missing or non-numeric confidence.
pub fn parse_region(content: &str) -> Option<(String, f64)> {
    let mut body = content;
    if body.contains("```")
        && let (Some(start), Some(end)) = (body.find('{'), body.rfind('}'))
        && start < end
    {
        body = &body[start..=end];
    }
    let data: serde_json::Value = serde_json::from_str(body.trim()).ok()?;
    let region = data
        .get("region")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("")
        .trim()
        .to_lowercase();
    let confidence = data
        .get("confidence")
        .and_then(serde_json::Value::as_f64)
        .unwrap_or(0.0);
    Some((region, confidence))
}

/// The destination to post to: the region's channel when the answer is
/// confident and known, otherwise the source's default.
pub fn route(
    answer: Option<(&str, f64)>,
    destinations: &HashMap<String, i64>,
    default: i64,
) -> i64 {
    match answer {
        Some((region, confidence)) if confidence >= MIN_CONFIDENCE => {
            destinations.get(region).copied().unwrap_or(default)
        }
        _ => default,
    }
}

/// Try the models' answers in order, like the Python fallback: an unusable
/// answer (failed parse) moves on to the next model; a parsed answer ends the
/// loop, kept only when it is confident - a low-confidence first answer means
/// the text is ambiguous, so later models are not asked.
pub fn pick_answer(
    answers: impl IntoIterator<Item = Option<(String, f64)>>,
) -> Option<(String, f64)> {
    for answer in answers {
        if let Some((region, confidence)) = answer {
            return (confidence >= MIN_CONFIDENCE).then_some((region, confidence));
        }
    }
    None
}

/// Whether a destination is one of the subject channels (which always get
/// their sources' posts).
pub fn is_topic_destination(destination: i64, destinations: &HashMap<String, i64>) -> bool {
    TOPIC_DESTINATIONS
        .iter()
        .any(|(name, _)| destinations.get(*name) == Some(&destination))
}

/// What the source says about where its posts go.
pub struct SourceRoute {
    /// The source's default destination.
    pub destination: Option<i64>,
    /// Whether that destination is a subject channel.
    pub topic: bool,
}

/// The destination for a source's post, like the Python `get_destination`:
/// nothing without a source or default, the source's own destination for a
/// subject channel, otherwise the routed one.
pub fn destination_for(source: Option<&SourceRoute>, routed: Option<i64>) -> Option<i64> {
    let source = source?;
    let default = source.destination?;
    if source.topic { Some(default) } else { routed.or(Some(default)) }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn destinations() -> HashMap<String, i64> {
        HashMap::from([("ukraine".to_string(), 1), ("afrika".to_string(), 2)])
    }

    #[test]
    fn prompt_truncates_and_mentions_topics() {
        let long = format!("{}\nsecond line", "x".repeat(600));
        let p = prompt(&long, &["ukraine".to_string(), "it is interesting".to_string()]);
        assert!(p.starts_with("Classify this news snippet into exactly ONE category: ukraine, it is interesting."));
        assert!(p.contains("- ukraine: Ukraine, Russia-Ukraine war"));
        assert!(p.contains("- it is interesting: informatics"));
        // 500 characters at most, newlines flattened.
        let quoted = p.split("Text: \"").nth(1).unwrap().split('"').next().unwrap();
        assert!(quoted.chars().count() <= 500);
        assert!(!quoted.contains('\n'));
    }

    #[test]
    fn parses_json_with_and_without_fences() {
        assert_eq!(parse_region(r#"{"region": "Ukraine", "confidence": 0.8}"#), Some(("ukraine".into(), 0.8)));
        assert_eq!(
            parse_region("```json\n{\"region\":\"afrika\",\"confidence\":0.4}\n```"),
            Some(("afrika".into(), 0.4))
        );
        assert_eq!(parse_region(r#"{"region": "ukraine"}"#), Some(("ukraine".into(), 0.0)));
        assert_eq!(parse_region("not json"), None);
    }

    #[test]
    fn routes_only_confident_known_regions() {
        let map = destinations();
        assert_eq!(route(Some(("ukraine", 0.8)), &map, 9), 1);
        assert_eq!(route(Some(("ukraine", 0.3)), &map, 9), 9);
        assert_eq!(route(Some(("atlantis", 0.9)), &map, 9), 9);
        assert_eq!(route(None, &map, 9), 9);
    }

    #[test]
    fn fallback_keeps_the_first_usable_answer() {
        let answers = vec![
            None,
            Some(("ukraine".to_string(), 0.8)),
            Some(("afrika".to_string(), 0.9)),
        ];
        assert_eq!(pick_answer(answers), Some(("ukraine".to_string(), 0.8)));
    }

    #[test]
    fn a_low_confidence_answer_stops_the_fallback() {
        let answers = vec![
            Some(("ukraine".to_string(), 0.2)),
            Some(("afrika".to_string(), 0.9)),
        ];
        assert_eq!(pick_answer(answers), None);
        assert_eq!(pick_answer(Vec::<Option<(String, f64)>>::new()), None);
    }

    #[test]
    fn topic_destinations_are_recognised() {
        let map = HashMap::from([("it is interesting".to_string(), 3), ("ukraine".to_string(), 1)]);
        assert!(is_topic_destination(3, &map));
        assert!(!is_topic_destination(1, &map));
        assert!(!is_topic_destination(9, &map));
    }

    #[test]
    fn destination_prefers_the_route_but_keeps_the_default() {
        let normal = SourceRoute { destination: Some(7), topic: false };
        assert_eq!(destination_for(Some(&normal), Some(5)), Some(5));
        assert_eq!(destination_for(Some(&normal), None), Some(7));
        let topic = SourceRoute { destination: Some(3), topic: true };
        assert_eq!(destination_for(Some(&topic), Some(5)), Some(3));
        let lost = SourceRoute { destination: None, topic: false };
        assert_eq!(destination_for(Some(&lost), Some(5)), None);
        assert_eq!(destination_for(None, Some(5)), None);
    }
}
