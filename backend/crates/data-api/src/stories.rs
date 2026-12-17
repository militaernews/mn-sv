//! Story clustering: one event as several channels reported it.
//!
//! Every report is read as its meaningful words ([`newsmix::words`]). Reports of
//! different channels whose word sets overlap enough are grouped into one story,
//! so a reader sees "three channels reported this" with a link to each original
//! post instead of the same headline three times. Only exact-word overlap is
//! used: it needs no model, is cheap and errs on the side of not merging.

use std::collections::HashSet;
use std::sync::Arc;

use axum::response::Response;
use serde_json::{json, Value};
use sqlx::Row;

use crate::dbutil::{all, ApiResult};
use crate::newsmix::words;
use crate::AppState;
use mn_core::http;

/// Reports read per channel: a day of a very busy channel still fits.
const PER_CHANNEL: i64 = 300;
/// Characters of a report kept for the title.
const TITLE_CHARS: usize = 180;
/// Two reports at least this similar are the same story.
const SIMILARITY: f64 = 0.5;
/// Containment that also counts as similar: a short report inside a long one.
const CONTAINMENT: f64 = 0.75;
/// A report needs this many meaningful words to be clustered at all.
const MIN_TOKENS: usize = 3;
/// How far apart two reports of the same story may be posted.
const WINDOW: i64 = 36 * 3600;
/// Newest reports clustered per request: clustering compares every report with
/// every story, so a week-long window stays bounded.
const MAX_REPORTS: usize = 4000;

/// One post of a channel, as far as clustering needs it.
#[derive(Debug, Clone, PartialEq)]
pub struct Report {
    pub channel_id: i64,
    pub name: String,
    pub username: Option<String>,
    pub bias: Option<String>,
    pub message_id: i64,
    pub posted_at: i64,
    pub text: String,
}

/// Reports of different channels about the same event.
#[derive(Debug, Default)]
pub struct Story {
    /// Words of the first report: later ones must match them.
    seed: HashSet<String>,
    first_at: i64,
    last_at: i64,
    /// Earliest report per channel, in the order they were posted.
    reports: Vec<Report>,
    channels: HashSet<i64>,
}

impl Story {
    fn new(report: Report, seed: HashSet<String>) -> Self {
        Self {
            seed,
            first_at: report.posted_at,
            last_at: report.posted_at,
            channels: HashSet::from([report.channel_id]),
            reports: vec![report],
        }
    }

    /// Adds a matching report; only the first one per channel is kept.
    fn add(&mut self, report: Report) {
        self.last_at = self.last_at.max(report.posted_at);
        if self.channels.insert(report.channel_id) {
            self.reports.push(report);
        }
    }

    /// The earliest report, cut to one line of [`TITLE_CHARS`] characters.
    fn title(&self) -> String {
        let text = self.reports.first().map(|report| one_line(&report.text)).unwrap_or_default();
        if text.chars().count() > TITLE_CHARS {
            format!("{}…", text.chars().take(TITLE_CHARS).collect::<String>().trim_end())
        } else {
            text
        }
    }

    fn json(&self) -> Value {
        let channels: Vec<Value> = self
            .reports
            .iter()
            .map(|report| {
                json!({
                    "channelId": report.channel_id,
                    "name": report.name,
                    "username": report.username,
                    "bias": report.bias,
                    "messageId": report.message_id,
                    "postedAt": report.posted_at,
                })
            })
            .collect();
        json!({
            "title": self.title(),
            "firstAt": self.first_at,
            "lastAt": self.last_at,
            "channels": channels,
        })
    }
}

