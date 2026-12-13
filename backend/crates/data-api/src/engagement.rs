//! Engagement of the tracked sources' audiences, from the view, reaction and
//! forward counts the collector samples per post:
//!
//! - ERR: average views per post relative to the channel's subscribers.
//! - ERR24: the same with the views a post had about 24 hours after publication.
//! - ER: reactions and forwards relative to views (share of readers who interacted).
//!
//! Posts are grouped by their day of publication (UTC). Every figure is a
//! percentage, or null when there is nothing to base it on.

use std::collections::BTreeMap;

use axum::response::Response;
use serde_json::{json, Value};
use sqlx::Row;

use crate::dbutil::{all, ApiResult, Rows};
use crate::insights::has_table;
use crate::AppState;
use mn_core::http;

const DAY: i64 = 86_400;
/// The ranking covers this many full days.
const RANKING_DAYS: i64 = 30;
/// The channel summary compares two 30-day windows, so read at least this many days.
const MIN_FETCH_DAYS: i64 = 2 * RANKING_DAYS;
/// Two years, so the one-year view can be compared with the year before.
const MAX_DAYS: i64 = 730;
/// The ranking leaves out tiny channels, whose ERR is noise (old posts shared widely
/// reach far more readers than a handful of subscribers).
const RANKING_MIN_SUBSCRIBERS: i64 = 1_000;
const RANKING_MIN_POSTS: i64 = 5;

/// Posts published on one day (UTC), summed.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Day {
    /// Days since 1970-01-01.
    pub day: i64,
    pub posts: i64,
    /// Posts with a view count.
    pub viewed: i64,
    pub views: i64,
    /// Reactions plus forwards of the viewed posts.
    pub interactions: i64,
    /// Posts with a reading taken about 24 hours after publication.
    pub sampled24: i64,
    pub views24: i64,
    pub subscribers: Option<i64>,
}

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Figures {
    pub posts: i64,
    pub err: Option<f64>,
    pub err24: Option<f64>,
    pub er: Option<f64>,
}

impl Figures {
    fn json(&self) -> Value {
        json!({"posts": self.posts, "err": self.err, "err24": self.err24, "er": self.er})
    }
}

/// Mean over posts of `views / subscribers` (each day with its own audience),
/// as a percentage. Days without an audience or without readings are skipped.
fn reach(days: &[&Day], views: impl Fn(&Day) -> (i64, i64)) -> Option<f64> {
    let (mut ratio, mut posts) = (0.0, 0_i64);
    for day in days {
        let (count, total) = views(day);
        match day.subscribers {
            Some(subscribers) if subscribers > 0 && count > 0 => {
                ratio += total as f64 / subscribers as f64;
                posts += count;
            }
            _ => {}
        }
    }
    (posts > 0).then(|| ratio / posts as f64 * 100.0)
}

/// ERR, ERR24 and ER over a set of days. Pure, so it is unit-tested.
pub fn figures(days: &[&Day]) -> Figures {
    let views: i64 = days.iter().map(|day| day.views).sum();
    let interactions: i64 = days.iter().map(|day| day.interactions).sum();
    Figures {
        posts: days.iter().map(|day| day.posts).sum(),
        err: reach(days, |day| (day.viewed, day.views)),
        err24: reach(days, |day| (day.sampled24, day.views24)),
        er: (views > 0).then(|| interactions as f64 / views as f64 * 100.0),
    }
}

/// Figures for the `length` days before `end` (exclusive), and for the same
/// number of days before that.
pub fn compare(days: &[Day], end: i64, length: i64) -> (Figures, Figures) {
    let pick = |from: i64, to: i64| -> Vec<&Day> { days.iter().filter(|day| day.day >= from && day.day < to).collect() };
    (figures(&pick(end - length, end)), figures(&pick(end - 2 * length, end - length)))
}

/// The nearest daily subscriber count for `channel` on day `day` (days since
/// 1970), else the profile's current count, else null.
fn subscribers_sql(channel: &str, day: &str, has_daily: bool, has_profiles: bool) -> String {
    let profile = if has_profiles {
        format!("(select p.subscribers from mn_source_profiles p where p.channel_id = {channel})")
    } else {
        "null".to_string()
    };
    if !has_daily {
        return format!("{profile}::bigint");
    }
    format!(
        "coalesce((select s.subscribers from mn_source_subscribers_daily s where s.channel_id = {channel}
                   order by abs(s.day - (date '1970-01-01' + ({day})::int)), s.day desc limit 1), {profile})::bigint"
    )
}

