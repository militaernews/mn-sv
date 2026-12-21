//! Background loops of one collector instance: account status, daily crawl, 24-hour engagement
//! sampler, history backfill, channel statistics and the connection heartbeat. A failure in one
//! run is logged (and reported) and never stops the loop.

use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use std::time::{Duration, Instant};

use anyhow::{anyhow, Result};
use chrono::{DateTime, Utc};
use serde_json::json;

use crate::app::App;
use crate::db::{self, BackfillState, Link, Profile, StatusRow};
use crate::logic::{
    backfill_floor, in_window, mentioned_usernames, missing_sample, new_channels, percent, plan, reading, same_channel, stops_at, summarise, top_invites,
    ChatKind, CrawledPost, DAYS, INVITE_RECHECK, JOINS_PER_RUN, MIN_FREE_SLOTS, WINDOW,
};
use crate::tg::{flood_wait_of, FullChannel, History};
use grammers_client::session::types::PeerRef;

const STATUS_INTERVAL: Duration = Duration::from_secs(15 * 60);
const STATUS_FIRST_RUN: Duration = Duration::from_secs(90);
const CRAWL_FIRST_RUN: Duration = Duration::from_secs(300);
const CRAWL_HISTORY: usize = 400;
const CRAWL_PAUSE: Duration = Duration::from_secs(3);
const RECRAWL_AFTER: i64 = 20 * 3600;
/// Linked channels are queued a few minutes after start, then twice a day.
const EXPAND_FIRST_RUN: Duration = Duration::from_secs(600);
const EXPAND_INTERVAL: Duration = Duration::from_secs(6 * 3600);
const SAMPLE_INTERVAL: Duration = Duration::from_secs(2 * 3600);
const SAMPLE_FIRST_RUN: Duration = Duration::from_secs(120);
const JOINED_REFRESH: Duration = Duration::from_secs(6 * 3600);
const BACKFILL_FIRST_RUN: Duration = Duration::from_secs(600);
const BACKFILL_BATCH: usize = 500;
const BACKFILL_PAUSE: Duration = Duration::from_secs(2);
const STATS_INTERVAL: Duration = Duration::from_secs(3600);
const STATS_POSTS: usize = 50;
const STATS_PAUSE: Duration = Duration::from_secs(2);
const HEARTBEAT_INTERVAL: Duration = Duration::from_secs(300);
const HEARTBEAT_TIMEOUT: Duration = Duration::from_secs(60);

pub const DEFAULT_STATS_CHANNELS: [&str; 20] = [
    "MilitaerNews", "MilitaryNewsEN", "MilitaryNewsTR", "MilitaryNewsFA", "MilitaryNewsRU",
    "MilitaryNewsBR", "MilitaryNewsES", "MilitaryNewsFR", "MilitaryNewsITA", "MilitaryNewsAR",
    "MilitaryNewsIDN", "MilitaerMemes", "newsmix_ukraine", "newsmix_kaukasus", "newsmix_afrika",
    "newsmix_israel", "newsmix_suedamerika", "newsmix_asien", "blog_itisinteresting",
    "FinanzPionier",
];

fn now() -> i64 {
    Utc::now().timestamp()
}

/// Sleeps out a flood wait the error carries; returns whether it was one.
async fn sleep_flood(error: &anyhow::Error) -> bool {
    match flood_wait_of(error) {
        Some(seconds) => {
            tracing::info!(seconds, "flood wait");
            tokio::time::sleep(Duration::from_secs(seconds + 5)).await;
            true
        }
        None => false,
    }
}

// ── Heartbeat ────────────────────────────────────────────────────────────────

/// Probes the connection and exits the process when Telegram stops answering, so the service
/// manager restarts it instead of leaving a wedged client running.
pub async fn heartbeat(app: Arc<App>) {
    loop {
        tokio::time::sleep(HEARTBEAT_INTERVAL).await;
        match tokio::time::timeout(HEARTBEAT_TIMEOUT, app.tg.client.get_me()).await {
            Ok(Ok(_)) => {}
            Ok(Err(error)) if crate::tg::flood_wait(&error).is_some() => {}
            outcome => {
                let error = match outcome {
                    Ok(Err(error)) => error.to_string(),
                    _ => "timed out".to_string(),
                };
                tracing::error!(%error, "heartbeat failed, exiting for restart");
                std::process::exit(1);
            }
        }
    }
}

