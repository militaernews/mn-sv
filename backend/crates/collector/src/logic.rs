//! Pure collector logic, kept free of Telegram and database calls so it is easy to test.

use std::collections::{BTreeMap, HashSet};
use std::sync::LazyLock;

use chrono::{DateTime, NaiveDate, Utc};
use regex::Regex;
use serde_json::{json, Value};

/// Telegram's cap on joined channels + supergroups without Premium (doubled with Premium).
pub const CHANNEL_LIMIT: usize = 500;
/// Slots the status loop never fills by joining sources.
pub const MIN_FREE_SLOTS: usize = 10;
/// Public sources joined at most per status run.
pub const JOINS_PER_RUN: usize = 5;
/// History window of the daily crawl, in days.
pub const DAYS: i64 = 30;
/// A post read between these ages (seconds) counts as its 24-hour reading.
pub const WINDOW: (i64, i64) = (23 * 3600, 25 * 3600);
/// Characters of a post's text kept in `mn_post_text`.
pub const TEXT_LIMIT: usize = 1000;

static LINK: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)(?:https?://)?t\.me/(?:s/)?([A-Za-z][A-Za-z0-9_]{3,31})").expect("valid regex"));
/// Private invite links: t.me/+HASH or t.me/joinchat/HASH.
static INVITE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?:t\.me|telegram\.me|telegram\.dog)/(?:\+|joinchat/)([A-Za-z0-9_-]{10,40})").expect("valid regex")
});
/// A private channel's invite link is checked again after this many seconds.
pub const INVITE_RECHECK: i64 = 7 * 86_400;

/// Invite link hashes (t.me/+HASH or t.me/joinchat/HASH) in a text.
pub fn invite_hashes(text: &str) -> Vec<String> {
    INVITE.captures_iter(text).map(|c| c[1].to_string()).collect()
}

/// The `n` most-posted invite hashes; ties keep the order in which they were first seen.
pub fn top_invites<'a>(hashes: impl IntoIterator<Item = &'a str>, n: usize) -> Vec<String> {
    let mut counts: Vec<(&str, usize)> = Vec::new();
    for hash in hashes {
        match counts.iter_mut().find(|(seen, _)| *seen == hash) {
            Some((_, count)) => *count += 1,
            None => counts.push((hash, 1)),
        }
    }
    counts.sort_by_key(|(_, count)| std::cmp::Reverse(*count));
    counts.into_iter().take(n).map(|(hash, _)| hash.to_string()).collect()
}

static MENTION: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"@([A-Za-z][A-Za-z0-9_]{3,31})").expect("valid regex"));

/// Lower-cased channel usernames referenced by t.me links or @mentions.
///
/// A mention must not follow a word character or another `@` (so `a@b.de` is no mention).
pub fn mentioned_usernames(text: &str) -> HashSet<String> {
    let mut names: HashSet<String> = LINK.captures_iter(text).map(|c| c[1].to_lowercase()).collect();
    for capture in MENTION.captures_iter(text) {
        let at = capture.get(0).expect("whole match").start();
        let previous = text[..at].chars().next_back();
        if previous.is_some_and(|c| c.is_alphanumeric() || c == '_' || c == '@') {
            continue;
        }
        names.insert(capture[1].to_lowercase());
    }
    names
}

/// One crawled post: when it was posted and whether it was forwarded from elsewhere.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CrawledPost {
    pub at: DateTime<Utc>,
    pub forward: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Summary {
    pub posts_per_day: f64,
    pub forward_share: Option<f64>,
    pub last_post_at: Option<i64>,
    /// Day -> (posts, forwards)
    pub daily: BTreeMap<NaiveDate, (i32, i32)>,
}

fn round_to(value: f64, places: i32) -> f64 {
    let factor = 10f64.powi(places);
    (value * factor).round() / factor
}

/// Whole days between two moments, floored like Python's `timedelta.days`.
fn days_between(now: DateTime<Utc>, at: DateTime<Utc>) -> i64 {
    (now - at).num_seconds().div_euclid(86_400)
}

