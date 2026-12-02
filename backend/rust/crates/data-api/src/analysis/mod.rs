//! Automated channel analysis, run in the background by the data API:
//!
//! - Language: every collected post (`mn_post_text`) gets its language from a
//!   fast local detector; each channel's usual languages follow from those.
//! - Latin names: sources whose name is not in Latin letters get a Latin
//!   display name (translated or transliterated by a free LLM); the original
//!   title stays in `channel_name`.
//! - Profile: category, official account, topics and an automated factuality
//!   rating per channel from a sample of its recent posts, by a free LLM. The
//!   most cited and active channels go first; each is re-rated about monthly.
//!
//! The LLM parts run only with `OPENROUTER_API_KEY` set and send at most one
//! request every `OPENROUTER_INTERVAL_SECS` (default 300) and
//! `OPENROUTER_DAILY_LIMIT` (default 40) a day, to stay inside the free tier.
//! Results go to `mn_channel_analysis`; editors' fields are never overwritten,
//! except a non-Latin `display_name`, which the Latin name replaces.

pub mod lang;
pub mod latin;
pub mod llm;
pub mod prompt;

use std::collections::BTreeMap;
use std::sync::Arc;
use std::time::Duration;

use anyhow::Result;
use serde_json::{json, Value};
use sqlx::types::Json;
use sqlx::Row;

use crate::insights::has_table;
use crate::AppState;
use llm::OpenRouter;

/// Posts given a language per batch, and batches per minute at most.
const DETECT_BATCH: i64 = 5_000;
const DETECT_BATCHES: usize = 10;
/// Usual languages come from this many recent days of posts.
const LANGUAGE_DAYS: i64 = 90;
/// Names sent per request.
const NAMES_PER_REQUEST: usize = 15;
/// A channel needs this many recent posts (last 30 days) to be profiled …
const PROFILE_MIN_POSTS: i64 = 8;
/// … and is profiled again after this many days.
const PROFILE_EVERY_DAYS: i32 = 30;

/// Start the job: language detection every minute, usual languages hourly and,
/// with a key, one LLM request per interval.
pub fn spawn(state: Arc<AppState>) {
    let llm = OpenRouter::from_env();
    if llm.is_none() {
        tracing::info!("OPENROUTER_API_KEY not set: channel profiles and Latin names are off");
    }
    let interval = std::env::var("OPENROUTER_INTERVAL_SECS")
        .ok()
        .and_then(|value| value.trim().parse::<u64>().ok())
        .unwrap_or(300)
        .max(60);
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(60));
        let mut minutes: u64 = 0;
        let mut step: u64 = 0;
        loop {
            tick.tick().await;
            if let Err(error) = detect_languages(&state).await {
                tracing::warn!(%error, "post language detection failed");
            }
            if minutes % 60 == 1 {
                if let Err(error) = refresh_languages(&state).await {
                    tracing::warn!(%error, "channel languages failed");
                }
            }
            if let Some(llm) = &llm {
                // From the third minute on, once per interval.
                if minutes >= 2 && (minutes - 2) % (interval / 60) == 0 {
                    step += 1;
                    if let Err(error) = llm_step(&state, llm, step).await {
                        tracing::warn!(%error, "channel analysis failed");
                    }
                }
            }
            minutes += 1;
        }
    });
}

/// Give the next posts without a language one.
async fn detect_languages(state: &AppState) -> Result<()> {
    if !has_table(state, "mn_post_text").await? {
        return Ok(());
    }
    // Finds the posts still to do without scanning the whole table.
    sqlx::query("create index if not exists mn_post_text_undetected on mn_post_text (channel_id, message_id) where language is null")
        .execute(&state.pool)
        .await?;
    for _ in 0..DETECT_BATCHES {
        let rows = sqlx::query("select channel_id, message_id, text from mn_post_text where language is null limit $1")
            .bind(DETECT_BATCH)
            .fetch_all(&state.pool)
            .await?;
        if rows.is_empty() {
            break;
        }
        let posts: Vec<(i64, i64, String)> = rows.iter().map(|row| (row.get(0), row.get(1), row.get(2))).collect();
        let full = posts.len() as i64 == DETECT_BATCH;
        let detected = tokio::task::spawn_blocking(move || {
            posts.into_iter().map(|(channel, message, text)| (channel, message, lang::detect(&text).to_string())).collect::<Vec<_>>()
        })
        .await?;
        let channels: Vec<i64> = detected.iter().map(|row| row.0).collect();
        let messages: Vec<i64> = detected.iter().map(|row| row.1).collect();
        let languages: Vec<String> = detected.into_iter().map(|row| row.2).collect();
        sqlx::query(
            "update mn_post_text t set language = v.language
             from unnest($1::bigint[], $2::bigint[], $3::text[]) as v(channel_id, message_id, language)
             where t.channel_id = v.channel_id and t.message_id = v.message_id",
        )
        .bind(channels)
        .bind(messages)
        .bind(languages)
        .execute(&state.pool)
        .await?;
        if !full {
            break;
        }
    }
    Ok(())
}

