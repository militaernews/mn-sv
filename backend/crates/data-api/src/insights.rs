//! Newsmix figures: the overview behind the stats page, and the measured
//! reliability signals per source.
//!
//! A background job refreshes the citation views and recomputes the signals
//! every hour; the overview is computed on request and cached by the site.

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, LazyLock, Mutex};
use std::time::Duration;

use axum::response::Response;
use serde_json::{json, Value};
use sqlx::Row;

use crate::dbutil::{all, rows_to_json, ApiResult, Rows};
use crate::{bias, AppState};
use mn_core::http;

/// Posts from this many recent days feed the signals.
pub const WINDOW_DAYS: i64 = 14;
/// Two posts corroborate each other when they appear within this many seconds.
const MATCH_WINDOW_S: i64 = 12 * 3600;
/// At least this many distinctive words must be shared …
const MIN_SHARED: usize = 4;
/// … and they must make up this share of the two posts' words (Jaccard).
const MIN_JACCARD: f64 = 0.2;
/// Upper bound on posts read per run, to keep memory flat.
const MAX_POSTS: i64 = 200_000;

/// The size of the collected corpus, for the research page: channels, texts,
/// languages, readings, citations and the covered time span. Each optional
/// table drops out on its own when it is missing.
pub async fn corpus(state: &AppState) -> ApiResult<Response> {
    let channels = all(state, "select count(*)::bigint as channels, \
        (count(*) filter (where is_active))::bigint as active from sources", vec![]).await?;
    let texts = optional(state, "mn_post_text",
        "select count(*)::bigint as texts, \
                (count(distinct language) filter (where coalesce(language, '') <> ''))::bigint as languages, \
                min(posted_at)::bigint as first_post, max(posted_at)::bigint as last_post from mn_post_text").await?;
    let readings = optional(state, "mn_post_engagement",
        "select count(*)::bigint as readings from mn_post_engagement").await?;
    let citations = optional(state, "citation_edges_v2",
        "select count(*)::bigint as citations from citation_edges_v2").await?;
    let mut body = channels
        .first()
        .map(crate::dbutil::row_to_json)
        .unwrap_or_else(|| json!({}));
    for row in [texts.first(), readings.first(), citations.first()].into_iter().flatten() {
        if let (Value::Object(target), Value::Object(part)) = (&mut body, crate::dbutil::row_to_json(row)) {
            target.extend(part);
        }
    }
    Ok(http::ok(json!({ "corpus": body })))
}

/// One recent post, reduced to what the signals need.
#[derive(Debug, Clone)]
pub struct Sample {
    pub channel: i64,
    pub at: i64,
    pub text: String,
}

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct Signals {
    /// Posts with text in the window.
    pub posts: u32,
    /// Posts with a similar post from another tracked source nearby in time.
    pub corroborated: u32,
    /// Posts that link to something (a channel, an article).
    pub sourced: u32,
}

/// Distinctive words: lowercase, at least five letters or digits, no duplicates.
pub fn words(text: &str) -> Vec<String> {
    let mut seen = HashSet::new();
    text.split(|c: char| !c.is_alphanumeric())
        .filter(|word| word.chars().count() >= 5)
        .map(str::to_lowercase)
        .filter(|word| !word.starts_with("http") && seen.insert(word.clone()))
        .collect()
}

pub fn has_link(text: &str) -> bool {
    text.contains("http://") || text.contains("https://") || text.contains("t.me/")
}