/// Posts per day, forward share and last post time from crawled posts.
/// Albums are counted once by the caller.
pub fn summarise(posts: &[CrawledPost], now: DateTime<Utc>, days: i64) -> Summary {
    if posts.is_empty() {
        return Summary { posts_per_day: 0.0, forward_share: None, last_post_at: None, daily: BTreeMap::new() };
    }
    let window: Vec<&CrawledPost> = posts.iter().filter(|post| days_between(now, post.at) < days).collect();
    let mut daily: BTreeMap<NaiveDate, (i32, i32)> = BTreeMap::new();
    for post in &window {
        let entry = daily.entry(post.at.date_naive()).or_default();
        entry.0 += 1;
        entry.1 += i32::from(post.forward);
    }
    let span = match window.iter().map(|post| post.at).min() {
        Some(first) => ((now - first).num_milliseconds() as f64 / 86_400_000.0).min(days as f64).max(1.0),
        None => days as f64,
    };
    let forwards = posts.iter().filter(|post| post.forward).count();
    Summary {
        posts_per_day: round_to(window.len() as f64 / span, 2),
        forward_share: Some(round_to(forwards as f64 / posts.len() as f64, 3)),
        last_post_at: posts.iter().map(|post| post.at.timestamp()).max(),
        daily,
    }
}

/// What a dialog is, as the admin page and the status loop count them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ChatKind {
    Channel,
    Supergroup,
    Group,
    Private,
    Bot,
    Unavailable,
}

impl ChatKind {
    pub fn as_str(self) -> &'static str {
        match self {
            ChatKind::Channel => "channel",
            ChatKind::Supergroup => "supergroup",
            ChatKind::Group => "group",
            ChatKind::Private => "private",
            ChatKind::Bot => "bot",
            ChatKind::Unavailable => "unavailable",
        }
    }
}

/// One dialog of the account (Bot API style id).
#[derive(Clone, Debug, PartialEq)]
pub struct ChatEntry {
    pub id: i64,
    pub kind: ChatKind,
    pub title: Option<String>,
    pub username: Option<String>,
    pub members: Option<i32>,
    pub creator: bool,
    pub admin: bool,
    pub left: bool,
}

impl ChatEntry {
    pub fn new(id: i64, kind: ChatKind) -> Self {
        Self { id, kind, title: None, username: None, members: None, creator: false, admin: false, left: false }
    }

    /// Whether this dialog takes one of the account's channel slots.
    pub fn uses_slot(&self) -> bool {
        matches!(self.kind, ChatKind::Channel | ChatKind::Supergroup) && !self.left
    }

    /// The JSON shape of the `/chats` dump.
    pub fn to_json(&self) -> Value {
        let mut value = json!({"id": self.id, "type": self.kind.as_str(), "title": self.title});
        match self.kind {
            ChatKind::Private | ChatKind::Bot => value["username"] = json!(self.username),
            ChatKind::Channel | ChatKind::Supergroup => {
                value["username"] = json!(self.username);
                value["members"] = json!(self.members);
                value["creator"] = json!(self.creator);
                value["admin"] = json!(self.admin);
                value["left"] = json!(self.left);
            }
            ChatKind::Group => {
                value["members"] = json!(self.members);
                value["creator"] = json!(self.creator);
                value["admin"] = json!(self.admin);
                value["left"] = json!(self.left);
            }
            ChatKind::Unavailable => {}
        }
        value
    }
}

/// Joined broadcast channels from a dialog dump that are not sources yet.
pub fn new_channels<'a>(entries: &'a [ChatEntry], known: &HashSet<i64>) -> Vec<&'a ChatEntry> {
    entries
        .iter()
        .filter(|entry| entry.kind == ChatKind::Channel && !entry.left && !known.contains(&entry.id))
        .collect()
}