/// Recompute every channel's usual languages from its recent posts.
async fn refresh_languages(state: &AppState) -> Result<()> {
    if !has_table(state, "mn_post_text").await? {
        return Ok(());
    }
    let since = chrono::Utc::now().timestamp() - LANGUAGE_DAYS * 86_400;
    let rows = sqlx::query(
        "select channel_id, language, count(*)::bigint from mn_post_text
         where language is not null and posted_at >= $1 group by 1, 2",
    )
    .bind(since)
    .fetch_all(&state.pool)
    .await?;
    let mut counts: BTreeMap<i64, Vec<(String, i64)>> = BTreeMap::new();
    for row in &rows {
        counts.entry(row.get(0)).or_default().push((row.get(1), row.get(2)));
    }
    let mut channels: Vec<i64> = Vec::new();
    let mut values: Vec<String> = Vec::new();
    for (channel, list) in counts {
        let usual: Vec<Value> = lang::usual(&list).into_iter().map(|(code, share)| json!({"code": code, "share": share})).collect();
        if usual.is_empty() {
            continue;
        }
        channels.push(channel);
        values.push(Value::Array(usual).to_string());
    }
    sqlx::query(
        "insert into mn_channel_analysis (channel_id, languages, languages_at)
         select v.channel_id, v.languages::jsonb, now()
         from unnest($1::bigint[], $2::text[]) as v(channel_id, languages)
         on conflict (channel_id) do update set languages = excluded.languages, languages_at = excluded.languages_at",
    )
    .bind(&channels)
    .bind(&values)
    .execute(&state.pool)
    .await?;
    tracing::info!(channels = channels.len(), "channel languages refreshed");
    Ok(())
}

/// One LLM request: Latin names and profiles take turns while names are due.
async fn llm_step(state: &AppState, llm: &OpenRouter, step: u64) -> Result<()> {
    if step % 2 == 1 && latin_names(state, llm).await? {
        return Ok(());
    }
    if !profile_next(state, llm).await? && step % 2 == 0 {
        latin_names(state, llm).await?;
    }
    Ok(())
}

/// Give the next batch of non-Latin names a Latin one. False when none is due.
async fn latin_names(state: &AppState, llm: &OpenRouter) -> Result<bool> {
    let rows = sqlx::query(
        "select s.channel_id, coalesce(nullif(s.display_name, ''), s.channel_name)
         from sources s left join mn_channel_analysis a on a.channel_id = s.channel_id
         where a.latin_at is null or a.latin_at < now() - interval '7 days'
         order by s.is_active desc, s.channel_id",
    )
    .fetch_all(&state.pool)
    .await?;
    let due: Vec<(i64, String)> = rows
        .iter()
        .map(|row| (row.get::<i64, _>(0), row.get::<Option<String>, _>(1).unwrap_or_default()))
        .filter(|(_, name)| latin::has_non_latin(name))
        .take(NAMES_PER_REQUEST)
        .collect();
    if due.is_empty() {
        return Ok(false);
    }
    let names: Vec<String> = due.iter().map(|(_, name)| name.clone()).collect();
    let count = names.len();
    let (model, latin) = llm
        .ask(prompt::NAMES_SYSTEM, &prompt::names_prompt(&names), |reply| {
            let parsed = prompt::parse_names(reply, count);
            (!parsed.is_empty()).then_some(parsed)
        })
        .await?;
    let mut tx = state.pool.begin().await?;
    for (index, (channel, original)) in due.iter().enumerate() {
        let name = latin.iter().find(|(position, _)| *position == index).map(|(_, name)| name.clone());
        if let Some(name) = &name {
            // Only if the name is still the one that was sent (an editor may have changed it).
            sqlx::query(
                "update sources set display_name = $2
                 where channel_id = $1 and coalesce(nullif(display_name, ''), channel_name) = $3",
            )
            .bind(channel)
            .bind(name)
            .bind(original)
            .execute(&mut *tx)
            .await?;
        }
        sqlx::query(
            "insert into mn_channel_analysis (channel_id, latin_name, original_name, latin_at)
             values ($1, $2, $3, now())
             on conflict (channel_id) do update set latin_name = coalesce(excluded.latin_name, mn_channel_analysis.latin_name),
               original_name = case when excluded.latin_name is null then mn_channel_analysis.original_name
                                    else excluded.original_name end,
               latin_at = excluded.latin_at",
        )
        .bind(channel)
        .bind(&name)
        .bind(original)
        .execute(&mut *tx)
        .await?;
    }
    tx.commit().await?;
    tracing::info!(model, sent = count, named = latin.len(), "latin channel names set");
    Ok(true)
}