/// Count corroborated and sourced posts per channel. Pure, so it is unit-tested.
///
/// Words used by many posts (more than 1 % of them, at least five) say nothing
/// about a story and are ignored. A post counts as corroborated when a post from
/// a different channel within [`MATCH_WINDOW_S`] shares enough of the rest.
pub fn compute(samples: &[Sample]) -> HashMap<i64, Signals> {
    let tokens: Vec<Vec<String>> = samples.iter().map(|sample| words(&sample.text)).collect();
    let mut frequency: HashMap<&str, usize> = HashMap::new();
    for list in &tokens {
        for word in list {
            *frequency.entry(word.as_str()).or_default() += 1;
        }
    }
    let common = (samples.len() / 100).max(5);
    let distinctive: Vec<Vec<&str>> = tokens
        .iter()
        .map(|list| list.iter().map(String::as_str).filter(|word| frequency[word] <= common).collect())
        .collect();
    let mut postings: HashMap<&str, Vec<usize>> = HashMap::new();
    for (index, list) in distinctive.iter().enumerate() {
        for word in list {
            postings.entry(word).or_default().push(index);
        }
    }

    let mut result: HashMap<i64, Signals> = HashMap::new();
    for (index, sample) in samples.iter().enumerate() {
        let entry = result.entry(sample.channel).or_default();
        entry.posts += 1;
        if has_link(&sample.text) {
            entry.sourced += 1;
        }
        let own = &distinctive[index];
        if own.len() < MIN_SHARED {
            continue;
        }
        let mut shared: HashMap<usize, usize> = HashMap::new();
        for word in own {
            for &other in &postings[word] {
                let candidate = &samples[other];
                if candidate.channel != sample.channel && (candidate.at - sample.at).abs() <= MATCH_WINDOW_S {
                    *shared.entry(other).or_default() += 1;
                }
            }
        }
        let corroborated = shared.iter().any(|(&other, &count)| {
            let union = own.len() + distinctive[other].len() - count;
            count >= MIN_SHARED && union > 0 && count as f64 / union as f64 >= MIN_JACCARD
        });
        if corroborated {
            result.get_mut(&sample.channel).expect("entry exists").corroborated += 1;
        }
    }
    result
}

/// Newest post seen by the last successful refresh, so an idle hour does no work.
static LAST_REFRESHED: std::sync::Mutex<Option<i64>> = std::sync::Mutex::new(None);

/// Refresh the citation views and the signals table. Errors are logged by the caller.
pub async fn refresh(state: &AppState) -> anyhow::Result<()> {
    // Everything below derives from `posts`: with no new post since the last
    // successful run the views and signals would come out identical.
    let newest: Option<i64> =
        sqlx::query_scalar("select extract(epoch from max(created_at))::bigint from posts")
            .fetch_one(&state.pool)
            .await?;
    if newest.is_some() && *LAST_REFRESHED.lock().unwrap() == newest {
        return Ok(());
    }
    for view in ["citation_edges_v2", "channel_stats"] {
        sqlx::raw_sql(sqlx::AssertSqlSafe(format!("refresh materialized view concurrently {view}")))
            .execute(&state.pool)
            .await?;
    }
    let rows = sqlx::query(
        "select source_channel_id, extract(epoch from created_at)::bigint, left(message_text, 800)
         from posts where created_at >= now() - make_interval(days => $1::int)
           and message_text is not null and message_text <> ''
         order by created_at desc limit $2",
    )
    .bind(WINDOW_DAYS as i32)
    .bind(MAX_POSTS)
    .fetch_all(&state.pool)
    .await?;
    let samples: Vec<Sample> = rows
        .iter()
        .map(|row| Sample { channel: row.get(0), at: row.get(1), text: row.get(2) })
        .collect();
    drop(rows);
    let posts = samples.len();
    // Comparing up to MAX_POSTS posts takes seconds of CPU: keep it off the
    // async workers that serve requests meanwhile.
    let signals = tokio::task::spawn_blocking(move || compute(&samples)).await?;

    // One statement for every source instead of one round trip each.
    let mut channels = Vec::with_capacity(signals.len());
    let (mut counts, mut corroborated, mut sourced) = (Vec::new(), Vec::new(), Vec::new());
    for (channel, value) in &signals {
        channels.push(*channel);
        counts.push(i32::try_from(value.posts).unwrap_or(i32::MAX));
        corroborated.push(i32::try_from(value.corroborated).unwrap_or(i32::MAX));
        sourced.push(i32::try_from(value.sourced).unwrap_or(i32::MAX));
    }
    let mut tx = state.pool.begin().await?;
    sqlx::query("delete from source_signals").execute(&mut *tx).await?;
    sqlx::query(
        "insert into source_signals (channel_id, posts, corroborated, sourced, window_days)
         select channel_id, posts, corroborated, sourced, $5
         from unnest($1::bigint[], $2::int[], $3::int[], $4::int[]) as s(channel_id, posts, corroborated, sourced)",
    )
    .bind(&channels)
    .bind(&counts)
    .bind(&corroborated)
    .bind(&sourced)
    .bind(WINDOW_DAYS as i32)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    refresh_post_daily(state).await?;
    // Only a finished run may make the next one skip.
    *LAST_REFRESHED.lock().unwrap() = newest;
    tracing::info!(posts, sources = signals.len(), "newsmix signals refreshed");
    Ok(())
}