/// A source row assigned to the account.
#[derive(Clone, Debug, PartialEq)]
pub struct AssignedSource {
    pub channel_id: i64,
    pub username: Option<String>,
    pub channel_name: String,
    pub is_active: bool,
    /// Collected for statistics only (not forwarded to a feed); joined after the active sources.
    pub collect: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct StatusPlan {
    pub channels: usize,
    pub supergroups: usize,
    pub groups: usize,
    pub slot_limit: usize,
    pub active_ids: HashSet<i64>,
    pub missing: Vec<AssignedSource>,
    pub join: Vec<AssignedSource>,
}

/// Counts, missing channels and which of them to join now. Active sources are joined first,
/// then the ones collected for statistics only.
pub fn plan(entries: &[ChatEntry], assigned: &[AssignedSource], premium: bool) -> StatusPlan {
    let joined: HashSet<i64> = entries.iter().filter(|e| e.uses_slot()).map(|e| e.id).collect();
    let count = |kind: ChatKind| entries.iter().filter(|e| e.kind == kind && !e.left).count();
    let limit = if premium { CHANNEL_LIMIT * 2 } else { CHANNEL_LIMIT };
    let active: Vec<&AssignedSource> = assigned.iter().filter(|row| row.is_active).collect();
    let wanted = active.iter().copied().chain(assigned.iter().filter(|row| !row.is_active && row.collect));
    let missing: Vec<AssignedSource> = wanted.filter(|row| !joined.contains(&row.channel_id)).cloned().collect();
    let free = limit as i64 - joined.len() as i64 - MIN_FREE_SLOTS as i64;
    let take = free.clamp(0, JOINS_PER_RUN as i64) as usize;
    let join = missing.iter().filter(|row| row.username.as_deref().is_some_and(|u| !u.is_empty())).take(take).cloned().collect();
    StatusPlan {
        channels: count(ChatKind::Channel),
        supergroups: count(ChatKind::Supergroup),
        groups: count(ChatKind::Group),
        slot_limit: limit,
        active_ids: active.iter().map(|row| row.channel_id).collect(),
        missing,
        join,
    }
}

/// `@username` or the channel name of the first missing sources, for the admin page.
pub fn missing_sample(missing: &[AssignedSource]) -> Option<String> {
    let sample = missing
        .iter()
        .take(10)
        .map(|row| match row.username.as_deref().filter(|u| !u.is_empty()) {
            Some(username) => format!("@{username}"),
            None => row.channel_name.clone(),
        })
        .collect::<Vec<_>>()
        .join(", ");
    (!sample.is_empty()).then_some(sample)
}

/// One history message, reduced to what crawl, engagement and channel stats need.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct HistoryItem {
    pub id: i32,
    pub date: i64,
    pub service: bool,
    pub grouped_id: Option<i64>,
    /// Whether the post is a forward of any kind.
    pub forwarded: bool,
    /// Bot API id of the channel a forward came from.
    pub forward_from: Option<i64>,
    pub text: String,
    pub views: Option<i32>,
    pub forwards: Option<i32>,
    /// Sum of all reaction counts, `None` without reactions.
    pub reactions: Option<i64>,
    /// Invite link hashes in the text and in its hidden text-link URLs.
    pub invites: Vec<String>,
    /// What the post carries: text, an image or a video.
    pub media: MediaKind,
}

/// Views, reactions and forwards of a channel post.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Reading {
    pub forward: bool,
    /// What the post carries: text, an image or a video.
    pub media: MediaKind,
    /// The first TEXT_LIMIT characters of the text or caption.
    pub text: String,
    pub message_id: i64,
    pub posted_at: i64,
    pub views: i32,
    pub reactions: i32,
    pub forwards: i32,
}

/// What a post carries, for the history chart's colours.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum MediaKind {
    #[default]
    Text,
    Image,
    Video,
    /// An animated GIF, sent by Telegram as an MP4 animation.
    Gif,
}

impl MediaKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Text => "text",
            Self::Image => "image",
            Self::Video => "video",
            Self::Gif => "gif",
        }
    }
}

/// What a post carries from what the message shows: photos win, then videos,
/// then a document's mime type. Pure.
#[cfg(test)]
pub fn media_kind(photo: bool, video: bool, mime: Option<&str>) -> MediaKind {
    media_kind_in(photo, video, mime, false)
}

/// As [`media_kind`], with `animated` for Telegram animations (GIFs).
pub fn media_kind_in(photo: bool, video: bool, mime: Option<&str>, animated: bool) -> MediaKind {
    if photo {
        return MediaKind::Image;
    }
    if animated {
        return MediaKind::Gif;
    }
    if video {
        return MediaKind::Video;
    }
    match mime {
        Some(mime) if mime.starts_with("video/") => MediaKind::Video,
        Some(mime) if mime.starts_with("image/") => MediaKind::Image,
        _ => MediaKind::Text,
    }
}

