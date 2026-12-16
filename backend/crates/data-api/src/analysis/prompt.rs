//! Prompts for the free LLM and strict parsing of its answers. Pure, so every
//! part is unit-tested; nothing an answer says reaches the database unchecked.

use serde_json::{json, Value};

use super::latin;

/// Primary categories of a channel. Keep in sync with
/// `frontend/src/lib/newsmix/analysis.ts`.
pub const CATEGORIES: [(&str, &str); 10] = [
    ("news", "news channel reporting current events"),
    ("media", "channel of an established media outlet (newspaper, TV, news agency)"),
    ("milblog", "military blogger, war correspondent or soldier's channel"),
    ("osint", "open-source intelligence: geolocation, maps, imagery, equipment losses"),
    ("analysis", "analysis, commentary and opinion"),
    ("aggregator", "mostly reposts and forwards from other channels"),
    ("government", "government, ministry, armed forces, military unit or other state body"),
    ("public_figure", "personal channel of a politician, official or other public figure"),
    ("memes", "memes, satire and humour"),
    ("other", "anything else"),
];

pub fn is_category(value: &str) -> bool {
    CATEGORIES.iter().any(|(key, _)| *key == value)
}

/// What the job knows about a channel before asking.
#[derive(Debug, Clone, Default)]
pub struct ChannelInput {
    pub title: String,
    pub username: Option<String>,
    pub description: Option<String>,
    pub verified: Option<bool>,
    pub subscribers: Option<i64>,
    /// Recent posts, newest first.
    pub posts: Vec<String>,
}

/// Longest post excerpt sent; the sample fits small free models.
pub const POST_CHARS: usize = 320;
/// More prior messages per channel than a single request could hold at full
/// length: the daily request allowance is the scarce resource, so one request
/// should carry as much evidence as the small models can take.
pub const MAX_POSTS: usize = 40;

pub const PROFILE_SYSTEM: &str = "You assess Telegram channels for a news monitoring site that tracks \
the war in Ukraine and other conflicts. Judge only from the information given. Answer with one JSON \
object and nothing else.";

fn excerpt(text: &str, chars: usize) -> String {
    let flat = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if flat.chars().count() <= chars { flat } else { format!("{}…", flat.chars().take(chars).collect::<String>()) }
}

/// The prompt for a channel's profile and factuality rating.
pub fn profile_prompt(channel: &ChannelInput) -> String {
    let categories = CATEGORIES
        .iter()
        .map(|(key, text)| format!("- {key}: {text}"))
        .collect::<Vec<_>>()
        .join("\n");
    let posts = channel
        .posts
        .iter()
        .take(MAX_POSTS)
        .enumerate()
        .map(|(index, text)| format!("[{}] {}", index + 1, excerpt(text, POST_CHARS)))
        .collect::<Vec<_>>()
        .join("\n");
    let verified = match channel.verified {
        Some(true) => "yes",
        Some(false) => "no",
        None => "unknown",
    };
    format!(
        "Channel title: {title}\nUsername: {username}\nTelegram verified mark: {verified}\n\
Subscribers: {subscribers}\nDescription: {description}\n\nRecent posts (newest first):\n{posts}\n\n\
Return a JSON object with these keys:\n\
\"category\": the channel's primary category, exactly one of these keys:\n{categories}\n\
\"official\": true only if this is the official account of a state body, armed forces unit, \
government, ministry, politician in office or an established organisation (e.g. the President of \
Ukraine, the Ukrainian Air Force, a ministry of defence), not a fan or news channel about them.\n\
\"topics\": up to 5 short English topics the channel covers, e.g. \"front line\", \"air defence\", \
\"Russian politics\".\n\
\"factuality\": an integer from 1 to 5 for how factual the posts are: 1 = frequently false or \
fabricated claims, 2 = often misleading, unsourced or propaganda, 3 = mixed, 4 = mostly accurate and \
measured, 5 = consistently factual, sourced and careful.\n\
\"factuality_note\": one or two neutral English sentences explaining the rating, based on the posts.",
        title = excerpt(&channel.title, 128),
        username = channel.username.as_deref().map(|name| format!("@{name}")).unwrap_or_else(|| "none (private)".into()),
        subscribers = channel.subscribers.map(|value| value.to_string()).unwrap_or_else(|| "unknown".into()),
        description = channel.description.as_deref().map(|text| excerpt(text, 600)).unwrap_or_else(|| "none".into()),
    )
}