/// Daily post counts per media type, for the global history chart.
///
/// `mn_post_engagement` holds millions of rows, so grouping it by calendar
/// bucket on every request took seconds. This tiny rollup is recomputed from
/// the last stored day on: a normal run only reads the last day or two, and a
/// gap (downtime, a fresh table) is filled from where the table actually ends.
async fn refresh_post_daily(state: &AppState) -> anyhow::Result<()> {
    if !has_table(state, "mn_post_engagement").await? {
        return Ok(());
    }
    let mut tx = state.pool.begin().await?;
    sqlx::query(
        "create table if not exists mn_post_daily (
           day bigint not null, media text not null, posts bigint not null,
           primary key (day, media))",
    )
    .execute(&mut *tx)
    .await?;
    let last: Option<i64> =
        sqlx::query_scalar("select max(day) from mn_post_daily").fetch_one(&mut *tx).await?;
    // One day back also covers posts that arrived late, not just the newest day.
    let from_day = last.map(|day| (day - 1).max(0));
    if let Some(day) = from_day {
        sqlx::query("delete from mn_post_daily where day >= $1").bind(day).execute(&mut *tx).await?;
    }
    sqlx::query(
        "insert into mn_post_daily (day, media, posts)
         select posted_at / 86400, coalesce(media_type, 'text'), count(*)
         from mn_post_engagement where posted_at >= $1 and posted_at is not null group by 1, 2
         on conflict (day, media) do update set posts = excluded.posts",
    )
    .bind(from_day.unwrap_or(0) * 86_400)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(())
}

/// Run [`refresh`] now and then every hour.
pub fn spawn_refresh(state: Arc<AppState>) {
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(3600));
        loop {
            tick.tick().await;
            if let Err(error) = refresh(&state).await {
                tracing::warn!(%error, "newsmix refresh failed");
            }
        }
    });
}

/// Keep the last sample per day for each channel, so the trend stays small.
pub fn daily_last(samples: &[(String, i64, i64)]) -> HashMap<String, Vec<(i64, i64)>> {
    let mut days: HashMap<String, Vec<(i64, i64)>> = HashMap::new();
    for (username, at, subscribers) in samples {
        let list = days.entry(username.clone()).or_default();
        let day = at.div_euclid(86_400);
        match list.last_mut() {
            Some(last) if last.0.div_euclid(86_400) == day => *last = (*at, *subscribers),
            _ => list.push((*at, *subscribers)),
        }
    }
    days
}

/// Tables filled by the collector's crawler. They may not exist yet on a fresh
/// database, so every query against them goes through [`optional`].
const CRAWLER_TABLES: [&str; 7] = ["mn_source_profiles", "mn_source_links", "mn_source_posts_daily",
    "mn_post_engagement", "mn_source_subscribers_daily", "mn_post_text", "mn_post_events"];

/// Schema objects seen to exist. Tables and columns are only ever added, never
/// dropped, so a positive answer stays true and is not asked again; a missing
/// one is checked on every call until it appears.
static EXISTING: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(Default::default);