// ── Status ───────────────────────────────────────────────────────────────────

/// Every 15 minutes: refresh the monitored sources, count dialogs against the join limit,
/// join missing public sources and write `mn_collector_status`.
pub async fn status_loop(app: Arc<App>) {
    let mut first = true;
    loop {
        tokio::time::sleep(if first { STATUS_FIRST_RUN } else { STATUS_INTERVAL }).await;
        first = false;
        // Sources an admin moved to this account are monitored without a restart.
        if let Err(error) = app.refresh_sources().await {
            tracing::warn!(error = format!("{error:#}"), "refreshing the sources failed");
        }
        if let Err(error) = account_status(&app).await {
            tracing::warn!(error = format!("{error:#}"), "collector status failed");
            if let Err(e) = db::status_error(&app.db, app.account.api_id, &format!("{error:#}")).await {
                tracing::debug!(error = %e, "recording the status error failed");
            }
        }
    }
}

async fn account_status(app: &App) -> Result<()> {
    let (user_id, username, premium) = app.tg.me().await?;
    *app.me_username.write().await = username.clone();
    resolve_requests(app).await;
    let entries = app.tg.dialogs().await?;
    let assigned = db::assigned_sources(&app.db, app.account.api_id).await?;
    let result = plan(&entries, &assigned, premium);

    let mut error = None;
    let mut joined_now = HashSet::new();
    for row in &result.join {
        let name = row.username.clone().unwrap_or_default();
        let outcome = async {
            let peer = app.tg.resolve(&name).await?.ok_or_else(|| anyhow!("username not found"))?;
            let chat = app.tg.client.join_chat(peer).await?;
            let found = chat.map(|chat| chat.id()).unwrap_or(peer.id).bot_api_dialog_id().unwrap_or_default();
            if same_channel(found, row.channel_id) {
                return anyhow::Ok(true);
            }
            // The username now belongs to another channel: leave it again.
            app.tg.client.delete_dialog(peer).await?;
            anyhow::Ok(false)
        }
        .await;
        match outcome {
            Ok(true) => {
                joined_now.insert(row.channel_id);
                tracing::info!(account = %app.account.name, username = %name, "joined assigned source");
            }
            Ok(false) => {
                tracing::warn!(account = %app.account.name, username = %name, "username points to another channel, left it");
                error = Some(format!("join @{name}: username now points to another channel"));
            }
            Err(e) => {
                if let Some(seconds) = flood_wait_of(&e) {
                    error = Some(format!("flood wait {seconds}s while joining"));
                    break;
                }
                error = Some(format!("join @{name}: {e:#}"));
            }
        }
        tokio::time::sleep(Duration::from_secs(5)).await;
    }

    // Monitor exactly the active sources assigned to this account.
    *app.sources.write().await = result.active_ids.clone();

    let missing: Vec<_> = result.missing.iter().filter(|row| !joined_now.contains(&row.channel_id)).cloned().collect();
    let sample = missing_sample(&missing);
    db::write_status(
        &app.db,
        &StatusRow {
            api_id: app.account.api_id,
            name: &app.account.name,
            user_id,
            username: username.as_deref(),
            premium,
            channels: (result.channels + joined_now.len()) as i32,
            supergroups: result.supergroups as i32,
            groups: result.groups as i32,
            slot_limit: result.slot_limit as i32,
            sources_assigned: assigned.len() as i32,
            sources_active: result.active_ids.len() as i32,
            sources_missing: missing.len() as i32,
            missing_sample: sample.as_deref(),
            last_error: error.as_deref(),
        },
    )
    .await
}