/// Profile the most important channel that is due. False when none is due.
async fn profile_next(state: &AppState, llm: &OpenRouter) -> Result<bool> {
    if !has_table(state, "mn_post_text").await? {
        return Ok(false);
    }
    let profiles = has_table(state, "mn_source_profiles").await?;
    let (columns, join) = if profiles {
        ("coalesce(nullif(p.description, ''), s.description), p.verified, p.subscribers::bigint",
         "left join mn_source_profiles p on p.channel_id = s.channel_id")
    } else {
        ("s.description, null::boolean, null::bigint", "")
    };
    let since = chrono::Utc::now().timestamp() - 30 * 86_400;
    let sql = format!(
        "with recent as (
           select channel_id, count(*)::bigint as posts from mn_post_text where posted_at >= $1 group by 1
         ), cited as (
           select cited_id, sum(weight)::bigint as weight from citation_edges_v2 group by 1
         )
         select s.channel_id, s.channel_name, s.username, {columns}
         from sources s
         join recent r on r.channel_id = s.channel_id
         left join cited c on c.cited_id = s.channel_id
         left join mn_channel_analysis a on a.channel_id = s.channel_id
         {join}
         where r.posts >= $2
           and (a.analysed_at is null or a.analysed_at < now() - make_interval(days => $3))
           and (a.attempted_at is null or a.attempted_at < now() - interval '1 day')
         order by (a.analysed_at is null) desc,
                  coalesce(c.weight, 0) * 3 + r.posts + case when s.is_active then 100 else 0 end desc,
                  s.channel_id
         limit 1"
    );
    let Some(row) = sqlx::query(sqlx::AssertSqlSafe(sql))
        .bind(since)
        .bind(PROFILE_MIN_POSTS)
        .bind(PROFILE_EVERY_DAYS)
        .fetch_optional(&state.pool)
        .await?
    else {
        return Ok(false);
    };
    let channel: i64 = row.get(0);
    let posts = sqlx::query(
        "select text from mn_post_text where channel_id = $1 and length(text) >= 40
         order by posted_at desc limit $2",
    )
    .bind(channel)
    .bind(prompt::MAX_POSTS as i64)
    .fetch_all(&state.pool)
    .await?;
    let input = prompt::ChannelInput {
        title: row.get(1),
        username: row.get(2),
        description: row.get(3),
        verified: row.get(4),
        subscribers: row.get(5),
        posts: posts.iter().map(|post| post.get(0)).collect(),
    };
    // Mark the attempt first, so a channel the models cannot handle waits a day.
    sqlx::query(
        "insert into mn_channel_analysis (channel_id, attempted_at) values ($1, now())
         on conflict (channel_id) do update set attempted_at = excluded.attempted_at",
    )
    .bind(channel)
    .execute(&state.pool)
    .await?;
    match llm.ask(prompt::PROFILE_SYSTEM, &prompt::profile_prompt(&input), prompt::parse_profile).await {
        Ok((model, profile)) => {
            sqlx::query(
                "update mn_channel_analysis set category = $2, official = $3, topics = $4, factuality = $5,
                   factuality_note = $6, posts_sampled = $7, model = $8, analysed_at = now(), error = null
                 where channel_id = $1",
            )
            .bind(channel)
            .bind(&profile.category)
            .bind(profile.official)
            .bind(Json(&profile.topics))
            .bind(profile.factuality)
            .bind(&profile.factuality_note)
            .bind(input.posts.len() as i32)
            .bind(&model)
            .execute(&state.pool)
            .await?;
            tracing::info!(channel, model, category = profile.category, "channel profiled");
        }
        Err(error) => {
            let message: String = error.to_string().chars().take(500).collect();
            sqlx::query("update mn_channel_analysis set error = $2 where channel_id = $1")
                .bind(channel)
                .bind(&message)
                .execute(&state.pool)
                .await?;
            return Err(error);
        }
    }
    Ok(true)
}