/// The text as one line, without runs of whitespace.
pub fn one_line(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The words of a report, as the set similarity compares them.
pub fn tokens(text: &str) -> HashSet<String> {
    words(text).into_iter().collect()
}

/// How alike two word sets are: the Jaccard index, or the containment when one
/// set mostly sits inside the other (a short headline inside a long report).
pub fn similarity(a: &HashSet<String>, b: &HashSet<String>) -> f64 {
    if a.is_empty() || b.is_empty() {
        return 0.0;
    }
    let shared = a.intersection(b).count() as f64;
    let union = (a.len() + b.len()) as f64 - shared;
    let jaccard = shared / union.max(1.0);
    let containment = shared / a.len().min(b.len()) as f64;
    jaccard.max(if containment >= CONTAINMENT { containment } else { 0.0 })
}

/// Groups reports into stories of at least two channels, newest first.
pub fn cluster(reports: &[Report]) -> Vec<Story> {
    let mut sorted: Vec<&Report> = reports.iter().collect();
    sorted.sort_by_key(|report| (report.posted_at, report.channel_id, report.message_id));
    let mut stories: Vec<Story> = Vec::new();
    for report in sorted {
        let tokens = tokens(&report.text);
        if tokens.len() < MIN_TOKENS {
            continue;
        }
        let mut best: Option<(usize, f64)> = None;
        for (index, story) in stories.iter().enumerate() {
            if report.posted_at - story.last_at > WINDOW {
                continue;
            }
            let score = similarity(&tokens, &story.seed);
            if score >= SIMILARITY && best.is_none_or(|(_, best)| score > best) {
                best = Some((index, score));
            }
        }
        match best {
            Some((index, _)) => stories[index].add(report.clone()),
            None => stories.push(Story::new(report.clone(), tokens)),
        }
    }
    stories.retain(|story| story.channels.len() >= 2);
    stories.sort_by(|a, b| b.last_at.cmp(&a.last_at).then_with(|| b.channels.len().cmp(&a.channels.len())));
    stories
}

/// The SQL behind [`latest`]: the recent reports of every active source.
const SQL: &str = "select t.channel_id as \"channelId\", \
        coalesce(nullif(s.display_name, ''), s.channel_name) as name, \
        s.username, s.bias, t.message_id as \"messageId\", t.posted_at as \"postedAt\", \
        left(t.text, 400) as text \
    from sources s \
    cross join lateral ( \
        select channel_id, message_id, posted_at, text from mn_post_text t \
        where t.channel_id = s.channel_id and t.posted_at >= $1 \
        order by t.posted_at desc limit ";

impl Report {
    fn from_row(row: &sqlx::postgres::PgRow) -> Self {
        Self {
            channel_id: row.get("channelId"),
            name: row.get("name"),
            username: row.get("username"),
            bias: row.get("bias"),
            message_id: row.get("messageId"),
            posted_at: row.get("postedAt"),
            text: row.get("text"),
        }
    }
}

/// The clustered stories of the last `hours`, at most `limit`.
pub async fn latest(state: &Arc<AppState>, hours: i64, limit: usize) -> ApiResult<Response> {
    let since = chrono::Utc::now().timestamp() - hours * 3600;
    let sql = format!("{SQL}{PER_CHANNEL}) t where s.is_active");
    let rows = all(state, &sql, vec![json!(since)]).await?;
    let mut reports: Vec<Report> = rows.iter().map(Report::from_row).collect();
    // A long window over a busy day: keep the newest reports, clustering is quadratic.
    if reports.len() > MAX_REPORTS {
        reports.sort_by(|a, b| b.posted_at.cmp(&a.posted_at));
        reports.truncate(MAX_REPORTS);
    }
    let count = reports.len();
    // Clustering compares every report with every story: CPU work that must
    // not stall the async workers serving other requests.
    let list: Vec<Value> = tokio::task::spawn_blocking(move || {
        cluster(&reports).iter().take(limit).map(Story::json).collect()
    })
    .await
    .map_err(anyhow::Error::from)?;
    Ok(http::ok(json!({"stories": list, "reports": count})))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn report(channel_id: i64, posted_at: i64, text: &str) -> Report {
        Report {
            channel_id,
            name: format!("channel{channel_id}"),
            username: Some(format!("chan{channel_id}")),
            bias: None,
            message_id: posted_at,
            posted_at,
            text: text.to_string(),
        }
    }

    #[test]
    fn clusters_the_same_report_across_channels() {
        let reports = vec![
            report(1, 100, "Russian drone attack on Kyiv kills three people"),
            report(2, 120, "Drone attack on Kyiv: three people killed by Russian drones"),
            report(3, 140, "Weather in Berlin stays sunny all week"),
        ];
        let stories = cluster(&reports);
        assert_eq!(stories.len(), 1);
        assert_eq!(stories[0].channels.len(), 2);
        assert_eq!(stories[0].first_at, 100);
        assert_eq!(stories[0].last_at, 120);
    }

    #[test]
    fn a_single_channel_is_no_story() {
        let reports = vec![
            report(1, 100, "Russian drone attack on Kyiv kills three people"),
            report(1, 110, "Drone attack on Kyiv: three people killed by Russian drones"),
        ];
        assert!(cluster(&reports).is_empty());
    }

    #[test]
    fn reports_far_apart_do_not_cluster() {
        let reports = vec![
            report(1, 0, "Russian drone attack on Kyiv kills three people"),
            report(2, WINDOW + 1, "Russian drone attack on Kyiv kills three people"),
        ];
        assert!(cluster(&reports).is_empty());
    }

    #[test]
    fn keeps_the_earliest_report_per_channel() {
        let reports = vec![
            report(1, 100, "Missile strike hits the power grid in Kharkiv"),
            report(1, 105, "Missile strike hits the power grid in Kharkiv again"),
            report(2, 110, "Missile strike hits the power grid in Kharkiv"),
        ];
        let stories = cluster(&reports);
        assert_eq!(stories.len(), 1);
        assert_eq!(stories[0].reports.len(), 2);
        assert_eq!(stories[0].reports[0].posted_at, 100);
    }

    #[test]
    fn similarity_needs_shared_words() {
        let a = tokens("Russian drone attack on Kyiv kills three people");
        let b = tokens("Drone attack on Kyiv: three people killed by Russian drones");
        let c = tokens("Weather in Berlin stays sunny all week");
        assert!(similarity(&a, &b) >= SIMILARITY);
        assert!(similarity(&a, &c) < SIMILARITY);
        assert_eq!(similarity(&a, &HashSet::new()), 0.0);
    }

    #[test]
    fn a_short_report_inside_a_long_one_counts() {
        // Containment bridges a terse headline and a full report.
        let short = tokens("Kyiv drone attack three dead");
        let long = tokens("Kyiv drone attack: three dead, several injured as Russian drones hit the city centre overnight");
        assert!(similarity(&short, &long) >= SIMILARITY);
    }

    #[test]
    fn titles_are_one_line_and_cut_on_a_char_boundary() {
        let long = format!("Krieg in der Ukraine Angriff auf Charkiw\n\n{}", "ü".repeat(300));
        let reports = vec![report(1, 100, &long), report(2, 110, "Krieg in der Ukraine: Angriff auf Charkiw")];
        let stories = cluster(&reports);
        assert_eq!(stories.len(), 1);
        let title = stories[0].title();
        assert!(!title.contains('\n'));
        assert!(title.chars().count() <= TITLE_CHARS + 1);
        assert!(title.ends_with('…'));
    }

    #[test]
    fn ignores_links_and_handles() {
        let a = tokens("Strike on the bridge, see https://t.me/example @channel");
        assert!(a.contains("strike") && a.contains("bridge"));
        assert!(!a.iter().any(|word| word.contains("http") || word == "channel"));
    }
}