/// Turns this account's pending username requests into statistics-only sources. Stops at a
/// flood wait; other failures are recorded on the request.
async fn resolve_requests(app: &App) {
    let pending = match db::pending_requests(&app.db, app.account.api_id, JOINS_PER_RUN as i64).await {
        Ok(pending) => pending,
        Err(error) => {
            tracing::warn!(error = format!("{error:#}"), "reading collect requests failed");
            return;
        }
    };
    for username in pending {
        let outcome = async {
            let peer = app.tg.resolve(&username).await?.ok_or_else(|| anyhow!("username not found"))?;
            let channel_id = peer.id.bot_api_dialog_id().ok_or_else(|| anyhow!("not a chat"))?;
            let full = app.tg.full_channel(peer).await?;
            // Only worth a slot when the channel is big enough to collect.
            let minimum = app.settings.collect_min_subscribers;
            if minimum > 0 && full.subscribers.is_some_and(|subscribers| i64::from(subscribers) < minimum) {
                anyhow::bail!("below {minimum} subscribers");
            }
            db::resolve_request(
                &app.db,
                &username,
                channel_id,
                full.title.as_deref(),
                full.username.as_deref(),
                app.account.api_id,
            )
            .await
        }
        .await;
        if let Err(error) = outcome {
            if flood_wait_of(&error).is_some() {
                return;
            }
            if let Err(e) = db::request_error(&app.db, &username, &format!("{error:#}")).await {
                tracing::debug!(error = %e, "recording the request error failed");
            }
        }
        tokio::time::sleep(Duration::from_secs(5)).await;
    }
}

// ── Daily crawl ──────────────────────────────────────────────────────────────

/// Crawls this account's sources once a day (`CRAWL_INTERVAL_HOURS`), first a few minutes after start.
pub async fn crawl_loop(app: Arc<App>) {
    if !app.settings.crawl {
        tracing::info!("source crawl off: CRAWL_OFF=1");
        return;
    }
    let interval = Duration::from_secs_f64(app.settings.crawl_interval_hours * 3600.0);
    tokio::time::sleep(CRAWL_FIRST_RUN).await;
    loop {
        let started = Instant::now();
        let wall = now();
        match crawl_once(&app).await {
            Ok((done, failed, added)) => {
                if let Err(e) = db::record_run(&app.db, "crawl", wall, done, failed.len() as i32, added).await {
                    tracing::warn!(error = %e, "recording the crawl run failed");
                }
                tracing::info!(done, failed = failed.len(), added, seconds = started.elapsed().as_secs(), "source crawl finished");
                for line in failed.iter().take(10) {
                    tracing::warn!(%line, "source crawl failed");
                }
            }
            Err(error) => app.report("source crawl run", &error).await,
        }
        let rest = interval.saturating_sub(started.elapsed()).max(Duration::from_secs(3600));
        tokio::time::sleep(rest).await;
    }
}

/// Adds every broadcast channel the account is in but that is not a source yet as an inactive source.
async fn discover_sources(app: &App) -> Result<i32> {
    let entries = app.tg.dialogs().await?;
    let mut known = db::known_source_ids(&app.db).await?;
    let fresh: Vec<_> = new_channels(&entries, &known).into_iter().cloned().collect();
    for entry in &fresh {
        db::add_source(&app.db, entry, app.account.api_id).await?;
        known.insert(entry.id);
    }
    Ok(fresh.len() as i32)
}

async fn crawl_once(app: &App) -> Result<(i32, Vec<String>, i32)> {
    let added = match discover_sources(app).await {
        Ok(added) => added,
        Err(error) => {
            tracing::warn!(error = format!("{error:#}"), "source discovery failed");
            0
        }
    };
    if added > 0 {
        tracing::info!(added, "added joined channels as inactive sources");
    }
    let rows = db::crawl_rows(&app.db, app.account.api_id, app.settings.crawl_unassigned).await?;
    let tracked: HashMap<String, i64> =
        rows.iter().filter_map(|row| row.username.as_ref().map(|u| (u.to_lowercase(), row.channel_id))).collect();
    // A restart does not crawl channels again that a recent run already covered.
    let cutoff = now() - RECRAWL_AFTER;
    let due = rows.iter().filter(|row| row.mine && row.crawled_at.is_none_or(|at| at < cutoff));
    let mut done = 0;
    let mut failed = Vec::new();
    for row in due {
        let label = row.username.clone().unwrap_or_else(|| row.channel_id.to_string());
        for attempt in 0..2 {
            match crawl_channel(app, row.channel_id, row.username.as_deref(), &tracked).await {
                Ok(()) => {
                    done += 1;
                    break;
                }
                Err(error) if attempt == 0 && sleep_flood(&error).await => continue,
                Err(error) => {
                    failed.push(format!("{label}: {error:#}"));
                    break;
                }
            }
        }
        tokio::time::sleep(CRAWL_PAUSE).await;
    }
    Ok((done, failed, added))
}

// ── Linked-channel expansion ────────────────────────────────────────────────