/// Per-day sums of the posts in `mn_post_engagement` aliased `e`.
const DAILY_SUMS: &str = "e.posted_at / 86400 as day, count(*) as posts, count(e.views) as viewed,
    coalesce(sum(e.views), 0)::bigint as views,
    coalesce(sum(coalesce(e.reactions, 0) + coalesce(e.forwards, 0)) filter (where e.views is not null), 0)::bigint as interactions,
    count(e.views_24h) as sampled24, coalesce(sum(e.views_24h), 0)::bigint as views24";

fn day_of(row: &sqlx::postgres::PgRow) -> Day {
    Day {
        day: row.get("day"),
        posts: row.get("posts"),
        viewed: row.get("viewed"),
        views: row.get("views"),
        interactions: row.get("interactions"),
        sampled24: row.get("sampled24"),
        views24: row.get("views24"),
        subscribers: row.get("subscribers"),
    }
}

/// Days since 1970 of the current UTC day. Today is incomplete and left out.
fn today() -> i64 {
    chrono::Utc::now().timestamp().div_euclid(DAY)
}

async fn tables(state: &AppState) -> ApiResult<Option<(bool, bool)>> {
    if !has_table(state, "mn_post_engagement").await? {
        return Ok(None);
    }
    Ok(Some((has_table(state, "mn_source_subscribers_daily").await?, has_table(state, "mn_source_profiles").await?)))
}

/// One channel: the daily series of the last `days` days and the 7- and
/// 30-day figures with the previous period of each.
pub async fn channel(state: &AppState, channel: i64, days: i64) -> ApiResult<Response> {
    let days = days.clamp(7, MAX_DAYS);
    let end = today();
    let start = end - days.max(MIN_FETCH_DAYS);
    let rows: Rows = match tables(state).await? {
        None => Vec::new(),
        Some((has_daily, has_profiles)) => {
            let subscribers = subscribers_sql("$1", "d.day", has_daily, has_profiles);
            all(state, &format!(
                "with d as (select {DAILY_SUMS} from mn_post_engagement e
                            where e.channel_id = $1 and e.posted_at >= $2 and e.posted_at < $3 group by 1)
                 select d.*, {subscribers} as subscribers from d order by d.day"),
                vec![json!(channel), json!(start * DAY), json!(end * DAY)]).await?
        }
    };
    let list: Vec<Day> = rows.iter().map(day_of).collect();
    let (week, week_before) = compare(&list, end, 7);
    let (month, month_before) = compare(&list, end, 30);
    let series: Vec<Value> = list
        .iter()
        .filter(|day| day.day >= end - days)
        .map(|day| {
            let f = figures(&[day]);
            json!({"day": day.day * DAY, "posts": day.posts, "viewed": day.viewed, "views": day.views,
                "interactions": day.interactions, "sampled24": day.sampled24, "views24": day.views24,
                "subscribers": day.subscribers, "err": f.err, "err24": f.err24, "er": f.er})
        })
        .collect();
    let since = list.first().map(|day| day.day * DAY);
    let since24 = list.iter().find(|day| day.sampled24 > 0).map(|day| day.day * DAY);
    Ok(http::ok(json!({
        "channelId": channel,
        "days": days,
        "series": series,
        "since": since,
        "since24": since24,
        "summary": {
            "week": {"current": week.json(), "previous": week_before.json()},
            "month": {"current": month.json(), "previous": month_before.json()},
        },
    })))
}