/// The engagement reading of a post, or `None` for service messages and posts without a view count.
pub fn reading(item: &HistoryItem) -> Option<Reading> {
    if item.service {
        return None;
    }
    let views = item.views?;
    Some(Reading {
        forward: item.forwarded || item.forward_from.is_some(),
        media: item.media,
        text: truncate(&item.text, TEXT_LIMIT),
        message_id: i64::from(item.id),
        posted_at: item.date,
        views,
        reactions: item.reactions.unwrap_or(0).clamp(0, i64::from(i32::MAX)) as i32,
        forwards: item.forwards.unwrap_or(0),
    })
}

/// Whether a post of `posted_at` read at `now` counts as its 24-hour reading.
pub fn in_window(posted_at: i64, now: i64) -> bool {
    let age = now - posted_at;
    WINDOW.0 <= age && age < WINDOW.1
}

/// Whether a post is older than the backfill horizon.
pub fn stops_at(posted_at: i64, horizon: i64) -> bool {
    posted_at < horizon
}

/// Average views per subscriber in percent, rounded to two places.
pub fn percent(views: &[i32], subscribers: i64) -> f64 {
    if views.is_empty() || subscribers <= 0 {
        return 0.0;
    }
    let total: i64 = views.iter().map(|v| i64::from(*v)).sum();
    round_to(total as f64 / views.len() as f64 / subscribers as f64 * 100.0, 2)
}

/// Whether `text` is the bot command `/name`, optionally addressed as `/name@me`.
pub fn is_command(text: &str, name: &str, me: Option<&str>) -> bool {
    let Some(first) = text.split_whitespace().next() else { return false };
    let Some(command) = first.strip_prefix('/') else { return false };
    let (command, target) = match command.split_once('@') {
        Some((command, target)) => (command, Some(target)),
        None => (command, None),
    };
    if !command.eq_ignore_ascii_case(name) {
        return false;
    }
    match target {
        None => true,
        Some(target) => me.is_some_and(|me| me.eq_ignore_ascii_case(target)),
    }
}

/// Text plus bold/code/pre spans (UTF-16 offsets, as Telegram expects).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Rich {
    pub text: String,
    pub spans: Vec<(Style, i32, i32)>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Style {
    Bold,
    Code,
    Pre,
}

impl Rich {
    fn offset(&self) -> i32 {
        self.text.encode_utf16().count() as i32
    }

    pub fn plain(mut self, text: &str) -> Self {
        self.text.push_str(text);
        self
    }

    pub fn styled(mut self, style: Style, text: &str) -> Self {
        let offset = self.offset();
        self.text.push_str(text);
        let length = self.offset() - offset;
        if length > 0 {
            self.spans.push((style, offset, length));
        }
        self
    }
}

/// Cuts `text` to at most `max` characters.
pub fn truncate(text: &str, max: usize) -> String {
    match text.char_indices().nth(max) {
        Some((index, _)) => text[..index].to_string(),
        None => text.to_string(),
    }
}

/// The error report posted to the log group.
pub fn error_report(context: &str, kind: &str, message: &str) -> Rich {
    Rich::default()
        .plain("🚨 ")
        .styled(Style::Bold, "Bot Error (mn-collector)")
        .plain("\n\n")
        .styled(Style::Bold, "Context:")
        .plain(&format!(" {}\n\n", truncate(context, 500)))
        .styled(Style::Bold, "Error Type:")
        .plain(" ")
        .styled(Style::Code, kind)
        .plain("\n")
        .styled(Style::Bold, "Message:")
        .plain("\n")
        .styled(Style::Pre, &truncate(message, 2500))
}

/// Caption of the `/chats` dump.
pub fn chats_caption(account: &str, user_id: i64, entries: &[ChatEntry], premium: bool, sources: usize, active: usize) -> Rich {
    let count = |kind: ChatKind| entries.iter().filter(|e| e.kind == kind).count();
    let used = entries.iter().filter(|e| e.uses_slot()).count();
    let limit = if premium { CHANNEL_LIMIT * 2 } else { CHANNEL_LIMIT };
    let free = limit as i64 - used as i64;
    let warning = if free < MIN_FREE_SLOTS as i64 { format!(" ⚠️ below minimum of {MIN_FREE_SLOTS}") } else { String::new() };
    Rich::default().styled(Style::Bold, account).plain(&format!(
        " ({user_id}): {} chats\n{} channels, {} supergroups, {} groups, {} private, {} bots\nSlots: {used}/{limit} used, {free} free{warning}\n{sources} Newsmix sources, {active} active",
        entries.len(),
        count(ChatKind::Channel),
        count(ChatKind::Supergroup),
        count(ChatKind::Group),
        count(ChatKind::Private),
        count(ChatKind::Bot),
    ))
}