/// Every few hours: queue the channels the crawled sources link to for collection,
/// while this account is below COLLECT_LIMIT statistics-only sources.
pub async fn expand_loop(app: Arc<App>) {
    if app.settings.collect_limit <= 0 {
        tracing::info!("linked-channel expansion off: COLLECT_LIMIT=0");
        return;
    }
    tokio::time::sleep(EXPAND_FIRST_RUN).await;
    loop {
        match expand_once(&app).await {
            Ok(0) => {}
            Ok(queued) => tracing::info!(queued, "queued linked channels for collection"),
            Err(error) => tracing::warn!(error = format!("{error:#}"), "queueing linked channels failed"),
        }
        tokio::time::sleep(EXPAND_INTERVAL).await;
    }
}

async fn expand_once(app: &App) -> Result<u64> {
    let collected = db::collect_count(&app.db, app.account.api_id).await?;
    // Join only what fits: the collect cap and the account's free dialog slots.
    let free = db::free_slots(&app.db, app.account.api_id).await?.unwrap_or(0);
    let room = (app.settings.collect_limit - collected).min(free - MIN_FREE_SLOTS as i64);
    if room <= 0 {
        return Ok(0);
    }
    db::queue_linked(&app.db, app.account.api_id, room).await
}

/// The id works without an API lookup for channels the account has joined; otherwise fall back
/// to the username (those lookups are rate limited hard).
async fn channel_ref(app: &App, channel_id: i64, username: Option<&str>) -> Result<grammers_client::session::types::PeerRef> {
    if let Some(peer) = app.tg.peer_ref(channel_id).await {
        return Ok(peer);
    }
    match username {
        Some(name) => app.tg.resolve(name).await?.ok_or_else(|| anyhow!("@{name} not found")),
        None => Err(anyhow!("not joined and no username")),
    }
}

async fn crawl_channel(app: &App, channel_id: i64, username: Option<&str>, tracked: &HashMap<String, i64>) -> Result<()> {
    let peer = channel_ref(app, channel_id, username).await?;
    let found = peer.id.bot_api_dialog_id().unwrap_or_default();
    if !same_channel(found, channel_id) {
        // The stored username now belongs to another channel; never file its profile under this source.
        db::forget(&app.db, channel_id).await?;
        return Err(anyhow!("username now points to {found}"));
    }
    let full = app.tg.full_channel(peer).await?;
    let now_at = Utc::now();
    let age_days = |date: i64| (now_at.timestamp() - date).div_euclid(86_400);
    let History { items, chats, .. } =
        app.tg.history(peer, 0, CRAWL_HISTORY, Duration::from_secs(1), |item| !item.service && age_days(item.date) >= DAYS).await?;

    let mut posts = Vec::new();
    let mut readings = Vec::new();
    let mut forwards: HashMap<i64, i32> = HashMap::new();
    let mut mentions: HashMap<i64, i32> = HashMap::new();
    let mut titles: HashMap<i64, (Option<String>, Option<String>)> = HashMap::new();
    let mut invites: Vec<&str> = Vec::new();
    let mut albums = HashSet::new();
    for item in &items {
        if item.service {
            continue;
        }
        if age_days(item.date) >= DAYS && !posts.is_empty() {
            break;
        }
        if let Some(group) = item.grouped_id
            && !albums.insert(group)
        {
            continue;
        }
        readings.extend(reading(item));
        let at = DateTime::<Utc>::from_timestamp(item.date, 0).unwrap_or(now_at);
        posts.push(CrawledPost { at, forward: item.forward_from.is_some() });
        if let Some(origin) = item.forward_from.filter(|origin| *origin != channel_id) {
            *forwards.entry(origin).or_default() += 1;
            titles.insert(origin, chats.get(&origin).cloned().unwrap_or_default());
        }
        invites.extend(item.invites.iter().map(String::as_str));
        for name in mentioned_usernames(&item.text) {
            if let Some(&target) = tracked.get(&name)
                && target != channel_id
            {
                *mentions.entry(target).or_default() += 1;
                titles.entry(target).or_insert((Some(name), None));
            }
        }
    }
    let summary = summarise(&posts, now_at, DAYS);
    let targets: HashSet<i64> = forwards.keys().chain(mentions.keys()).copied().collect();
    let links: Vec<Link> = targets
        .into_iter()
        .map(|to| {
            let (username, title) = titles.get(&to).cloned().unwrap_or_default();
            Link { to, username, title, forwards: forwards.get(&to).copied().unwrap_or(0), mentions: mentions.get(&to).copied().unwrap_or(0) }
        })
        .collect();
    let profile = Profile {
        title: full.title.clone(),
        username: full.username.clone(),
        description: full.about.clone(),
        subscribers: full.subscribers,
        verified: full.verified,
        scam: full.scam,
        fake: full.fake,
    };
    let stamp = now_at.timestamp();
    db::store_crawl(&app.db, channel_id, &profile, &summary, &links, stamp).await?;
    db::store_latest(&app.db, channel_id, &readings, stamp).await?;
    db::store_subscribers(&app.db, channel_id, profile.subscribers).await?;
    let extras = async {
        store_created(app, peer, channel_id).await?;
        if full.username.is_none() {
            store_invite(app, channel_id, &full, top_invites(invites, 3)).await?;
        }
        anyhow::Ok(())
    }
    .await;
    if let Err(error) = extras {
        if flood_wait_of(&error).is_some() {
            return Err(error);
        }
        tracing::debug!(channel_id, error = format!("{error:#}"), "creation date or invite link failed");
    }
    Ok(())
}