/// Every active source with posts in the last 30 days, best ERR first.
pub async fn ranking(state: &AppState) -> ApiResult<Response> {
    let end = today();
    let start = end - RANKING_DAYS;
    let rows: Rows = match tables(state).await? {
        None => Vec::new(),
        Some((has_daily, has_profiles)) => {
            let subscribers = subscribers_sql("d.channel_id", "d.day", has_daily, has_profiles);
            all(state, &format!(
                "with d as (select e.channel_id, {DAILY_SUMS} from mn_post_engagement e
                            where e.posted_at >= $1 and e.posted_at < $2
                              and e.channel_id in (select channel_id from sources where is_active)
                            group by 1, 2)
                 select d.*, {subscribers} as subscribers,
                        coalesce(nullif(s.display_name, ''), s.channel_name) as name, s.username, s.bias
                 from d join sources s on s.channel_id = d.channel_id
                 order by d.channel_id, d.day"),
                vec![json!(start * DAY), json!(end * DAY)]).await?
        }
    };
    struct Channel { name: Option<String>, username: Option<String>, bias: Option<String>, days: Vec<Day> }
    let mut channels: BTreeMap<i64, Channel> = BTreeMap::new();
    for row in &rows {
        let entry = channels.entry(row.get("channel_id")).or_insert_with(|| Channel {
            name: row.get("name"),
            username: row.get("username"),
            bias: row.get("bias"),
            days: Vec::new(),
        });
        entry.days.push(day_of(row));
    }
    let mut list: Vec<(i64, Channel, Figures)> = channels
        .into_iter()
        .map(|(id, channel)| {
            let f = figures(&channel.days.iter().collect::<Vec<_>>());
            (id, channel, f)
        })
        .filter(|(_, channel, f)| ranked(channel.days.iter().rev().find_map(|day| day.subscribers), f.posts))
        .collect();
    list.sort_by(|a, b| b.2.err.unwrap_or(-1.0).total_cmp(&a.2.err.unwrap_or(-1.0)));
    let channels: Vec<Value> = list
        .into_iter()
        .map(|(id, channel, f)| {
            json!({"channelId": id, "name": channel.name, "username": channel.username, "bias": channel.bias,
                "subscribers": channel.days.iter().rev().find_map(|day| day.subscribers),
                "posts": f.posts, "err": f.err, "err24": f.err24, "er": f.er})
        })
        .collect();
    Ok(http::ok(json!({"days": RANKING_DAYS, "channels": channels})))
}

/// Whether a channel is big and active enough to be ranked. Pure.
fn ranked(subscribers: Option<i64>, posts: i64) -> bool {
    subscribers.is_some_and(|s| s >= RANKING_MIN_SUBSCRIBERS) && posts >= RANKING_MIN_POSTS
}

#[cfg(test)]
mod tests {
    use super::*;

    fn day(day: i64, posts: i64, views: i64, interactions: i64, subscribers: Option<i64>) -> Day {
        Day { day, posts, viewed: posts, views, interactions, subscribers, ..Day::default() }
    }

    #[test]
    fn err_weights_each_day_by_its_own_audience() {
        // 2 posts with 500 views at 1000 subscribers, 1 post with 600 views at 2000.
        let a = day(1, 2, 500, 10, Some(1000));
        let b = day(2, 1, 600, 5, Some(2000));
        let result = figures(&[&a, &b]);
        assert_eq!(result.posts, 3);
        // (500/1000 + 600/2000) / 3 posts = 0.8 / 3
        assert!((result.err.unwrap() - 80.0 / 3.0).abs() < 1e-9);
        assert!((result.er.unwrap() - 15.0 / 1100.0 * 100.0).abs() < 1e-9);
        assert_eq!(result.err24, None);
    }

    #[test]
    fn missing_audience_or_views_give_null_not_nan() {
        let unknown = day(1, 3, 300, 0, None);
        let empty = day(2, 0, 0, 0, Some(100));
        let result = figures(&[&unknown, &empty]);
        assert_eq!(result, Figures { posts: 3, err: None, err24: None, er: Some(0.0) });
        assert_eq!(figures(&[]), Figures::default());
    }

    #[test]
    fn err24_uses_only_sampled_posts() {
        let mut d = day(1, 4, 800, 0, Some(100));
        d.sampled24 = 2;
        d.views24 = 100;
        assert!((figures(&[&d]).err24.unwrap() - 50.0).abs() < 1e-9);
    }

    #[test]
    fn compare_splits_into_current_and_previous_windows() {
        let days: Vec<Day> = (0..14).map(|i| day(i, 1, if i >= 7 { 200 } else { 100 }, 0, Some(1000))).collect();
        let (current, previous) = compare(&days, 14, 7);
        assert_eq!((current.posts, previous.posts), (7, 7));
        assert!((current.err.unwrap() - 20.0).abs() < 1e-9);
        assert!((previous.err.unwrap() - 10.0).abs() < 1e-9);
        let (_, before) = compare(&days, 7, 7);
        assert_eq!(before.err, None);
    }

    #[test]
    fn ranking_skips_tiny_channels() {
        assert!(!ranked(Some(35), 9));
        assert!(!ranked(None, 50));
        assert!(!ranked(Some(5_000), 2));
        assert!(ranked(Some(5_000), 9));
    }
}