/// Whether `key` is known to exist, else the answer of `sql` (one boolean
/// column, `$1` bound to `param`), remembered once it is true.
pub(crate) async fn exists(state: &AppState, key: &str, sql: &str, param: &str) -> ApiResult<bool> {
    if EXISTING.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).contains(key) {
        return Ok(true);
    }
    let rows = all(state, sql, vec![json!(param)]).await?;
    let found = rows.first().map(|row| row.get::<Option<bool>, _>(0).unwrap_or(false)).unwrap_or(false);
    if found {
        EXISTING.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).insert(key.to_string());
    }
    Ok(found)
}

pub(crate) async fn has_table(state: &AppState, table: &str) -> ApiResult<bool> {
    debug_assert!(CRAWLER_TABLES.contains(&table) || table == "mn_post_daily" || table == "bloats");
    exists(state, table, "select to_regclass($1) is not null", table).await
}

/// Rows of `sql`, or none when `table` does not exist yet.
async fn optional(state: &AppState, table: &str, sql: &str) -> ApiResult<Rows> {
    if has_table(state, table).await? { all(state, sql, vec![]).await } else { Ok(Vec::new()) }
}

/// Links between tracked sources: forwards and mentions found by the crawler,
/// merged with the mentions in collected posts (the larger mention count wins,
/// as both see the same `t.me` links). Targets outside the catalogue are kept
/// too, so the network can show them as untracked channels.
pub async fn edges(state: &AppState) -> ApiResult<Rows> {
    if !has_table(state, "mn_source_links").await? {
        return all(state,
            "select citing_id, cited_id, 0::bigint as forwards, weight::bigint as mentions, weight::bigint as weight
             from citation_edges_v2", vec![]).await;
    }
    all(state,
        "select coalesce(c.citing_id, l.from_channel_id) as citing_id,
                coalesce(c.cited_id, l.to_channel_id) as cited_id,
                coalesce(l.forwards, 0)::bigint as forwards,
                greatest(coalesce(c.weight, 0), coalesce(l.mentions, 0))::bigint as mentions,
                (coalesce(l.forwards, 0) + greatest(coalesce(c.weight, 0), coalesce(l.mentions, 0)))::bigint as weight
         from citation_edges_v2 c
         full join (select from_channel_id, to_channel_id, forwards, mentions from mn_source_links
                    where to_channel_id is not null) l
           on l.from_channel_id = c.citing_id and l.to_channel_id = c.cited_id", vec![]).await
}

/// Everything the stats page shows, in one response.
pub async fn overview(state: &AppState, days: i64) -> ApiResult<Response> {
    // The queries are independent, so they all run at once: the response waits
    // for the slowest one instead of for the sum of all of them.
    let window = if days > 0 { format!(" and day >= current_date - {days}") } else { String::new() };
    let daily_sql = format!(
        "select extract(epoch from day)::bigint as day, sum(posts)::bigint as posts,
                sum(forwards)::bigint as forwards
         from mn_source_posts_daily where day < current_date{window}
         group by day order by day"
    );
    let end = chrono::Utc::now().timestamp() / 3_600 * 3_600;
    // One day is a single daily bucket, so the 24-hour view reads the last 24
    // complete hours from the per-post table instead.
    let hourly = async {
        if days != 1 || !has_table(state, "mn_post_engagement").await? {
            return Ok(Vec::new() as Rows);
        }
        all(state,
            "select (posted_at / 3600 * 3600)::bigint as hour, count(*)::bigint as posts,
                    count(*) filter (where is_forward)::bigint as forwards
             from mn_post_engagement where posted_at >= $1 and posted_at < $2
             group by 1 order by 1", vec![json!(end - 24 * 3_600), json!(end)]).await
    };
    let since = chrono::Utc::now().timestamp() - 30 * 86_400;
    let (
        sources, biases, activity, headlines, categories, languages, posts, feeds,
        top_all, citations, daily, hourly, top_recent, reach, untracked, samples
    ) = tokio::try_join!(
        all(state,
            "select count(*) as total, count(*) filter (where is_active) as active,
                    count(*) filter (where reliability is not null) as rated,
                    count(*) filter (where is_active and coalesce(s.official, a.official, false)) as official
             from sources s left join mn_channel_analysis a on a.channel_id = s.channel_id", vec![]),
        // A source filed under several countries counts once for each of them.
        all(state, "select bias, count(*) from sources where is_active group by bias", vec![]),
        // Publishing activity per country over the last four weeks, for the country
        // briefs on Intel: total posts, how many sources were active, and each week.
        optional(state, "mn_source_posts_daily",
            "select s.bias, sum(d.posts)::bigint as posts, count(distinct d.channel_id) as active,
                    sum(case when d.day >= current_date - 7 then d.posts else 0 end)::bigint as week1,
                    sum(case when d.day >= current_date - 14 and d.day < current_date - 7 then d.posts else 0 end)::bigint as week2,
                    sum(case when d.day >= current_date - 21 and d.day < current_date - 14 then d.posts else 0 end)::bigint as week3,
                    sum(case when d.day < current_date - 21 then d.posts else 0 end)::bigint as week4
             from sources s join mn_source_posts_daily d on d.channel_id = s.channel_id
             where s.is_active and d.day >= current_date - 28
             group by s.bias"),
        // The newest reports per country, so the situation card has something to read.
        // Three per channel is enough: a post in a country's top three is always in
        // its channel's top three, and the small sort then stays in memory.
        optional(state, "mn_post_text",
            "select bias, channel_name, text, posted_at from (
                 select s.bias, coalesce(nullif(s.display_name, ''), s.channel_name) as channel_name,
                        t.text, t.posted_at,
                        row_number() over (partition by s.bias order by t.posted_at desc) as rn
                 from sources s
                 cross join lateral (
                     select text, posted_at from mn_post_text t
                     where t.channel_id = s.channel_id
                       and t.posted_at >= extract(epoch from now())::bigint - 1209600
                     order by t.posted_at desc limit 3
                 ) t
                 where s.is_active
             ) recent where rn <= 3"),
        // The editors' category where set, else the automated suggestion.
        all(state,
            "select coalesce(nullif(s.category, ''), a.category, '') as category, count(*) as sources
             from sources s left join mn_channel_analysis a on a.channel_id = s.channel_id
             where s.is_active group by 1 order by 2 desc, 1", vec![]),
        all(state,
            "select coalesce(nullif(language, ''), '') as language, count(*) as sources from sources
             where is_active group by 1 order by 2 desc", vec![]),
        all(state,
            "select count(*) as total, count(*) filter (where destination is not null) as forwarded from posts",
            vec![]),
        all(state,
            "select d.channel_id as \"channelId\", d.name, count(p.destination) as posts,
                    (select count(*) from sources s where s.destination = d.channel_id and s.is_active) as sources
             from destinations d left join posts p on p.destination = d.channel_id
             group by d.channel_id, d.name order by posts desc", vec![]),
        all(state,
            "select s.channel_id as \"channelId\", coalesce(nullif(s.display_name, ''), s.channel_name) as name,
                    s.username, s.bias, c.posts
             from channel_stats c join sources s on s.channel_id = c.channel_id
             order by c.posts desc limit 10", vec![]),
        all(state,
            "select count(*) as links, coalesce(sum(weight), 0)::bigint as mentions,
                    count(distinct cited_id) as cited from citation_edges_v2", vec![]),
        // What the tracked sources publish themselves, from the crawler.
        // 0 days means the whole collected history.
        optional(state, "mn_source_posts_daily", &daily_sql),
        hourly,
        optional(state, "mn_source_posts_daily",
            "select s.channel_id as \"channelId\", coalesce(nullif(s.display_name, ''), s.channel_name) as name,
                    s.username, s.bias, sum(d.posts)::bigint as posts
             from mn_source_posts_daily d join sources s on s.channel_id = d.channel_id
             where d.day >= current_date - 30
             group by 1, 2, 3, 4 order by posts desc limit 10"),
        optional(state, "mn_source_profiles",
            "select count(*) as profiled, coalesce(sum(p.subscribers), 0)::bigint as subscribers,
                    avg(p.forward_share)::float8 as \"forwardShare\"
             from mn_source_profiles p join sources s on s.channel_id = p.channel_id where s.is_active"),
        optional(state, "mn_source_links",
            "select to_channel_id as \"channelId\", max(to_username) as username, max(to_title) as title,
                    sum(forwards)::bigint as forwards, sum(mentions)::bigint as mentions,
                    count(*)::bigint as sources
             from mn_source_links where to_channel_id not in (select channel_id from sources)
             group by to_channel_id order by sum(forwards + mentions) desc limit 10"),
        all(state,
            "select username, recorded_at, subscribers::bigint from mn_channel_stats
             where recorded_at >= $1 order by username, recorded_at", vec![json!(since)])
    )?;
    let biases: Vec<(Option<String>, i64)> = biases.iter().map(|row| (row.get(0), row.get(1))).collect();
    let region_counts = bias::count(&biases);
    let mut per_region: HashMap<String, (i64, i64, [i64; 4])> = HashMap::new();
    for row in &activity {
        let bias: Option<String> = row.get(0);
        let posts: i64 = row.get(1);
        let active: i64 = row.get(2);
        // Oldest week first.
        let weeks = [row.get(6), row.get(5), row.get(4), row.get(3)];
        for code in bias::codes(bias.as_deref().unwrap_or("")) {
            let entry = per_region.entry(code).or_default();
            entry.0 += posts;
            entry.1 += active;
            for (index, week) in weeks.iter().enumerate() {
                entry.2[index] += week;
            }
        }
    }
    let mut news: HashMap<String, Vec<Value>> = HashMap::new();
    for row in &headlines {
        let bias: Option<String> = row.get(0);
        let channel: String = row.get(1);
        let text: String = row.get(2);
        let at: i64 = row.get(3);
        let line = text.replace(['\n', '\r'], " ");
        let line = line.trim();
        let line = if line.chars().count() > 180 {
            format!("{}…", line.chars().take(180).collect::<String>().trim_end())
        } else {
            line.to_string()
        };
        for code in bias::codes(bias.as_deref().unwrap_or("")) {
            let list = news.entry(code).or_default();
            if list.len() < 3 {
                list.push(json!({"text": line, "at": at, "channel": channel}));
            }
        }
    }
    let regions: Vec<Value> = region_counts.iter()
        .map(|(region, sources)| {
            let (posts, active, weeks) = per_region.get(region).copied().unwrap_or((0, 0, [0; 4]));
            let headlines = news.get(region).cloned().unwrap_or_default();
            json!({"region": region, "sources": sources, "posts": posts, "active": active, "weeks": weeks, "headlines": headlines})
        })
        .collect();
    let mut sources_json = sources.first().map(crate::dbutil::row_to_json).unwrap_or_else(|| json!({}));
    sources_json["regions"] = json!(region_counts.iter().filter(|(region, _)| !region.is_empty()).count());
    let samples: Vec<(String, i64, i64)> = samples
        .iter()
        .map(|row| (row.get::<String, _>(0), row.get::<i64, _>(1), row.get::<i64, _>(2)))
        .collect();
    let trends: serde_json::Map<String, Value> = daily_last(&samples)
        .into_iter()
        .map(|(username, points)| {
            let points: Vec<Value> = points.into_iter().map(|(at, subscribers)| json!([at, subscribers])).collect();
            (username, Value::Array(points))
        })
        .collect();

    let first = |rows: &Rows| rows.first().map(crate::dbutil::row_to_json).unwrap_or(Value::Null);
    Ok(http::ok(json!({
        "sources": sources_json,
        "regions": regions,
        "categories": rows_to_json(&categories),
        "languages": rows_to_json(&languages),
        "posts": first(&posts),
        "reach": first(&reach),
        "daily": rows_to_json(&daily),
        "hourly": rows_to_json(&hourly),
        "feeds": rows_to_json(&feeds),
        "topRecent": rows_to_json(&top_recent),
        "topAll": rows_to_json(&top_all),
        "untracked": rows_to_json(&untracked),
        "citations": first(&citations),
        "subscribers": Value::Object(trends),
    })))
}

/// Measured signals per source: the corroboration figures computed here plus
/// the crawler's profile (audience, posting rate, share of forwards).
pub async fn signals(state: &AppState) -> ApiResult<Rows> {
    if !has_table(state, "mn_source_profiles").await? {
        return all(state,
            "select channel_id as \"channelId\", posts, corroborated, sourced, window_days as \"windowDays\",
                    extract(epoch from computed_at)::bigint as \"computedAt\"
             from source_signals", vec![]).await;
    }
    all(state,
        "select coalesce(g.channel_id, p.channel_id) as \"channelId\", g.posts, g.corroborated, g.sourced,
                g.window_days as \"windowDays\", extract(epoch from g.computed_at)::bigint as \"computedAt\",
                p.subscribers, p.posts_per_day::float8 as \"postsPerDay\",
                p.forward_share::float8 as \"forwardShare\", p.last_post_at as \"lastPostAt\",
                p.created_at as \"createdAt\", p.invite_link as \"inviteLink\",
                p.invite_fetched_at as \"inviteFetchedAt\"
         from source_signals g full join mn_source_profiles p on p.channel_id = g.channel_id", vec![]).await
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(channel: i64, at: i64, text: &str) -> Sample {
        Sample { channel, at, text: text.to_string() }
    }

    #[test]
    fn words_are_long_lowercase_and_unique() {
        assert_eq!(words("Kyiv: Drohnen über Charkiw, Drohnen! https://x.y"), vec!["drohnen", "charkiw"]);
    }

    #[test]
    fn similar_posts_from_other_channels_corroborate() {
        let story = "Explosions reported near Belgorod airfield after drone attack overnight according regional governor";
        let mut samples = vec![
            sample(1, 1_000, story),
            sample(2, 5_000, "Governor: drone attack overnight, explosions near Belgorod airfield reported"),
            // Same story from the same channel does not count.
            sample(1, 2_000, story),
            // Same words a week later are a different event.
            sample(3, 1_000 + 7 * 86_400, story),
        ];
        // Filler so the story words are not "common" (the threshold is at least five posts).
        for index in 0..20 {
            samples.push(sample(9, index, &format!("unrelated filler number{index} weather report sunshine")));
        }
        let result = compute(&samples);
        assert_eq!(result[&1], Signals { posts: 2, corroborated: 2, sourced: 0 });
        assert_eq!(result[&2].corroborated, 1);
        assert_eq!(result[&3].corroborated, 0);
    }

    #[test]
    fn links_count_as_sourced() {
        let result = compute(&[sample(1, 0, "Quelle: https://example.org/a"), sample(1, 1, "Ohne Quelle")]);
        assert_eq!(result[&1], Signals { posts: 2, corroborated: 0, sourced: 1 });
    }

    #[test]
    fn keeps_the_last_sample_per_day() {
        let day = 86_400;
        let samples = vec![
            ("a".to_string(), day + 10, 100),
            ("a".to_string(), day + 20, 110),
            ("a".to_string(), 2 * day + 5, 120),
            ("b".to_string(), day, 7),
        ];
        let result = daily_last(&samples);
        assert_eq!(result["a"], vec![(day + 20, 110), (2 * day + 5, 120)]);
        assert_eq!(result["b"], vec![(day, 7)]);
    }
}