/// Fills a profile's creation date once.
async fn store_created(app: &App, peer: PeerRef, channel_id: i64) -> Result<()> {
    if db::profile_extras(&app.db, channel_id).await?.0.is_some() {
        return Ok(());
    }
    if let Some(created) = app.tg.first_post_at(peer).await? {
        db::set_created(&app.db, channel_id, created).await?;
    }
    Ok(())
}

/// For a private channel, keeps an invite link that leads to it: Telegram's own (when the account
/// may see it) or the one the channel posts most, checked by opening it. Rechecked weekly.
async fn store_invite(app: &App, channel_id: i64, full: &FullChannel, candidates: Vec<String>) -> Result<()> {
    let (_, fetched) = db::profile_extras(&app.db, channel_id).await?;
    if fetched.is_some_and(|at| now() - at < INVITE_RECHECK) {
        return Ok(());
    }
    let mut link = full.invite_link.clone();
    if link.is_none() {
        for hash in candidates {
            match app.tg.check_invite(&hash).await {
                Ok(preview) if preview.leads_to(channel_id, full.title.as_deref()) => {
                    link = Some(format!("https://t.me/+{hash}"));
                    break;
                }
                Ok(_) => {}
                Err(error) if flood_wait_of(&error).is_some() => return Err(error),
                Err(_) => continue,
            }
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
    }
    db::set_invite(&app.db, channel_id, link.as_deref()).await
}

// ── Engagement sampler ───────────────────────────────────────────────────────

/// Joined broadcast channels, refreshed at most every JOINED_REFRESH.
struct Joined {
    ids: HashSet<i64>,
    at: Option<Instant>,
}

impl Joined {
    fn new() -> Self {
        Self { ids: HashSet::new(), at: None }
    }

    async fn refresh(&mut self, app: &App) {
        if self.at.is_some_and(|at| at.elapsed() < JOINED_REFRESH) && !self.ids.is_empty() {
            return;
        }
        match app.tg.dialogs().await {
            Ok(entries) => {
                self.ids = entries.iter().filter(|e| e.kind == ChatKind::Channel && !e.left).map(|e| e.id).collect();
                self.at = Some(Instant::now());
            }
            Err(error) => tracing::warn!(error = format!("{error:#}"), "listing the account's channels failed"),
        }
    }
}

/// Every two hours: the 24-hour reading of each post of the last day, for the account's joined sources.
pub async fn sample_loop(app: Arc<App>) {
    tokio::time::sleep(SAMPLE_FIRST_RUN).await;
    let mut joined = Joined::new();
    loop {
        let started = Instant::now();
        joined.refresh(&app).await;
        match sample_once(&app, &joined.ids).await {
            Ok((channels, posts)) => {
                tracing::info!(channels, posts, seconds = started.elapsed().as_secs(), "engagement: 24h readings stored")
            }
            Err(error) => tracing::error!(error = format!("{error:#}"), "engagement sample run failed"),
        }
        let rest = SAMPLE_INTERVAL.saturating_sub(started.elapsed()).max(Duration::from_secs(300));
        tokio::time::sleep(rest).await;
    }
}

/// One pass over the account's joined sources, by channel id only (no username lookups).
async fn sample_once(app: &App, joined: &HashSet<i64>) -> Result<(usize, usize)> {
    let plan: Vec<i64> =
        db::account_source_ids(&app.db, app.account.api_id).await?.into_iter().filter(|id| joined.contains(id)).collect();
    if plan.is_empty() {
        return Ok((0, 0));
    }
    let pause = Duration::from_secs_f64((SAMPLE_INTERVAL.as_secs_f64() * 0.5 / plan.len() as f64).clamp(1.0, 6.0));
    let (mut channels, mut posts) = (0, 0);
    for channel_id in plan {
        match sample_channel(app, channel_id).await {
            Ok(found) => {
                posts += found;
                channels += 1;
            }
            Err(error) => {
                if !sleep_flood(&error).await {
                    tracing::debug!(channel_id, error = format!("{error:#}"), "engagement sample failed");
                }
            }
        }
        tokio::time::sleep(pause).await;
    }
    Ok((channels, posts))
}

async fn sample_channel(app: &App, channel_id: i64) -> Result<usize> {
    let peer = app.tg.peer_ref(channel_id).await.ok_or_else(|| anyhow!("not joined"))?;
    let now_s = now();
    let history = app.tg.history(peer, 0, 100, Duration::ZERO, |item| now_s - item.date >= WINDOW.1).await?;
    let mut albums = HashSet::new();
    let mut found = Vec::new();
    for item in &history.items {
        if now_s - item.date >= WINDOW.1 {
            break;
        }
        if let Some(group) = item.grouped_id
            && !albums.insert(group)
        {
            continue;
        }
        if let Some(r) = reading(item).filter(|r| in_window(r.posted_at, now_s)) {
            found.push(r);
        }
    }
    db::store_24h(&app.db, channel_id, &found, now_s).await?;
    Ok(found.len())
}

// ── History backfill ─────────────────────────────────────────────────────────

/// Reads each joined source's older posts once, back to BACKFILL_DAYS, BACKFILL_BATCH posts per
/// visit and channel, round robin. Progress lives in `mn_source_backfill`, so a restart resumes.
pub async fn backfill_loop(app: Arc<App>) {
    if !app.settings.backfill {
        tracing::info!("history backfill off: BACKFILL_OFF=1");
        return;
    }
    tokio::time::sleep(BACKFILL_FIRST_RUN).await;
    let mut joined = Joined::new();
    loop {
        joined.refresh(&app).await;
        let started = Instant::now();
        // 0 days reads each source back to its first post.
        let horizon = backfill_floor(now(), app.settings.backfill_days, app.settings.backfill_since.as_deref());
        let visited = match backfill_round(&app, &joined.ids, horizon).await {
            Ok((visited, stored)) => {
                if visited > 0 {
                    tracing::info!(visited, stored, seconds = started.elapsed().as_secs(), "backfill round");
                }
                visited
            }
            Err(error) => {
                tracing::error!(error = format!("{error:#}"), "backfill round failed");
                0
            }
        };
        // The per-page pause inside a visit is the flood control; between rounds
        // only a short breath is needed, so a large channel's history fills fast.
        // Nothing left to read: look again tomorrow (new sources start then).
        tokio::time::sleep(Duration::from_secs(if visited > 0 { 5 } else { 86_400 })).await;
    }
}

async fn backfill_round(app: &App, joined: &HashSet<i64>, horizon: i64) -> Result<(usize, i64)> {
    let rows = db::backfill_rows(&app.db, app.account.api_id).await?;
    let (mut visited, mut stored) = (0, 0i64);
    for (channel_id, oldest_id) in rows {
        if !joined.contains(&channel_id) {
            continue;
        }
        match backfill_channel(app, channel_id, oldest_id, horizon).await {
            Ok(state) => {
                db::save_backfill(&app.db, channel_id, &state).await?;
                visited += 1;
                stored += i64::from(state.posts);
            }
            Err(error) => {
                if !sleep_flood(&error).await {
                    db::backfill_error(&app.db, channel_id, &format!("{error:#}")).await?;
                }
            }
        }
        tokio::time::sleep(BACKFILL_PAUSE).await;
    }
    Ok((visited, stored))
}

async fn backfill_channel(app: &App, channel_id: i64, oldest_id: Option<i64>, horizon: i64) -> Result<BackfillState> {
    let peer = app.tg.peer_ref(channel_id).await.ok_or_else(|| anyhow!("not joined"))?;
    // Offset 0 starts at the newest post; otherwise history continues below oldest_id.
    let offset = oldest_id.and_then(|id| i32::try_from(id).ok()).unwrap_or(0);
    let history = app.tg.history(peer, offset, BACKFILL_BATCH, BACKFILL_PAUSE, |item| stops_at(item.date, horizon)).await?;
    let mut albums = HashSet::new();
    let mut found = Vec::new();
    let mut done = false;
    for item in &history.items {
        if stops_at(item.date, horizon) {
            done = true;
            break;
        }
        if let Some(group) = item.grouped_id
            && !albums.insert(group)
        {
            continue;
        }
        found.extend(reading(item));
    }
    if history.exhausted {
        done = true; // reached the start of the channel
    }
    db::store_latest(&app.db, channel_id, &found, now()).await?;
    let last = history.items.last();
    Ok(BackfillState {
        oldest_id: last.map(|item| i64::from(item.id)).or(oldest_id),
        oldest_at: last.map(|item| item.date),
        posts: found.len() as i32,
        done,
    })
}

// ── Channel statistics ───────────────────────────────────────────────────────

/// Hourly subscriber counts and view rates of the MilitärNews and Newsmix channels, posted to
/// the data API. Opt-in (`COLLECTOR_CHANNEL_STATS=1`) so only one instance runs it.
pub async fn channel_stats_loop(app: Arc<App>) {
    if !app.settings.channel_stats {
        return;
    }
    let (Some(base), Some(token)) = (app.settings.data_api_url.clone(), app.settings.data_api_token.clone()) else {
        tracing::info!("channel stats off: MN_DATA_API_URL or MN_DATA_API_TOKEN not set");
        return;
    };
    let http = match reqwest::Client::builder().timeout(Duration::from_secs(15)).build() {
        Ok(http) => http,
        Err(error) => {
            tracing::error!(%error, "channel stats: building the HTTP client failed");
            return;
        }
    };
    let channels: Vec<String> = if app.settings.stats_channels.is_empty() {
        DEFAULT_STATS_CHANNELS.iter().map(|name| name.to_string()).collect()
    } else {
        app.settings.stats_channels.clone()
    };
    // Let the client connect before the first run.
    tokio::time::sleep(Duration::from_secs(60)).await;
    loop {
        let started = Instant::now();
        let (mut stored, mut failed) = (0, Vec::new());
        for username in &channels {
            let outcome = async {
                let figures = channel_figures(&app, username).await?;
                http.post(format!("{base}/channel-stats")).bearer_auth(&token).json(&figures).send().await?.error_for_status()?;
                anyhow::Ok(())
            }
            .await;
            match outcome {
                Ok(()) => stored += 1,
                Err(error) => failed.push(format!("{username}: {error:#}")),
            }
            tokio::time::sleep(STATS_PAUSE).await;
        }
        tracing::info!(stored, failed = failed.len(), "channel stats");
        for line in failed.iter().take(5) {
            tracing::warn!(%line, "channel stats failed");
        }
        tokio::time::sleep(STATS_INTERVAL.saturating_sub(started.elapsed()).max(Duration::from_secs(60))).await;
    }
}

async fn channel_figures(app: &App, username: &str) -> Result<serde_json::Value> {
    let peer = app.tg.resolve(username).await?.ok_or_else(|| anyhow!("not found"))?;
    let subscribers = i64::from(app.tg.full_channel(peer).await?.subscribers.unwrap_or(0));
    if subscribers <= 0 {
        return Err(anyhow!("no member count"));
    }
    let day_ago = now() - 86_400;
    let history = app.tg.history(peer, 0, STATS_POSTS, Duration::ZERO, |_| false).await?;
    let (mut settled, mut recent) = (Vec::new(), Vec::new());
    for item in &history.items {
        let Some(views) = item.views.filter(|_| !item.service) else { continue };
        // A media group counts once: only its first part carries the caption.
        if item.grouped_id.is_some() && item.text.is_empty() {
            continue;
        }
        if item.date >= day_ago { recent.push(views) } else { settled.push(views) }
    }
    Ok(json!({
        "username": username,
        "subscribers": subscribers,
        "err": percent(&settled, subscribers),
        "err24": percent(&recent, subscribers),
    }))
}