/// Whether a crawled chat is the source itself (a username can be taken over by another channel).
pub fn same_channel(found_id: i64, source_id: i64) -> bool {
    found_id == source_id
}

/// Oldest post timestamp a backfill still reads: 0 or less days means the whole history.
pub fn backfill_horizon(now: i64, days: f64) -> i64 {
    if days <= 0.0 { 0 } else { now - (days * 86_400.0) as i64 }
}

/// Unix seconds of a civil date at midnight UTC (Howard Hinnant's days_from_civil).
pub fn date_stamp(year: i64, month: i64, day: i64) -> i64 {
    let y = if month <= 2 { year - 1 } else { year };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    (era * 146_097 + doe - 719_468) * 86_400
}

/// The backfill floor from `BACKFILL_DAYS` and an optional `BACKFILL_SINCE` date
/// (`YYYY-MM-DD`): whichever bound is reached first wins.
pub fn backfill_floor(now: i64, days: f64, since: Option<&str>) -> i64 {
    let horizon = backfill_horizon(now, days);
    let Some(since) = since.map(str::trim).filter(|value| !value.is_empty()) else {
        return horizon;
    };
    let parts: Vec<i64> = since.split('-').filter_map(|part| part.parse().ok()).collect();
    if parts.len() != 3 {
        return horizon;
    }
    let stamp = date_stamp(parts[0], parts[1], parts[2]);
    if horizon == 0 { stamp } else { horizon.max(stamp) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn media_kinds_follow_photos_videos_and_mime_types() {
        use super::{media_kind, MediaKind};
        assert_eq!(media_kind(true, false, None), MediaKind::Image);
        assert_eq!(media_kind(false, true, None), MediaKind::Video);
        assert_eq!(media_kind(false, false, Some("video/mp4")), MediaKind::Video);
        assert_eq!(media_kind(false, false, Some("image/png")), MediaKind::Image);
        assert_eq!(media_kind(false, false, Some("application/pdf")), MediaKind::Text);
        assert_eq!(media_kind(false, false, None), MediaKind::Text);
        assert_eq!(super::media_kind_in(false, false, Some("video/mp4"), true), MediaKind::Gif);
        assert_eq!(MediaKind::Gif.as_str(), "gif");
        // A photo wins over a stray mime type.
        assert_eq!(media_kind(true, false, Some("video/mp4")), MediaKind::Image);
        assert_eq!(MediaKind::Image.as_str(), "image");
        assert_eq!(MediaKind::default(), MediaKind::Text);
    }

    #[test]
    fn backfill_horizon_reads_everything_by_default() {
        assert_eq!(backfill_horizon(1_000_000, 0.0), 0);
        assert_eq!(backfill_horizon(1_000_000, -3.0), 0);
        assert_eq!(backfill_horizon(1_000_000, 2.0), 1_000_000 - 172_800);
    }

    #[test]
    fn backfill_floor_stops_at_a_fixed_date() {
        let since = date_stamp(2020, 1, 1);
        assert_eq!(since, 1_577_836_800);
        // No day bound: read back to the date.
        assert_eq!(backfill_floor(2_000_000_000, 0.0, Some("2020-01-01")), since);
        // A shallower day bound wins over the older date.
        assert_eq!(backfill_floor(2_000_000_000, 2.0, Some("2020-01-01")), 2_000_000_000 - 172_800);
        // An older date wins over the day bound.
        assert_eq!(backfill_floor(2_000_000_000, 6000.0, Some("2020-01-01")), since);
        // Missing or broken values fall back to the day bound.
        assert_eq!(backfill_floor(2_000_000_000, 2.0, None), 2_000_000_000 - 172_800);
        assert_eq!(backfill_floor(2_000_000_000, 2.0, Some("soon")), 2_000_000_000 - 172_800);
    }

    #[test]
    fn invite_hashes_finds_private_links() {
        let text = "Join https://t.me/+AbCdEfGhIjK12345 or t.me/joinchat/ZYXWVUTSRQ_-98 but not t.me/+short";
        assert_eq!(invite_hashes(text), vec!["AbCdEfGhIjK12345", "ZYXWVUTSRQ_-98"]);
        assert!(invite_hashes("").is_empty());
    }

    #[test]
    fn top_invites_orders_by_count_then_first_seen() {
        let posted = ["bbbbbbbbbb", "aaaaaaaaaa", "cccccccccc", "aaaaaaaaaa", "dddddddddd"];
        assert_eq!(top_invites(posted, 3), vec!["aaaaaaaaaa", "bbbbbbbbbb", "cccccccccc"]);
        assert!(top_invites([], 3).is_empty());
    }

    #[test]
    fn same_channel_rejects_reused_username() {
        assert!(same_channel(-1001, -1001));
        assert!(!same_channel(-1002, -1001));
    }
    use chrono::{Duration, TimeZone};

    #[test]
    fn mentioned_usernames_reads_links_and_mentions() {
        let text = "via @MilitaerNews and https://t.me/BasedIMINT/123, see t.me/s/GEOIMINT; mail a@b.de";
        let expected: HashSet<String> = ["militaernews", "basedimint", "geoimint"].iter().map(|s| s.to_string()).collect();
        assert_eq!(mentioned_usernames(text), expected);
    }

    #[test]
    fn mentions_after_word_characters_or_at_signs_are_skipped() {
        assert!(mentioned_usernames("user@example1234 x@@double_at").is_empty());
        assert_eq!(mentioned_usernames("(@Paren_Name)"), HashSet::from(["paren_name".to_string()]));
    }

    #[test]
    fn summarise_counts_days_forwards_and_last_post() {
        let now = Utc.with_ymd_and_hms(2026, 12, 1, 12, 0, 0).unwrap();
        let posts = [
            CrawledPost { at: now - Duration::hours(1), forward: true },
            CrawledPost { at: now - Duration::hours(2), forward: false },
            CrawledPost { at: now - Duration::days(3), forward: false },
            CrawledPost { at: now - Duration::days(40), forward: true },
        ];
        let result = summarise(&posts, now, DAYS);
        assert_eq!(result.forward_share, Some(0.5));
        assert_eq!(result.last_post_at, Some((now - Duration::hours(1)).timestamp()));
        assert_eq!(result.daily[&now.date_naive()], (2, 1));
        assert_eq!(result.daily.values().map(|(posts, _)| posts).sum::<i32>(), 3);
        assert_eq!(result.posts_per_day, 1.0);
    }

    #[test]
    fn summarise_without_posts() {
        let result = summarise(&[], Utc::now(), DAYS);
        assert_eq!(result.posts_per_day, 0.0);
        assert!(result.daily.is_empty());
        assert_eq!(result.forward_share, None);
    }

    #[test]
    fn new_channels_keeps_joined_unknown_broadcasts() {
        let left = ChatEntry { left: true, ..ChatEntry::new(-1002, ChatKind::Channel) };
        let entries = vec![
            ChatEntry::new(-1001, ChatKind::Channel),
            left,
            ChatEntry::new(-1003, ChatKind::Supergroup),
            ChatEntry::new(-1004, ChatKind::Channel),
            ChatEntry::new(5, ChatKind::Private),
        ];
        let known = HashSet::from([-1004]);
        let ids: Vec<i64> = new_channels(&entries, &known).iter().map(|e| e.id).collect();
        assert_eq!(ids, vec![-1001]);
    }

    fn source(id: i64, username: Option<&str>, name: &str, active: bool) -> AssignedSource {
        AssignedSource {
            channel_id: id,
            username: username.map(str::to_string),
            channel_name: name.to_string(),
            is_active: active,
            collect: false,
        }
    }

    #[test]
    fn status_plan_counts_and_picks_joins() {
        let entries = vec![
            ChatEntry::new(-1, ChatKind::Channel),
            ChatEntry::new(-2, ChatKind::Supergroup),
            ChatEntry { left: true, ..ChatEntry::new(-3, ChatKind::Channel) },
            ChatEntry::new(7, ChatKind::Private),
        ];
        let assigned = vec![
            source(-1, Some("a"), "A", true),
            source(-4, Some("d"), "D", true),
            source(-5, None, "E", true),
            source(-6, Some("f"), "F", false),
            AssignedSource { collect: true, ..source(-7, Some("g"), "G", false) },
        ];
        let result = plan(&entries, &assigned, false);
        assert_eq!((result.channels, result.supergroups, result.slot_limit), (1, 1, 500));
        assert_eq!(result.active_ids, HashSet::from([-1, -4, -5]));
        assert_eq!(result.missing.iter().map(|r| r.channel_id).collect::<Vec<_>>(), vec![-4, -5, -7]);
        assert_eq!(result.join.iter().map(|r| r.channel_id).collect::<Vec<_>>(), vec![-4, -7]);
        assert_eq!(missing_sample(&result.missing).as_deref(), Some("@d, E, @g"));
    }

    #[test]
    fn status_plan_keeps_free_slots_and_doubles_for_premium() {
        let entries: Vec<ChatEntry> = (0..495).map(|i| ChatEntry::new(-10_000 - i, ChatKind::Channel)).collect();
        let assigned: Vec<AssignedSource> = (0..8).map(|i| source(-i - 1, Some("x"), "X", true)).collect();
        assert!(plan(&entries, &assigned, false).join.is_empty());
        let premium = plan(&entries, &assigned, true);
        assert_eq!(premium.slot_limit, 1000);
        assert_eq!(premium.join.len(), JOINS_PER_RUN);
    }

    #[test]
    fn engagement_reading_and_window() {
        let date = Utc.with_ymd_and_hms(2026, 12, 1, 12, 0, 0).unwrap().timestamp();
        let post = HistoryItem {
            id: 7,
            date,
            text: "Hello".into(),
            views: Some(120),
            forwards: Some(5),
            reactions: Some(7),
            ..Default::default()
        };
        assert_eq!(
            reading(&post),
            Some(Reading { forward: false, media: MediaKind::Text, text: "Hello".into(), message_id: 7, posted_at: date, views: 120, reactions: 7, forwards: 5 })
        );
        let forwarded = HistoryItem { text: "x".repeat(1500), forward_from: Some(-1001), ..post.clone() };
        let forwarded = reading(&forwarded).unwrap();
        assert!(forwarded.forward);
        assert_eq!(forwarded.text.chars().count(), TEXT_LIMIT);
        let hidden_origin = HistoryItem { forwarded: true, ..post.clone() };
        assert!(reading(&hidden_origin).unwrap().forward);
        let without_views = HistoryItem { id: 8, date, ..Default::default() };
        assert_eq!(reading(&without_views), None);
        let service = HistoryItem { service: true, views: Some(1), ..Default::default() };
        assert_eq!(reading(&service), None);
        assert!(in_window(date, date + 24 * 3600));
        assert!(!in_window(date, date + 22 * 3600));
        assert!(!in_window(date, date + 25 * 3600));
    }

    #[test]
    fn stops_at_the_backfill_horizon() {
        assert!(stops_at(100, 200));
        assert!(!stops_at(200, 200));
    }

    #[test]
    fn percent_of_subscribers() {
        assert_eq!(percent(&[100, 200], 1000), 15.0);
        assert_eq!(percent(&[], 1000), 0.0);
        assert_eq!(percent(&[5], 0), 0.0);
    }

    #[test]
    fn commands_match_name_and_target() {
        assert!(is_command("/chats", "chats", Some("me")));
        assert!(is_command("/chats@Me extra", "chats", Some("me")));
        assert!(!is_command("/chats@other", "chats", Some("me")));
        assert!(!is_command("chats", "chats", None));
        assert!(!is_command("/chatsx", "chats", None));
    }

    #[test]
    fn rich_text_uses_utf16_offsets() {
        let rich = Rich::default().plain("🚨 ").styled(Style::Bold, "Bold");
        assert_eq!(rich.spans, vec![(Style::Bold, 3, 4)]);
        assert_eq!(truncate("äbc", 2), "äb");
    }

    #[test]
    fn chats_caption_warns_when_slots_run_out() {
        let entries: Vec<ChatEntry> = (0..495).map(|i| ChatEntry::new(-i - 1, ChatKind::Channel)).collect();
        let caption = chats_caption("acc", 1, &entries, false, 3, 2);
        assert!(caption.text.contains("Slots: 495/500 used, 5 free ⚠️ below minimum of 10"));
        assert!(caption.text.ends_with("3 Newsmix sources, 2 active"));
        assert_eq!(caption.spans, vec![(Style::Bold, 0, 3)]);
    }
}