/// A checked profile answer.
#[derive(Debug, Clone, PartialEq)]
pub struct Profile {
    pub category: String,
    pub official: bool,
    pub topics: Vec<String>,
    pub factuality: i16,
    pub factuality_note: String,
}

/// The first JSON object in a model's reply, which may wrap it in a code fence
/// or add words around it.
pub fn json_object(reply: &str) -> Option<Value> {
    let start = reply.find('{')?;
    let end = reply.rfind('}')?;
    if end <= start {
        return None;
    }
    serde_json::from_str::<Value>(&reply[start..=end]).ok().filter(Value::is_object)
}

fn boolean(value: Option<&Value>) -> Option<bool> {
    match value? {
        Value::Bool(flag) => Some(*flag),
        Value::String(text) => match text.trim().to_lowercase().as_str() {
            "true" | "yes" => Some(true),
            "false" | "no" => Some(false),
            _ => None,
        },
        _ => None,
    }
}

fn integer(value: Option<&Value>) -> Option<i64> {
    match value? {
        Value::Number(number) => number.as_i64().or_else(|| number.as_f64().map(|v| v.round() as i64)),
        Value::String(text) => text.trim().split('/').next()?.trim().parse::<f64>().ok().map(|v| v.round() as i64),
        _ => None,
    }
}

fn plain(text: &str, chars: usize) -> String {
    let flat = text.split_whitespace().collect::<Vec<_>>().join(" ");
    flat.chars().take(chars).collect::<String>().trim().to_string()
}

/// Parse and check a profile answer; `None` when a required part is missing or
/// out of range, so the caller tries another model.
pub fn parse_profile(reply: &str) -> Option<Profile> {
    let object = json_object(reply)?;
    let category = object.get("category")?.as_str()?.trim().to_lowercase().replace([' ', '-'], "_");
    let category = if is_category(&category) { category } else { "other".to_string() };
    let factuality = integer(object.get("factuality"))?;
    if !(1..=5).contains(&factuality) {
        return None;
    }
    let mut topics: Vec<String> = Vec::new();
    for topic in object.get("topics").and_then(Value::as_array).into_iter().flatten() {
        let Some(text) = topic.as_str() else { continue };
        let text = plain(text, 40);
        if !text.is_empty() && !topics.iter().any(|known| known.eq_ignore_ascii_case(&text)) {
            topics.push(text);
        }
        if topics.len() == 5 {
            break;
        }
    }
    let note = plain(object.get("factuality_note").and_then(Value::as_str).unwrap_or(""), 400);
    Some(Profile {
        category,
        official: boolean(object.get("official")).unwrap_or(false),
        topics,
        factuality: factuality as i16,
        factuality_note: note,
    })
}

pub const NAMES_SYSTEM: &str = "You write Telegram channel names in Latin letters for an English and \
German news site. Answer with one JSON object and nothing else.";

/// The prompt for a batch of names; ids are the positions in `names`.
pub fn names_prompt(names: &[String]) -> String {
    let list: Vec<Value> = names
        .iter()
        .enumerate()
        .map(|(index, name)| json!({"id": index.to_string(), "name": name}))
        .collect();
    format!(
        "Give each channel name below in Latin letters. Translate names made of ordinary words into \
English (\"Киберпартизаны BY\" becomes \"Cyberpartisans BY\", \"Новости Донбасса\" becomes \"Donbas News\", \
\"Два майора\" becomes \"Two Majors\"). Transliterate personal names, brands and other proper names \
(\"Рыбарь\" becomes \"Rybar\"). Keep parts that are already Latin, keep acronyms, leave out emoji and decoration, \
use title case and keep it short.\n\nNames:\n{}\n\nReturn a JSON object mapping each id to its Latin name, \
for example {{\"0\": \"Cyberpartisans BY\"}}.",
        Value::Array(list)
    )
}

