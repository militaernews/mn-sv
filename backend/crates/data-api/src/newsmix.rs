//! Newsmix REST operations. Only whitelisted columns are ever written.

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, LazyLock};

use axum::extract::{Path, Query, State};
use axum::response::Response;
use axum::Json;
use serde_json::{json, Map, Value};

use sqlx::Row;

use crate::dbutil::{self, ApiResult, Param, Rows};
use crate::dbutil::{all, execute};
use crate::{engagement, insights, respcache, AppState};
use mn_core::http;

type Params = HashMap<String, String>;

const SOURCE_FIELDS: &str = "s.channel_id AS \"channelId\", s.channel_name AS \"channelName\", \
    s.destination, s.api_id AS \"apiId\", \
    s.display_name AS \"displayName\", s.username, s.bias, s.language, s.invite, s.avatar AS \"avatarFileId\", \
    s.description, s.rating, s.is_active AS \"isActive\", s.is_spread AS \"isSpread\", \
    s.reliability, s.reliability_note AS \"reliabilityNote\", s.reliability_at AS \"reliabilityAt\", \
    d.name AS \"destinationName\", a.name AS \"accountName\", s.language, \
    s.category, s.official, an.category AS \"suggestedCategory\", an.official AS \"suggestedOfficial\", \
    an.topics, an.languages AS \"postLanguages\", an.factuality, an.factuality_note AS \"factualityNote\", \
    an.model AS \"analysisModel\", an.analysed_at AS \"analysedAt\", \
    an.original_name AS \"originalName\"";
const SOURCE_JOINS: &str = "from sources s \
    left join destinations d on s.destination = d.channel_id \
    left join accounts a on s.api_id = a.account_id \
    left join mn_channel_analysis an on an.channel_id = s.channel_id";

fn writable(table: &str, values: &Map<String, Value>) -> Map<String, Value> {
    let allowed: &[&str] = match table {
        "sources" => &["channel_id", "channel_name", "display_name", "username", "bias", "language",
            "invite", "api_id", "description", "rating", "destination", "detail_id", "is_active",
            "is_spread", "avatar", "reliability", "reliability_note", "reliability_at", "category", "official"],
        "users" => &["id", "email", "telegram_id", "username", "picture", "is_admin", "created_at"],
        "sessions" => &["id", "user_id", "expires_at"],
        "files" => &["id", "key", "file_name", "content_type", "size_bytes", "uploaded_by", "uploaded_at"],
        "pending_edits" => &["id", "channel_id", "user_id", "channel_name", "username", "bias", "invite",
            "avatar", "bloats", "status", "created_at", "reviewed_at", "reviewed_by"],
        "pending_creations" => &["id", "user_id", "channel_id", "channel_name", "username", "bias", "invite",
            "avatar", "bloats", "status", "created_at", "reviewed_at", "reviewed_by"],
        _ => &[],
    };
    // Callers send camelCase keys (`displayName`); columns are snake_case.
    values.iter().map(|(key, value)| (snake(key), value))
        .filter(|(key, _)| allowed.contains(&key.as_str()))
        .map(|(key, value)| (key, value.clone())).collect()
}

fn snake(key: &str) -> String {
    let mut out = String::with_capacity(key.len() + 4);
    for c in key.chars() {
        if c.is_ascii_uppercase() {
            out.push('_');
            out.push(c.to_ascii_lowercase());
        } else {
            out.push(c);
        }
    }
    out
}



/// One client for the Qdrant figures: it keeps its connections and TLS setup
/// between requests instead of building both again on every call.
static QDRANT_HTTP: LazyLock<Option<reqwest::Client>> = LazyLock::new(|| {
    reqwest::Client::builder().timeout(std::time::Duration::from_secs(5)).build().ok()
});

/// Column types per table. The schema is fixed while the service runs, so the
/// information_schema query runs once per table instead of once per write.
static COLUMN_TYPES: LazyLock<std::sync::Mutex<HashMap<String, HashMap<String, String>>>> =
    LazyLock::new(Default::default);

/// sqlx sends every parameter with an explicit type, so bind values must
/// match the target column (text does not compare to `integer`, nor assign
/// to `timestamptz`). Read the real column types once per statement.
async fn column_types(state: &Arc<AppState>, table: &str) -> ApiResult<HashMap<String, String>> {
    if let Some(types) = COLUMN_TYPES.lock().unwrap().get(table) {
        return Ok(types.clone());
    }
    let rows = all(state,
        "select column_name::text, data_type::text from information_schema.columns where table_name=$1",
        vec![json!(table)]).await?;
    let types: HashMap<String, String> =
        rows.iter().map(|row| (row.get::<String, _>(0), row.get::<String, _>(1))).collect();
    // Only remember a table that exists: a missing one may still be created later.
    if !types.is_empty() {
        COLUMN_TYPES.lock().unwrap().insert(table.to_string(), types.clone());
    }
    Ok(types)
}

fn kind<'a>(types: &'a HashMap<String, String>, column: &str) -> &'a str {
    types.get(column).map(String::as_str).unwrap_or("text")
}

fn typed_param(kind: &str, value: &Value) -> Param {
    // Query strings arrive as text; accept numeric text for numeric columns.
    let int = || value.as_i64().or_else(|| value.as_str().and_then(|v| v.trim().parse().ok())).unwrap_or(0);
    let float = || value.as_f64().or_else(|| value.as_str().and_then(|v| v.trim().parse().ok())).unwrap_or(0.0);
    match kind {
        "bigint" if value.is_null() => Param::NullI64,
        "integer" | "smallint" if value.is_null() => Param::NullI32,
        "timestamp with time zone" if value.is_null() => Param::NullTimestamptz,
        "boolean" if value.is_null() => Param::NullBool,
        "bigint" => Param::I64(int()),
        "integer" | "smallint" => Param::I32(int() as i32),
        "real" => Param::F32(float() as f32),
        "double precision" | "numeric" => Param::F64(float()),
        "boolean" => Param::Bool(value.as_bool().unwrap_or(false)),
        "timestamp with time zone" => Param::Timestamptz(value.as_str()
            .and_then(|text| chrono::DateTime::parse_from_rfc3339(text).ok())
            .map(|date| date.with_timezone(&chrono::Utc))
            .unwrap_or_else(chrono::Utc::now)),
        "json" | "jsonb" => Param::Text(value.to_string()),
        _ if value.is_null() => Param::Null,
        _ if value.is_boolean() => Param::Bool(value.as_bool().unwrap_or(false)),
        _ if value.is_i64() || value.is_u64() => Param::I64(value.as_i64().unwrap_or(0)),
        _ if value.is_number() => Param::F64(value.as_f64().unwrap_or(0.0)),
        _ => Param::Text(value.as_str().unwrap_or("").to_string()),
    }
}

fn placeholder(index: usize, kind: &str) -> String {
    let cast = match kind { "json" | "jsonb" => "::jsonb", _ => "" };
    format!("${index}{cast}")
}

async fn insert(state: &Arc<AppState>, table: &str, data: &Map<String, Value>) -> ApiResult<()> {
    let values = writable(table, data);
    if values.is_empty() { return Ok(()); }
    let types = column_types(state, table).await?;
    let columns: Vec<&str> = values.keys().map(String::as_str).collect();
    let placeholders = columns.iter().enumerate()
        .map(|(index, name)| placeholder(index + 1, kind(&types, name)))
        .collect::<Vec<_>>().join(", ");
    let sql = format!("insert into {table} ({}) values ({placeholders})", columns.join(", "));
    let params = values.iter().map(|(name, value)| typed_param(kind(&types, name), value)).collect();
    dbutil::query(&sql, params).execute(&state.pool).await?;
    Ok(())
}

async fn update(state: &Arc<AppState>, table: &str, data: &Map<String, Value>, key_column: &str, key: Value) -> ApiResult<()> {
    let values = writable(table, data);
    if values.is_empty() { return Ok(()); }
    let types = column_types(state, table).await?;
    let assignments = values.keys().enumerate()
        .map(|(index, name)| format!("{name}={}", placeholder(index + 1, kind(&types, name))))
        .collect::<Vec<_>>().join(", ");
    let mut params: Vec<Param> = values.iter()
        .map(|(name, value)| typed_param(kind(&types, name), value))
        .collect();
    params.push(typed_param(kind(&types, key_column), &key));
    let sql = format!("update {table} set {assignments} where {key_column}=${}", params.len());
    dbutil::query(&sql, params).execute(&state.pool).await?;
    Ok(())
}

fn one<'a>(query: &'a Params, key: &str) -> Option<&'a str> {
    query.get(key).map(String::as_str)
}

fn rows_json(rows: &Rows) -> Value { dbutil::rows_to_json(rows) }

/// Very common words across the languages Newsmix collects; they say nothing
/// about a channel. One merged list keeps the filter cheap and predictable.
static STOPWORDS: LazyLock<HashSet<&'static str>> = LazyLock::new(|| {
    "the and for that with this from have are was were will would can could should not you your \
     our their they them there here what when where which who how why all any both each few more \
     most other some such only own same than too very just about into over under again further \
     once during before after above below between out off then also has had been its it's don't \
     does did doing new one two get got may might must shall \
     der die das den dem des ein eine einer eines einem einen und oder aber nicht mit von zu im in \
     am an auf aus bei nach vor über unter durch gegen ohne um ist sind war waren wird werden \
     wurde wurden hat haben hatte hatten kann können muss müssen soll sollen will wollen ich du er \
     sie es wir ihr mein dein sein ihre unser eure auch noch nur schon sehr wie was wer wo wann \
     warum jetzt hier dort diese dieser dieses diese
     и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне \
     было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него \
     до вас опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней для мы \
     тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому \
     этого какой совсем ним здесь этом один почти мой тем чтобы нее сейчас были куда зачем всех \
     никогда можно при наконец два об другой хоть после над больше тот через эти нас про всего них \
     какая много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя \
     такой им более всегда конечно всю между это
     і та й в не на що з до як а це у за від вона але ти к же ви б по тільки її мені було ще ні із \
     йому тепер коли навіть чи вже або бути був нього вас бо там потім себе нічого їй може вони тут \
     де є треба неї для ми тебе їх чим була сам щоб без наче чого раз теж собі під буде тоді хто \
     цей того тому цього який зовсім ним цьому майже мій тим щоб зараз були куди навіщо всіх \
     ніколи можна при нарешті про всього них яка багато разів три цю моя втім добре свою цієї \
     перед іноді краще трохи не можна такий їм більше завжди звичайно всю між"
        .split_whitespace()
        .collect()
});

/// Meaningful words of a text: letters only, lowercased, at least three letters,
/// without the common stopwords. Links, handles, emails and domains are dropped
/// as whole tokens.
pub fn words(text: &str) -> Vec<String> {
    text.split_whitespace()
        .filter(|token| {
            !token.contains("://")
                && !token.starts_with("http")
                && !token.contains('@')
                && !token.contains('.')
        })
        .flat_map(|token| token.split(|c: char| !c.is_alphabetic()))
        .map(str::to_lowercase)
        .filter(|word| word.chars().count() >= 3 && !STOPWORDS.contains(word.as_str()))
        .collect()
}

/// Promo and sign-off phrases of forwarded posts. A line carrying one of them
/// is the source's footer or advert, not its reporting.
static FOOTER_WORDS: &[&str] = &[
    "subscribe", "follow us", "join us", "our channel", "our telegram", "read us",
    "dear readers", "dear subscribers",
    "подпис", "присоедин", "читайте", "наш канал", "наши канал", "больше новостей", "друзья",
    "дорогие подписчики",
    "підпис", "долучай", "наш канал", "більше новин",
    "abonnier", "folge uns", "folgen sie", "unserem kanal", "unser kanal", "liebe leser",
    "liebe abonnenten",
    "rejoignez", "abonnez", "suscríbete", "siga",
    // Payment and support asks, the same ones the forwarder blacklists.
    "paypal", "patreon",
];