/// The checked Latin names from a reply, by position. Names that are missing,
/// empty or still non-Latin are left out.
pub fn parse_names(reply: &str, count: usize) -> Vec<(usize, String)> {
    let Some(object) = json_object(reply) else { return Vec::new() };
    let map = object.get("names").filter(|value| value.is_object()).unwrap_or(&object);
    let Some(map) = map.as_object() else { return Vec::new() };
    let mut out: Vec<(usize, String)> = map
        .iter()
        .filter_map(|(key, value)| {
            let index = key.trim().parse::<usize>().ok().filter(|index| *index < count)?;
            let name = latin::clean_name(value.as_str()?)?;
            Some((index, name))
        })
        .collect();
    out.sort();
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_json_inside_a_reply() {
        assert_eq!(json_object("```json\n{\"a\": 1}\n```"), Some(json!({"a": 1})));
        assert_eq!(json_object("Sure! {\"a\": {\"b\": 2}} Hope this helps."), Some(json!({"a": {"b": 2}})));
        assert_eq!(json_object("no json here"), None);
        assert_eq!(json_object("[1, 2]"), None);
    }

    #[test]
    fn parses_a_profile() {
        let reply = r#"{"category": "Milblog", "official": "no", "topics": ["front line", "Front Line", " drones ", 7],
            "factuality": "2/5", "factuality_note": "Mostly unsourced claims."}"#;
        assert_eq!(parse_profile(reply), Some(Profile {
            category: "milblog".into(),
            official: false,
            topics: vec!["front line".into(), "drones".into()],
            factuality: 2,
            factuality_note: "Mostly unsourced claims.".into(),
        }));
    }

    #[test]
    fn unknown_categories_become_other_and_bad_scores_fail() {
        let profile = parse_profile(r#"{"category": "propaganda", "official": true, "factuality": 4}"#).unwrap();
        assert_eq!(profile.category, "other");
        assert!(profile.official);
        assert!(profile.topics.is_empty());
        assert_eq!(parse_profile(r#"{"category": "news", "factuality": 9}"#), None);
        assert_eq!(parse_profile(r#"{"category": "news"}"#), None);
        assert_eq!(parse_profile(r#"{"category": "public figure", "factuality": 3.6}"#).unwrap().category, "public_figure");
    }

    #[test]
    fn the_profile_prompt_names_every_category_and_post() {
        let prompt = profile_prompt(&ChannelInput {
            title: "Повітряні сили ЗСУ".into(),
            username: Some("kpszsu".into()),
            verified: Some(true),
            posts: vec!["First post".into(), "x".repeat(1000)],
            ..ChannelInput::default()
        });
        for (key, _) in CATEGORIES {
            assert!(prompt.contains(&format!("- {key}:")));
        }
        assert!(prompt.contains("[1] First post"));
        assert!(prompt.contains("@kpszsu"));
        assert!(prompt.contains("verified mark: yes"));
        assert!(!prompt.contains(&"x".repeat(POST_CHARS + 1)));
    }

    #[test]
    fn parses_names_by_position() {
        let prompt = names_prompt(&["Киберпартизаны BY".into(), "Рыбарь".into()]);
        assert!(prompt.contains("\"id\":\"0\""));
        let reply = r#"Here you go: {"0": "Cyberpartisans BY 🇧🇾", "1": "Рыбарь", "5": "Out of range", "x": "Bad id"}"#;
        assert_eq!(parse_names(reply, 2), vec![(0, "Cyberpartisans BY".to_string())]);
        assert_eq!(parse_names(r#"{"names": {"1": "Rybar"}}"#, 2), vec![(1, "Rybar".to_string())]);
        assert!(parse_names("nothing", 2).is_empty());
    }
}