/// Whether a line is a footer, advert or bare handle rather than content.
fn is_footer(line: &str) -> bool {
    let lower = line.trim().to_lowercase();
    if lower.is_empty() {
        return false;
    }
    if lower.contains("http") || lower.contains("t.me/") || lower.contains("www.") {
        return true;
    }
    // Lines that only carry a handle or hashtags.
    if lower.starts_with('@') || lower.starts_with('#') {
        return true;
    }
    FOOTER_WORDS.iter().any(|word| lower.contains(word))
}

fn strip_tags(text: &str) -> String {
    let mut out = String::new();
    let mut in_tag = false;
    for ch in text.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => {
                in_tag = false;
                out.push(' ');
            }
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out
}

/// Match candidates of one promo pattern: the whole literal first, then any
/// unescaped `|` alternatives (`\|` is a literal pipe). Markup is dropped.
fn pattern_candidates(pattern: &str) -> Vec<String> {
    let stripped = strip_tags(pattern);
    let stripped = stripped.trim();
    if stripped.is_empty() {
        return Vec::new();
    }
    let mut alternatives: Vec<String> = Vec::new();
    let mut current = String::new();
    let mut chars = stripped.chars();
    while let Some(ch) = chars.next() {
        if ch == '\\' {
            if chars.clone().next() == Some('|') {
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
    let whole = stripped.replace("\\|", "|").trim().to_lowercase();
    let mut out: Vec<String> = Vec::new();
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

/// Case-insensitive removal of `needle` from `text`. Byte offsets of the
/// lowercased copy only line up when case mapping kept the length, so a
/// pattern is skipped for the remainder on unusual scripts.
fn remove_ci(text: &str, needle: &str) -> String {
    let needle = needle.trim().to_lowercase();
    if needle.is_empty() {
        return text.to_string();
    }
    let mut out = String::new();
    let mut rest = text;
    loop {
        let lower = rest.to_lowercase();
        match lower.find(&needle) {
            // Equal total lengths do not guarantee equal offsets per character,
            // so only cut where both ends fall on character boundaries.
            Some(at)
                if lower.len() == rest.len()
                    && rest.is_char_boundary(at)
                    && rest.is_char_boundary(at + needle.len()) =>
            {
                out.push_str(&rest[..at]);
                rest = &rest[at + needle.len()..];
            }
            _ => break,
        }
    }
    out.push_str(rest);
    out
}

/// A post text without the channel's promo patterns and without footer,
/// advert and handle lines - what the word cloud should be built from.
pub fn meaningful_text(text: &str, bloats: &[String]) -> String {
    let mut cleaned = text.to_string();
    for pattern in bloats {
        for needle in pattern_candidates(pattern) {
            cleaned = remove_ci(&cleaned, &needle);
        }
    }
    cleaned
        .lines()
        .filter(|line| !is_footer(line))
        .collect::<Vec<_>>()
        .join("\n")
}

/// Posts read per channel for the word cloud.
const WORDS_SAMPLE: i64 = 2000;

/// Step through message ids so a channel's whole history is sampled evenly.
/// 1 reads every post when there are fewer posts than the sample.
pub fn sample_stride(total: i64, sample: i64) -> i64 {
    if sample <= 0 || total <= sample { 1 } else { total / sample }
}

/// The most frequent words across posts with their counts, most frequent
/// first, ties alphabetical. Translation happens in [`crate::wordcloud`].
pub fn word_cloud(posts: &[(String, String)], limit: usize) -> Vec<(String, i64)> {
    let mut counts: HashMap<String, i64> = HashMap::new();
    for (text, _language) in posts {
        for word in words(text) {
            *counts.entry(word).or_default() += 1;
        }
    }
    let mut rows: Vec<(String, i64)> = counts.into_iter().collect();
    rows.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    rows.truncate(limit);
    rows
}

/// The windows of the country page's talking points: label and length in days.
const TALKING_POINTS_WINDOWS: [(&str, i64); 2] = [("today", 1), ("week", 7)];
/// Posts read per window: enough to rank the words without loading history.
const TALKING_POINTS_SAMPLE: i64 = 5_000;

/// What the channels filed under one country talk about, from their post texts:
/// the most frequent meaningful words of the last day and of the last week.
/// The date_trunc unit and window in seconds (0 = everything) of a history range.
pub fn history_bucket(range: &str) -> (&'static str, i64) {
    match range.trim() {
        "24h" => ("hour", 86_400),
        "7d" => ("day", 7 * 86_400),
        "30d" => ("day", 30 * 86_400),
        "1y" => ("week", 365 * 86_400),
        _ => ("month", 0),
    }
}

pub async fn talking_points(state: &AppState, region: &str) -> ApiResult<Response> {
    let sources = all(state, "select channel_id, bias from sources where is_active", vec![]).await?;
    let ids: Vec<i64> = sources
        .iter()
        .filter(|row| {
            let bias: Option<String> = row.get(1);
            crate::bias::codes(bias.as_deref().unwrap_or("")).iter().any(|code| code == region)
        })
        .map(|row| row.get::<i64, _>(0))
        .collect();
    let mut body = serde_json::Map::new();
    body.insert("region".to_string(), json!(region));
    for (label, days) in TALKING_POINTS_WINDOWS {
        let mut posts = 0;
        let mut cloud: Vec<Value> = Vec::new();
        if !ids.is_empty() && insights::has_table(state, "mn_post_text").await? {
            let sql = format!(
                "select text from mn_post_text where channel_id in ({}) and posted_at >= $1 \
                 order by posted_at desc limit $2",
                (2..=ids.len() + 1).map(|index| format!("${index}")).collect::<Vec<_>>().join(", ")
            );
            let mut params: Vec<Value> = vec![
                json!(chrono::Utc::now().timestamp() - days * 86_400),
                json!(TALKING_POINTS_SAMPLE),
            ];
            params.extend(ids.iter().map(|id| json!(id)));
            let texts: Vec<(String, String)> = all(state, &sql, params)
                .await?
                .iter()
                .map(|row| (row.get::<Option<String>, _>(0).unwrap_or_default(), String::new()))
                .collect();
            posts = texts.len();
            cloud = word_cloud(&texts, 12)
                .into_iter()
                .map(|(word, count)| json!({"word": word, "count": count}))
                .collect();
        }
        body.insert(label.to_string(), json!({"posts": posts, "words": cloud}));
    }
    Ok(http::ok(Value::Object(body)))
}

pub async fn get(Path(path): Path<String>, Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let full = format!("/newsmix/{path}");
    // The heavy aggregates behind the stats page are cached and refreshed in the background.
    if let Some(ttl) = respcache::ttl(&full, &query) {
        let key = respcache::key(&full, &query);
        let (again, query_again, state_again) = (path.clone(), query.clone(), state.clone());
        return respcache::serve(key, ttl, route(path, query, state), move || route(again, query_again, state_again)).await;
    }
    route(path, query, state).await
}

/// The views a visitor of the stats page asks for first, kept warm in the cache.
pub fn spawn_warm(state: Arc<AppState>) {
    tokio::spawn(async move {
        let views: [(&str, &[(&str, &str)]); 3] = [
            ("history", &[]),
            ("overview", &[("days", "30")]),
            ("engagement", &[]),
        ];
        let mut tick = tokio::time::interval(std::time::Duration::from_secs(25 * 60));
        loop {
            tick.tick().await;
            for (path, params) in views {
                let query: Params = params.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect();
                let key = respcache::key(&format!("/newsmix/{path}"), &query);
                respcache::warm(&key, route(path.to_string(), query, state.clone())).await;
            }
        }
    });
}

async fn route(path: String, query: Params, state: Arc<AppState>) -> ApiResult<Response> {
    let route = format!("/newsmix/{path}");
    match route.as_str() {
        "/newsmix/sources" => {
            let mut clauses: Vec<String> = Vec::new();
            let mut params: Vec<Value> = Vec::new();
            if let Some(name) = one(&query, "name") {
                clauses.push(format!("s.channel_name ilike ${}", params.len() + 1));
                params.push(json!(format!("%{name}%")));
            }
            if let Some(bias) = one(&query, "bias") {
                // One country matches every source filed under it, whether stored as a
                // flag or as an ISO code, also among several countries. Flags are read
                // pair by pair from the start, so neighbouring flags never match a third.
                if crate::bias::is_country(bias) {
                    let codes = crate::bias::codes(bias);
                    if let Some(code) = codes.into_iter().next().filter(|code| crate::bias::is_country(code)) {
                        let iso_re = format!("(^|[^A-Z]){}([^A-Z]|$)", code.to_uppercase());
                        clauses.push(format!(
                            "(upper(s.bias) ~ ${n} OR s.bias ~ ('^(..)*' || ${flag}))",
                            n = params.len() + 1,
                            flag = params.len() + 2
                        ));
                        params.push(json!(iso_re));
                        params.push(json!(crate::bias::flag_for_code(&code).unwrap_or_default()));
                    } else {
                        clauses.push(format!("s.bias = ${}", params.len() + 1));
                        params.push(json!(bias));
                    }
                } else {
                    clauses.push(format!("s.bias = ${}", params.len() + 1));
                    params.push(json!(bias));
                }
            }
            if one(&query, "active") == Some("true") { clauses.push("s.is_active = true".into()); }
            if let Some(id) = one(&query, "id") {
                clauses.push(format!("s.channel_id = ${}", params.len() + 1));
                params.push(json!(id.parse::<i64>().unwrap_or(0)));
            }
            let where_clause = if clauses.is_empty() { String::new() } else { format!("where {}", clauses.join(" and ")) };
            let rows = all(&state, &format!("select {SOURCE_FIELDS} {SOURCE_JOINS} {where_clause} order by s.channel_name"), params).await?;
            Ok(http::ok(json!({"sources": rows_json(&rows)})))
        }
        "/newsmix/network" => {
            // Active sources plus the Newsmix output channels: the graph shows the
            // reporting side and where its posts are forwarded to.
            let mut channels = all(&state, "select s.channel_id AS \"channelId\", s.channel_name AS \"channelName\", \
                s.display_name AS \"displayName\", s.username, s.bias, s.language, s.rating, s.reliability, \
                p.subscribers, (s.is_active or s.collect) as tracked \
                from sources s left join mn_source_profiles p on p.channel_id = s.channel_id \
                where s.is_active = true \
                   or s.channel_id in (select channel_id from destinations)", vec![]).await?;
            // Channels outside the catalogue that tracked sources forwarded from or
            // mentioned: kept so the citation map can show them as untracked.
            let untracked = all(&state, "select to_channel_id as \"channelId\", max(to_title) as \"channelName\", \
                max(to_username) as username, false as tracked from mn_source_links \
                where to_channel_id is not null and to_channel_id not in (select channel_id from sources) \
                group by 1", vec![]).await?;
            channels.extend(untracked);
            let edges = insights::edges(&state).await?;
            // Forwards of published posts into the Newsmix channels, per source.
            let routes = all(&state, "select source_channel_id as \"fromId\", destination as \"toId\", \
                count(*)::bigint as forwards from posts where destination is not null \
                group by 1, 2 order by 3 desc", vec![]).await?;
            let stats = all(&state, "select channel_id, posts from channel_stats", vec![]).await?;
            let signals = insights::signals(&state).await?;
            Ok(http::ok(json!({"channels": rows_json(&channels), "edges": rows_json(&edges),
                "routes": rows_json(&routes),
                "stats": rows_json(&stats), "signals": rows_json(&signals)})))
        }
        "/newsmix/overview" => {
            let days = one(&query, "days").and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(30);
            insights::overview(&state, days).await
        }
        "/newsmix/stories" => {
            // The same event as several channels reported it, newest first.
            let hours = one(&query, "hours").and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(24).clamp(6, 168);
            let limit = one(&query, "limit").and_then(|v| v.trim().parse::<usize>().ok()).unwrap_or(12).clamp(1, 30);
            crate::stories::latest(&state, hours, limit).await
        }
        "/newsmix/talking-points" => {
            // What one country's channels talk about today and this week.
            let region = one(&query, "region").map(|value| value.trim().to_uppercase()).unwrap_or_default();
            if region.chars().count() != 2 || !region.chars().all(|c| c.is_ascii_uppercase()) {
                return Ok(http::bad_request("region must be a two-letter country code"));
            }
            talking_points(&state, &region).await
        }
        "/newsmix/country-posts" => {
            // The latest posts that talk about one country, whatever channel
            // wrote them: the country's flag in the text is the marker.
            let region = one(&query, "region").map(|value| value.trim().to_uppercase()).unwrap_or_default();
            if region.chars().count() != 2 || !region.chars().all(|c| c.is_ascii_uppercase()) {
                return Ok(http::bad_request("region must be a two-letter country code"));
            }
            let days = one(&query, "days").and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(7).clamp(1, 30);
            let limit = one(&query, "limit").and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(12).clamp(1, 30);
            if !insights::has_table(&state, "mn_post_text").await? {
                return Ok(http::ok(json!({"region": region, "posts": []})));
            }
            let flag: String = region
                .chars()
                .filter_map(|c| char::from_u32(0x1F1E6 + (c as u32).saturating_sub('A' as u32)))
                .collect();
            let rows = all(&state,
                "select t.channel_id as \"channelId\", t.message_id as \"messageId\", t.posted_at as \"postedAt\", \
                        left(t.text, 400) as text, coalesce(nullif(s.display_name, ''), s.channel_name) as name, s.username \
                 from mn_post_text t left join sources s on s.channel_id = t.channel_id \
                 where t.posted_at >= $1 and t.text like $2 \
                 order by t.posted_at desc limit $3",
                vec![json!(chrono::Utc::now().timestamp() - days * 86_400), json!(format!("%{flag}%")), json!(limit)]).await?;
            Ok(http::ok(json!({"region": region, "flag": flag, "days": days, "posts": rows_json(&rows)})))
        }
        "/newsmix/corpus" => insights::corpus(&state).await,
        "/newsmix/words" => {
            // The most frequent words of one channel's collected post texts.
            let channel = one(&query, "channelId").and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(0);
            let limit = one(&query, "limit").and_then(|v| v.trim().parse::<usize>().ok()).unwrap_or(60).clamp(10, 120);
            let rows = if channel != 0 && insights::has_table(&state, "mn_post_text").await? {
                // A bounded sample spread over the whole history: the cloud then
                // reflects the channel, not only its newest posts, and the query
                // stays fast on channels with hundreds of thousands of posts.
                let total = all(&state, "select count(*) from mn_post_text where channel_id=$1", vec![json!(channel)]).await?
                    .first().and_then(|row| row.get::<Option<i64>, _>(0)).unwrap_or(0);
                let stride = sample_stride(total, WORDS_SAMPLE);
                all(&state, "select text, language from mn_post_text where channel_id=$1 \
                    and message_id % $2 = 0 order by posted_at desc limit $3",
                    vec![json!(channel), json!(stride), json!(WORDS_SAMPLE)]).await?
            } else {
                Vec::new()
            };
            let posts: Vec<(String, String)> = rows.iter()
                .map(|row| (row.get::<Option<String>, _>(0).unwrap_or_default(),
                            row.get::<Option<String>, _>(1).unwrap_or_default()))
                .collect();
            // The channel's promo patterns and footers never belong in a word cloud.
            let bloats: Vec<String> = if channel != 0 && insights::has_table(&state, "bloats").await? {
                all(&state, "select pattern from bloats where channel_id=$1", vec![json!(channel)]).await?
                    .iter().map(|row| row.get::<String, _>(0)).collect()
            } else {
                Vec::new()
            };
            let posts: Vec<(String, String)> = posts.into_iter()
                .map(|(text, language)| (meaningful_text(&text, &bloats), language))
                .collect();
            let translated = crate::wordcloud::translate(&state, word_cloud(&posts, limit)).await;
            Ok(http::ok(json!({"words": translated, "posts": posts.len()})))
        }
        "/newsmix/post-events" => {
            // Edits and deletions of one channel's posts, newest first, with the
            // content each post had before the event.
            let channel = one(&query, "channelId").and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(0);
            let rows = if channel != 0 && insights::has_table(&state, "mn_post_events").await? {
                all(&state, "select e.channel_id AS \"channelId\", e.message_id AS \"messageId\", e.kind, e.text, e.at \
                    from mn_post_events e where e.channel_id = $1 order by e.at desc, e.message_id desc limit 100",
                    vec![json!(channel)]).await?
            } else {
                Vec::new()
            };
            Ok(http::ok(json!({"events": rows_json(&rows)})))
        }
        "/newsmix/collections" => {
            // How much is ingested into each viz collection, straight from Qdrant.
            // Best effort: the admin view shows nothing rather than failing.
            let mut collections: Vec<Value> = Vec::new();
            if let Some(base) = state.qdrant.as_deref().map(|value| value.trim_end_matches('/')) {
                if let Some(client) = QDRANT_HTTP.as_ref() {
                    if let Ok(response) = client.get(format!("{base}/collections")).send().await {
                        if let Ok(body) = response.json::<Value>().await {
                            let names: Vec<String> = body["result"]["collections"].as_array()
                                .map(|rows| rows.iter().filter_map(|row| row["name"].as_str().map(String::from)).collect())
                                .unwrap_or_default();
                            // One request per collection, all at once instead of one after another.
                            let mut tasks = Vec::with_capacity(names.len());
                            for name in names {
                                let client = client.clone();
                                let url = format!("{base}/collections/{name}");
                                tasks.push((name, tokio::spawn(async move {
                                    match client.get(url).send().await {
                                        Ok(response) => match response.json::<Value>().await {
                                            Ok(info) => info["result"]["points_count"].as_i64().unwrap_or(0),
                                            Err(_) => 0,
                                        },
                                        Err(_) => 0,
                                    }
                                })));
                            }
                            for (name, task) in tasks {
                                let points = task.await.unwrap_or(0);
                                collections.push(json!({"name": name, "points": points}));
                            }
                        }
                    }
                }
            }
            Ok(http::ok(json!({"collections": collections})))
        }
        "/newsmix/history" => {
            // Post counts over one channel's history, or all of Newsmix without a
            // channelId, split by what the posts carried. `range` narrows the window
            // and picks the bucket: hours for 24h, days for 7d/30d, weeks for 1y,
            // months for everything (the default).
            let channel = one(&query, "channelId").and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(0);
            let (unit, window) = history_bucket(one(&query, "range").unwrap_or("all"));
            let mut buckets: Vec<(i64, i64, i64, i64, i64, i64)> = Vec::new(); // start, posts, text, image, video, gif
            if insights::has_table(&state, "mn_post_engagement").await? {
                // The global chart over a whole range reads the daily rollup kept
                // by the refresh job; the hour view and one channel's history stay
                // on the per-post table, where their indexes do the work.
                let rollup = channel == 0 && unit != "hour" && insights::has_table(&state, "mn_post_daily").await?;
                let rows = if rollup {
                    let filter = if window > 0 {
                        format!("where day >= {}", (chrono::Utc::now().timestamp() - window) / 86_400)
                    } else {
                        String::new()
                    };
                    all(&state, &format!("select extract(epoch from date_trunc('{unit}', to_timestamp(day * 86400)))::bigint AS month, \
                        media, sum(posts)::bigint AS posts from mn_post_daily {filter} group by 1, 2 order by 1"),
                        vec![]).await?
                } else {
                    let mut clauses: Vec<String> = Vec::new();
                    let mut params = Vec::new();
                    if channel != 0 {
                        params.push(json!(channel));
                        clauses.push(format!("channel_id=${}", params.len()));
                    }
                    if window > 0 {
                        params.push(json!(chrono::Utc::now().timestamp() - window));
                        clauses.push(format!("posted_at >= ${}", params.len()));
                    }
                    let filter = if clauses.is_empty() { String::new() } else { format!("where {}", clauses.join(" and ")) };
                    // Older databases have no media column yet: every post counts as text then.
                    let has_media = insights::exists(&state, "mn_post_engagement.media_type",
                        "select exists (select 1 from information_schema.columns \
                         where table_name='mn_post_engagement' and column_name=$1)", "media_type").await?;
                    let media = if has_media { "coalesce(media_type, 'text')" } else { "'text'" };
                    all(&state, &format!("select extract(epoch from date_trunc('{unit}', to_timestamp(posted_at)))::bigint AS month, \
                        {media} AS media, count(*) AS posts from mn_post_engagement {filter} group by 1, 2 order by 1"),
                        params).await?
                };
                let mut by_bucket: HashMap<i64, (i64, i64, i64, i64, i64)> = HashMap::new();
                for row in &rows {
                    let entry = by_bucket.entry(row.get("month")).or_default();
                    let posts: i64 = row.get("posts");
                    entry.0 += posts;
                    match row.get::<String, _>("media").as_str() {
                        "image" => entry.2 += posts,
                        "video" => entry.3 += posts,
                        "gif" => entry.4 += posts,
                        _ => entry.1 += posts,
                    }
                }
                buckets = by_bucket.into_iter()
                    .map(|(start, (posts, text, image, video, gif))| (start, posts, text, image, video, gif))
                    .collect();
                buckets.sort_by_key(|row| row.0);
            }
            let months: Vec<Value> = buckets.into_iter().map(|(start, posts, text, image, video, gif)| json!({
                "month": start, "posts": posts,
                "media": {"text": text, "image": image, "video": video, "gif": gif}
            })).collect();
            Ok(http::ok(json!({"months": months, "bucket": unit})))
        }
        "/newsmix/engagement" => match one(&query, "channelId").and_then(|v| v.trim().parse::<i64>().ok()) {
            Some(channel) => {
                let days = one(&query, "days").and_then(|v| v.trim().parse::<i64>().ok()).unwrap_or(90);
                engagement::channel(&state, channel, days).await
            }
            None => engagement::ranking(&state).await,
        },

        "/newsmix/destinations" => {
            let rows = all(&state, "select channel_id AS \"channelId\", name, group_id AS \"groupId\", footer from destinations", vec![]).await?;
            Ok(http::ok(json!({"destinations": rows_json(&rows)})))
        }
        "/newsmix/account" => {
            let id = one(&query, "id").and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
            let rows = all(&state, "select account_id AS \"accountId\", api_id AS \"apiId\", name from accounts where account_id=$1", vec![json!(id)]).await?;
            Ok(http::ok(json!({"account": rows.first().map(dbutil::row_to_json)})))
        }
        "/newsmix/bloats" => {
            let id = one(&query, "channelId").and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
            let rows = all(&state, "select pattern from bloats where channel_id=$1 order by pattern", vec![json!(id)]).await?;
            let patterns: Vec<String> = rows.iter().map(|row| row.get(0)).collect();
            Ok(http::ok(json!({"patterns": patterns})))
        }
        "/newsmix/files" => {
            let rows = if let Some(key) = one(&query, "key") {
                all(&state, "select * from files where key=$1", vec![json!(key)]).await?
            } else if let Some(id) = one(&query, "id") {
                all(&state, "select * from files where id=$1", vec![json!(id)]).await?
            } else if let Some(ids) = one(&query, "ids") {
                // File ids are text; bind them as such.
                let ids: Vec<String> = ids.split(',').map(str::trim).filter(|v| !v.is_empty()).map(String::from).collect();
                if ids.is_empty() { Vec::new() } else {
                    sqlx::query("select * from files where id = any($1)").bind(ids).fetch_all(&state.pool).await?
                }
            } else { Vec::new() };
            Ok(http::ok(json!({"files": rows_json(&rows)})))
        }
        "/newsmix/user" => {
            let (field, value) = if let Some(id) = one(&query, "telegramId") { ("telegram_id", id) }
                else if let Some(email) = one(&query, "email") { ("email", email) }
                else { ("id", one(&query, "id").unwrap_or("")) };
            // telegram_id is bigint; id and email are text.
            let value = if field == "telegram_id" { json!(value.parse::<i64>().unwrap_or(0)) } else { json!(value) };
            let rows = all(&state, &format!("select * from users where {field}=$1"), vec![value]).await?;
            Ok(http::ok(json!({"user": rows.first().map(dbutil::row_to_json)})))
        }
        "/newsmix/session" => {
            let rows = all(&state, "select * from sessions where id=$1", vec![json!(one(&query, "id").unwrap_or(""))]).await?;
            let Some(session) = rows.first() else {
                return Ok(http::ok(json!({"session": Value::Null, "user": Value::Null})));
            };
            let user_id = session.get::<String, _>("user_id");
            let users = all(&state, "select * from users where id=$1", vec![json!(user_id)]).await?;
            Ok(http::ok(json!({"session": dbutil::row_to_json(session), "user": users.first().map(dbutil::row_to_json)})))
        }
        "/newsmix/submissions" => {
            let user = one(&query, "userId").unwrap_or("");
            let creations = all(&state,
                "select c.*, f.id as avatar_file_id, f.key as avatar_file_key
                 from pending_creations c left join files f on c.avatar = f.id
                 where c.user_id=$1 order by c.created_at", vec![json!(user)]).await?;
            let edits = all(&state,
                "select e.*, f.id as avatar_file_id, f.key as avatar_file_key
                 from pending_edits e left join files f on e.avatar = f.id
                 where e.user_id=$1 order by e.created_at", vec![json!(user)]).await?;
            Ok(http::ok(json!({"creations": rows_json(&creations), "edits": rows_json(&edits)})))
        }
        "/newsmix/pending" => {
            let status = one(&query, "status").unwrap_or("pending");
            let user = one(&query, "userId").unwrap_or("");
            let mut clauses: Vec<String> = Vec::new();
            let mut params: Vec<Value> = Vec::new();
            if status != "all" { clauses.push(format!("e.status = ${}", params.len() + 1)); params.push(json!(status)); }
            if !user.is_empty() { clauses.push(format!("e.user_id = ${}", params.len() + 1)); params.push(json!(user)); }
            let where_clause = if clauses.is_empty() { String::new() } else { format!("where {}", clauses.join(" and ")) };
            let edits = all(&state, &format!(
                "select e.*, s.channel_name as source_channel_name, s.avatar as source_avatar,
                        u.username as user_username, f.id as avatar_file_id, f.key as avatar_file_key
                 from pending_edits e join sources s on e.channel_id = s.channel_id
                 join users u on e.user_id = u.id left join files f on e.avatar = f.id
                 {where_clause} order by e.created_at"), params.clone()).await?;
            let mut clauses: Vec<String> = Vec::new();
            let mut params: Vec<Value> = Vec::new();
            if status != "all" { clauses.push(format!("c.status = ${}", params.len() + 1)); params.push(json!(status)); }
            if !user.is_empty() { clauses.push(format!("c.user_id = ${}", params.len() + 1)); params.push(json!(user)); }
            let where_clause = if clauses.is_empty() { String::new() } else { format!("where {}", clauses.join(" and ")) };
            let creations = all(&state, &format!(
                "select c.*, u.username as user_username, f.id as avatar_file_id, f.key as avatar_file_key
                 from pending_creations c join users u on c.user_id = u.id
                 left join files f on c.avatar = f.id {where_clause} order by c.created_at"), params).await?;
            Ok(http::ok(json!({"edits": rows_json(&edits), "creations": rows_json(&creations)})))
        }
        _ => Ok(http::not_found()),
    }
}

pub async fn post(Path(path): Path<String>, State(state): State<Arc<AppState>>, Json(data): Json<Value>) -> ApiResult<Response> {
    let route = format!("/newsmix/{path}");
    let Some(map) = data.as_object() else {
        return Ok(http::bad_request("expected object"));
    };
    match route.as_str() {
        "/newsmix/source" => insert(&state, "sources", map).await?,
        "/newsmix/file" => insert(&state, "files", map).await?,
        "/newsmix/user" => insert(&state, "users", map).await?,
        "/newsmix/session" => insert(&state, "sessions", map).await?,
        "/newsmix/pending-edit" => insert(&state, "pending_edits", map).await?,
        "/newsmix/pending-creation" => insert(&state, "pending_creations", map).await?,
        "/newsmix/bloats" => {
            let channel = data.get("channelId").and_then(Value::as_i64).unwrap_or(0);
            execute(&state, "delete from bloats where channel_id=$1", vec![json!(channel)]).await?;
            for pattern in data.get("patterns").and_then(Value::as_array).cloned().unwrap_or_default() {
                execute(&state, "insert into bloats (channel_id, pattern) values ($1,$2)",
                    vec![json!(channel), pattern]).await?;
            }
        }
        _ => return Ok(http::not_found()),
    }
    Ok(http::ok(json!({"ok": true})))
}


pub async fn patch(Path(path): Path<String>, State(state): State<Arc<AppState>>, Json(mut data): Json<Value>) -> ApiResult<Response> {
    let route = format!("/newsmix/{path}");
    let (table, key_column) = match route.as_str() {
        "/newsmix/source" => ("sources", "channel_id"),
        "/newsmix/user" => ("users", "id"),
        "/newsmix/pending-edit" => ("pending_edits", "id"),
        "/newsmix/pending-creation" => ("pending_creations", "id"),
        _ => return Ok(http::not_found()),
    };
    let Some(map) = data.as_object_mut() else {
        return Ok(http::bad_request("expected object"));
    };
    let Some(key) = map.remove("id") else {
        return Ok(http::bad_request("missing id"));
    };
    update(&state, table, map, key_column, key).await?;
    Ok(http::ok(json!({"ok": true})))
}

pub async fn delete(Path(path): Path<String>, Query(query): Query<Params>, State(state): State<Arc<AppState>>) -> ApiResult<Response> {
    let route = format!("/newsmix/{path}");
    let (table, column) = match route.as_str() {
        "/newsmix/file" => ("files", "id"),
        "/newsmix/session" => ("sessions", "id"),
        "/newsmix/pending-edit" => ("pending_edits", "id"),
        "/newsmix/pending-creation" => ("pending_creations", "id"),
        _ => return Ok(http::not_found()),
    };
    // pending_* ids are serial integers, files/sessions use text ids.
    let types = column_types(&state, table).await?;
    let key = typed_param(kind(&types, column), &json!(one(&query, "id").unwrap_or("")));
    dbutil::query(&format!("delete from {table} where {column}=$1"), vec![key]).execute(&state.pool).await?;
    Ok(http::ok(json!({"ok": true})))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writable_accepts_camel_case_and_drops_unknown_keys() {
        let values = json!({"displayName": "A", "is_active": true, "isSpread": false, "secret": 1});
        let kept = writable("sources", values.as_object().unwrap());
        let mut keys: Vec<&str> = kept.keys().map(String::as_str).collect();
        keys.sort();
        assert_eq!(keys, ["display_name", "is_active", "is_spread"]);
    }

    #[test]
    fn typed_null_keeps_the_column_type() {
        assert!(matches!(typed_param("smallint", &Value::Null), Param::NullI32));
        assert!(matches!(typed_param("bigint", &Value::Null), Param::NullI64));
        assert!(matches!(typed_param("timestamp with time zone", &Value::Null), Param::NullTimestamptz));
        assert!(matches!(typed_param("smallint", &json!(4)), Param::I32(4)));
        // An editor clearing the official mark hands the decision back to the suggestion.
        assert!(matches!(typed_param("boolean", &Value::Null), Param::NullBool));
    }

    #[test]
    fn words_keeps_content_and_drops_noise() {
        let got = words("The drone hit THE warehouse in Kyiv, 2 times! https://t.me/x");
        assert!(got.contains(&"drone".to_string()));
        assert!(got.contains(&"warehouse".to_string()));
        assert!(got.contains(&"kyiv".to_string()));
        assert!(!got.contains(&"the".to_string()));
        assert!(!got.contains(&"in".to_string()));
        assert!(!got.iter().any(|word| word.contains("http") || word.chars().all(char::is_numeric)));
    }

    #[test]
    fn words_drop_handles_emails_and_domains() {
        let got = words("Write to blazhslvk@gmail.com or @editor, see example.com for more");
        assert!(got.contains(&"write".to_string()));
        assert!(got.contains(&"see".to_string()));
        for junk in ["blazhslvk", "gmail", "com", "editor", "example"] {
            assert!(!got.contains(&junk.to_string()), "{junk} survived: {got:?}");
        }
    }

    #[test]
    fn words_handle_cyrillic_stopwords_and_case() {
        let got = words("ЗАПОРОЖЬЕ и Говорит Запорожье");
        assert_eq!(got.iter().filter(|word| *word == "запорожье").count(), 2);
        assert!(got.iter().any(|word| word == "говорит"));
        assert!(!got.contains(&"и".to_string()));
    }

    #[test]
    fn word_cloud_orders_by_count_then_name() {
        let posts = vec![
            ("missile missile drone".to_string(), "en".to_string()),
            ("missile drone artillery".to_string(), "en".to_string()),
            ("artillery".to_string(), "en".to_string()),
        ];
        let cloud = word_cloud(&posts, 2);
        // missile 3, then artillery and drone tie at 2 (alphabetical keeps artillery).
        assert_eq!(cloud.len(), 2);
        assert_eq!(cloud[0], ("missile".to_string(), 3));
        assert_eq!(cloud[1], ("artillery".to_string(), 2));
    }

    #[test]
    fn word_cloud_of_nothing_is_empty() {
        assert!(word_cloud(&[], 10).is_empty());
        assert!(word_cloud(&[("the and in".to_string(), "en".to_string())], 10).is_empty());
    }

    #[test]
    fn history_bucket_matches_the_range() {
        assert_eq!(history_bucket("24h"), ("hour", 86_400));
        assert_eq!(history_bucket("7d"), ("day", 604_800));
        assert_eq!(history_bucket("1y").0, "week");
        assert_eq!(history_bucket("all"), ("month", 0));
        assert_eq!(history_bucket("nonsense"), ("month", 0));
    }

    #[test]
    fn sample_stride_spreads_over_history() {
        assert_eq!(sample_stride(0, WORDS_SAMPLE), 1);
        assert_eq!(sample_stride(500, WORDS_SAMPLE), 1);
        assert_eq!(sample_stride(10_000, WORDS_SAMPLE), 5);
    }

    #[test]
    fn remove_ci_never_cuts_inside_a_character() {
        // "İ" lowercases to two characters (3 bytes) and "ẞ" to "ß" (2 bytes):
        // the lengths match, but the offsets of the lowercased copy do not.
        assert_eq!(remove_ci("İẞ", "ß"), "İẞ");
        assert_eq!(remove_ci("Promo text PROMO", "promo"), " text ");
    }

    #[test]
    fn meaningful_text_drops_pipe_alternatives_too() {
        let bloats = vec!["Alpha|Beta".to_string(), "Gamma\\|Delta".to_string(), "<b>Epsilon</b>".to_string()];
        let got = meaningful_text("Alpha report\nBeta note\nGamma|Delta literal\nEpsilon advert\nOther text", &bloats);
        assert!(!got.contains("Alpha"));
        assert!(!got.contains("Beta"));
        assert!(!got.contains("Gamma|Delta"));
        assert!(!got.contains("Epsilon"));
        assert!(got.contains("Other text"));
    }

    #[test]
    fn meaningful_text_drops_bloats_and_footers() {
        let bloats = vec!["Example News – always first".to_string()];
        let text = "Drone strike on the depot\n\
            example news – ALWAYS first\n\
            Subscribe to our channel\n\
            Подписывайтесь на нас\n\
            Follow us at @example\n\
            https://t.me/example\n\
            Support us on PayPal or Patreon\n\
            #Ukraine #War\n\
            Artillery followed.";
        let got = meaningful_text(text, &bloats);
        assert!(got.contains("Drone strike on the depot"));
        assert!(got.contains("Artillery followed."));
        for gone in ["Example News", "Subscribe", "Подписывайтесь", "@example", "t.me", "#Ukraine", "PayPal", "Patreon"] {
            assert!(!got.contains(gone), "{gone} survived: {got}");
        }
    }
}
