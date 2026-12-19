//! Contributes the photos and videos of newly collected posts to viz, the media search.
//!
//! The listener only offers a job to a bounded queue and never waits: when the queue is full
//! the job is dropped. One worker drains it at a limited rate, downloads the media with the
//! account's own client and posts it to viz's `POST /api/ingest`.

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use anyhow::{anyhow, bail, Result};
use grammers_client::media::Media;
use reqwest::StatusCode;
use tokio::sync::mpsc;

use crate::config::VizSettings;
use crate::tg::{flood_wait, Tg};

/// Longest flood wait a download sleeps out; longer waits drop the job.
const DOWNLOAD_MAX_WAIT: u64 = 300;
/// Pauses before the second and third upload attempt.
const UPLOAD_BACKOFF: [Duration; 2] = [Duration::from_secs(5), Duration::from_secs(30)];
const MAX_RETRY_AFTER: u64 = 120;
const HTTP_TIMEOUT: Duration = Duration::from_secs(60);
/// Pause added after a flood wait, so the retry does not land on its last second.
const FLOOD_MARGIN: Duration = Duration::from_secs(3);
/// Highest multiple of the configured gap the flood backoff may reach.
const MAX_BACKOFF: u32 = 32;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Photo,
    Video,
}

impl Kind {
    fn file_name(self) -> &'static str {
        match self {
            Kind::Photo => "photo.jpg",
            Kind::Video => "video.mp4",
        }
    }
}

/// Why a post's media is not sent to viz.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Skip {
    /// Stickers, GIFs, audio, files, polls, web previews, ...
    Unsupported,
    TooLarge,
}

/// What the selection needs to know about a piece of media.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct MediaFacts {
    pub photo: bool,
    pub sticker: bool,
    /// A GIF (Telegram sends them as silent MP4 marked as animated).
    pub animated: bool,
    pub mime: Option<String>,
    pub size: Option<usize>,
}

impl MediaFacts {
    pub fn of(media: &Media) -> Self {
        match media {
            Media::Photo(photo) => Self { photo: true, size: photo.size(), ..Self::default() },
            Media::Document(doc) => Self {
                animated: doc.is_animated(),
                mime: doc.mime_type().map(str::to_ascii_lowercase),
                size: doc.size(),
                ..Self::default()
            },
            Media::Sticker(_) => Self { sticker: true, ..Self::default() },
            _ => Self::default(),
        }
    }
}

/// Photos and videos up to `max_bytes`; everything else is skipped. Images sent as files
/// count as photos, except formats viz does not read.
pub fn select(facts: &MediaFacts, max_bytes: usize) -> Result<Kind, Skip> {
    let kind = if facts.sticker || facts.animated {
        return Err(Skip::Unsupported);
    } else if facts.photo {
        Kind::Photo
    } else {
        match facts.mime.as_deref() {
            Some("image/jpeg" | "image/png" | "image/webp") => Kind::Photo,
            Some(mime) if mime.starts_with("video/") => Kind::Video,
            _ => return Err(Skip::Unsupported),
        }
    };
    match facts.size {
        Some(size) if size > max_bytes => Err(Skip::TooLarge),
        _ => Ok(kind),
    }
}

/// Media of a post the listener picked for viz, kept until the post is stored.
#[derive(Debug, Clone, PartialEq)]
pub struct Pending {
    pub kind: Kind,
    pub media: Media,
    /// Unix seconds.
    pub posted_at: i64,
    pub username: Option<String>,
}

/// A post's media waiting to be sent.
#[derive(Debug, Clone)]
pub struct Job {
    pub chat_id: i64,
    pub username: Option<String>,
    pub message_id: i32,
    /// Unix seconds.
    pub posted_at: i64,
    pub caption: Option<String>,
    /// The forwarded copy in the backup channel, `(channel_id, message_id)`.
    pub backup: Option<(i64, i32)>,
    pub kind: Kind,
    pub media: Media,
}

/// The text fields of the ingest request (see viz's README).
pub fn form_fields(job: &Job, collection: &str) -> Vec<(&'static str, String)> {
    let mut fields = vec![
        ("channel_id", job.chat_id.to_string()),
        ("message_id", job.message_id.to_string()),
        ("posted_at", job.posted_at.to_string()),
        ("collection", collection.to_string()),
    ];
    if let Some(username) = &job.username {
        fields.push(("channel_username", username.clone()));
    }
    if let Some(caption) = job.caption.as_deref().map(str::trim).filter(|text| !text.is_empty()) {
        fields.push(("caption", caption.to_string()));
    }
    if let Some((channel_id, message_id)) = job.backup {
        fields.push(("backup_channel_id", channel_id.to_string()));
        fields.push(("backup_message_id", message_id.to_string()));
    }
    fields
}

/// How an ingest response is handled.
#[derive(Debug, PartialEq, Eq)]
pub enum Outcome {
    Done,
    /// Worth another attempt, after at least this long when viz said so.
    Retry(Option<Duration>),
    /// The request itself is wrong (or the endpoint is off); retrying will not help.
    Rejected,
}

pub fn outcome(status: StatusCode, retry_after: Option<&str>) -> Outcome {
    if status.is_success() {
        Outcome::Done
    } else if status == StatusCode::TOO_MANY_REQUESTS || status.is_server_error() {
        let seconds = retry_after.and_then(|v| v.trim().parse::<u64>().ok());
        let wait = seconds.map(|s| Duration::from_secs(s.min(MAX_RETRY_AFTER)));
        Outcome::Retry(wait)
    } else {
        Outcome::Rejected
    }
}

/// Spaces downloads so at most `per_minute` start in any minute, and backs off
/// when Telegram reports a flood wait.
#[derive(Debug)]
pub struct Pace {
    base: Duration,
    gap: Duration,
    max: Duration,
    next: Option<Instant>,
}

impl Pace {
    pub fn new(per_minute: u32) -> Self {
        let base = Duration::from_secs(60) / per_minute.max(1);
        Self { base, gap: base, max: base * MAX_BACKOFF, next: None }
    }

    /// How long to wait before the next download at `now`; books that slot.
    pub fn wait(&mut self, now: Instant) -> Duration {
        let slot = self.next.filter(|next| *next > now).unwrap_or(now);
        self.next = Some(slot + self.gap);
        slot - now
    }

    /// Telegram asked for `seconds`: hold every download off and halve the rate.
    pub fn flood(&mut self, seconds: u64) {
        self.gap = (self.gap * 2).min(self.max);
        let hold = Instant::now() + Duration::from_secs(seconds) + FLOOD_MARGIN;
        self.next = Some(self.next.map_or(hold, |next| next.max(hold)));
    }

    /// A download went through: creep back towards the configured rate.
    pub fn ok(&mut self) {
        self.gap = (self.gap * 7 / 8).max(self.base);
    }

    /// The spacing currently applied, for logs and tests.
    pub fn gap(&self) -> Duration {
        self.gap
    }
}

/// The listener's handle to the worker.
pub struct Viz {
    queue: mpsc::Sender<Job>,
    dropped: Arc<AtomicU64>,
    max_bytes: usize,
}

impl Viz {
    /// Starts the worker; `None` when viz ingest is off.
    pub fn start(settings: Option<VizSettings>, tg: Arc<Tg>) -> Option<Arc<Self>> {
        let settings = settings?;
        let http = match reqwest::Client::builder().timeout(HTTP_TIMEOUT).build() {
            Ok(http) => http,
            Err(error) => {
                tracing::error!(%error, "viz: building the HTTP client failed, ingest off");
                return None;
            }
        };
        let (queue, rx) = mpsc::channel(settings.queue);
        let (per_minute, queue_size) = (settings.per_minute, settings.queue);
        tracing::info!(collection = %settings.collection, per_minute, queue = queue_size, "viz ingest on");
        let dropped = Arc::new(AtomicU64::new(0));
        let viz = Arc::new(Self { queue, dropped: Arc::clone(&dropped), max_bytes: settings.max_bytes });
        tokio::spawn(worker(settings, tg, http, rx, dropped));
        Some(viz)
    }

    /// The media of a new post worth sending, or `None` (stickers, GIFs, files, too large).
    pub fn pick(&self, media: Option<Media>, posted_at: i64, username: Option<String>) -> Option<Pending> {
        let media = media?;
        match select(&MediaFacts::of(&media), self.max_bytes) {
            Ok(kind) => Some(Pending { kind, media, posted_at, username }),
            Err(skip) => {
                tracing::trace!(?skip, "media not sent to viz");
                None
            }
        }
    }

    /// Queues a job without waiting; drops it when the queue is full.
    pub fn offer(&self, job: Job) {
        if let Err(mpsc::error::TrySendError::Full(job)) = self.queue.try_send(job) {
            let dropped = self.dropped.fetch_add(1, Ordering::Relaxed) + 1;
            let (chat_id, message_id) = (job.chat_id, job.message_id);
            tracing::debug!(chat_id, message_id, dropped, "viz queue full, media dropped");
        }
    }
}

async fn worker(
    settings: VizSettings,
    tg: Arc<Tg>,
    http: reqwest::Client,
    mut rx: mpsc::Receiver<Job>,
    dropped: Arc<AtomicU64>,
) {
    let mut pace = Pace::new(settings.per_minute);
    let (mut sent, mut failed) = (0u64, 0u64);
    while let Some(job) = rx.recv().await {
        tokio::time::sleep(pace.wait(Instant::now())).await;
        let (chat_id, message_id) = (job.chat_id, job.message_id);
        match send(&settings, &tg, &http, job, &mut pace).await {
            Ok(()) => {
                sent += 1;
                pace.ok();
            }
            Err(error) => {
                failed += 1;
                tracing::warn!(chat_id, message_id, error = format!("{error:#}"), "viz ingest failed");
            }
        }
        if (sent + failed).is_multiple_of(100) {
            tracing::info!(
                sent,
                failed,
                dropped = dropped.load(Ordering::Relaxed),
                gap_secs = pace.gap().as_secs_f32(),
                "viz ingest"
            );
        }
    }
}

async fn send(settings: &VizSettings, tg: &Tg, http: &reqwest::Client, job: Job, pace: &mut Pace) -> Result<()> {
    let bytes = download(tg, &job.media, settings.max_bytes, pace).await?;
    let url = format!("{}/api/ingest", settings.url);
    let mut attempt = 0;
    loop {
        let mut form = reqwest::multipart::Form::new();
        for (name, value) in form_fields(&job, &settings.collection) {
            form = form.text(name, value);
        }
        form = form.part("file", reqwest::multipart::Part::bytes(bytes.clone()).file_name(job.kind.file_name()));
        let response = http.post(&url).header("x-api-key", &settings.key).multipart(form).send().await;
        let (decision, detail) = match response {
            Ok(response) => {
                let status = response.status();
                let retry_after = response.headers().get(reqwest::header::RETRY_AFTER);
                let retry_after = retry_after.and_then(|v| v.to_str().ok()).map(str::to_string);
                let body: String = response.text().await.unwrap_or_default().chars().take(200).collect();
                (outcome(status, retry_after.as_deref()), format!("{status}: {body}"))
            }
            Err(error) => (Outcome::Retry(None), error.to_string()),
        };
        match decision {
            Outcome::Done => {
                tracing::debug!(chat_id = job.chat_id, message_id = job.message_id, %detail, "sent to viz");
                return Ok(());
            }
            Outcome::Rejected => bail!("viz rejected the media: {detail}"),
            Outcome::Retry(wait) => {
                let Some(backoff) = UPLOAD_BACKOFF.get(attempt) else { bail!("viz unavailable: {detail}") };
                attempt += 1;
                tokio::time::sleep(wait.unwrap_or(*backoff).max(*backoff)).await;
            }
        }
    }
}

/// Downloads into memory, stopping once the file grows past `max_bytes`. A flood wait is
/// fed to the pace (which slows every later download) and slept out once before a retry.
async fn download(tg: &Tg, media: &Media, max_bytes: usize, pace: &mut Pace) -> Result<Vec<u8>> {
    match try_download(tg, media, max_bytes).await {
        Err(DownloadError::Flood(seconds)) => {
            pace.flood(seconds);
            if seconds > DOWNLOAD_MAX_WAIT {
                return Err(DownloadError::Flood(seconds).into_anyhow());
            }
            tracing::info!(seconds, "viz: flood wait on download, slowing down and retrying once");
            tokio::time::sleep(Duration::from_secs(seconds + 5)).await;
            try_download(tg, media, max_bytes).await.map_err(DownloadError::into_anyhow)
        }
        other => other.map_err(DownloadError::into_anyhow),
    }
}

enum DownloadError {
    Flood(u64),
    Other(anyhow::Error),
}

impl DownloadError {
    fn into_anyhow(self) -> anyhow::Error {
        match self {
            DownloadError::Flood(seconds) => anyhow!("download needs a flood wait of {seconds}s"),
            DownloadError::Other(error) => error,
        }
    }
}

async fn try_download(tg: &Tg, media: &Media, max_bytes: usize) -> Result<Vec<u8>, DownloadError> {
    let mut bytes = Vec::new();
    let mut download = tg.client.iter_download(media);
    loop {
        match download.next().await {
            Ok(Some(chunk)) => {
                bytes.extend_from_slice(&chunk);
                if bytes.len() > max_bytes {
                    return Err(DownloadError::Other(anyhow!("media is larger than {max_bytes} bytes")));
                }
            }
            Ok(None) => break,
            Err(error) => {
                return Err(match flood_wait(&error) {
                    Some(seconds) => DownloadError::Flood(seconds),
                    None => DownloadError::Other(anyhow!("downloading media: {error}")),
                });
            }
        }
    }
    if bytes.is_empty() {
        return Err(DownloadError::Other(anyhow!("media download was empty")));
    }
    Ok(bytes)
}

/// The public username of a message's channel, if the update carried it.
pub fn channel_username(peer: Option<&grammers_client::peer::Peer>) -> Option<String> {
    peer.and_then(|peer| peer.username()).map(|name| name.to_ascii_lowercase())
}

#[cfg(test)]
mod tests {
    use super::*;
    use grammers_client::tl;

    const MB: usize = 1024 * 1024;

    fn doc(mime: &str, size: usize) -> MediaFacts {
        MediaFacts { mime: Some(mime.into()), size: Some(size), ..MediaFacts::default() }
    }

    #[test]
    fn selects_photos_and_videos_only() {
        let photo = MediaFacts { photo: true, size: Some(MB), ..MediaFacts::default() };
        assert_eq!(select(&photo, 20 * MB), Ok(Kind::Photo));
        assert_eq!(select(&doc("video/mp4", 5 * MB), 20 * MB), Ok(Kind::Video));
        assert_eq!(select(&doc("image/png", MB), 20 * MB), Ok(Kind::Photo));
        assert_eq!(select(&MediaFacts { animated: true, ..doc("video/mp4", MB) }, 20 * MB), Err(Skip::Unsupported));
        assert_eq!(select(&MediaFacts { sticker: true, ..MediaFacts::default() }, 20 * MB), Err(Skip::Unsupported));
        assert_eq!(select(&doc("application/pdf", MB), 20 * MB), Err(Skip::Unsupported));
        assert_eq!(select(&doc("image/heic", MB), 20 * MB), Err(Skip::Unsupported));
        assert_eq!(select(&doc("audio/ogg", MB), 20 * MB), Err(Skip::Unsupported));
        assert_eq!(select(&MediaFacts::default(), 20 * MB), Err(Skip::Unsupported));
    }

    #[test]
    fn skips_media_above_the_size_limit() {
        assert_eq!(select(&doc("video/mp4", 20 * MB + 1), 20 * MB), Err(Skip::TooLarge));
        assert_eq!(select(&doc("video/mp4", 20 * MB), 20 * MB), Ok(Kind::Video));
        // Unknown size: the download itself stops at the limit.
        let unknown = MediaFacts { photo: true, ..MediaFacts::default() };
        assert_eq!(select(&unknown, 20 * MB), Ok(Kind::Photo));
    }

    fn job(username: Option<&str>, caption: Option<&str>, backup: Option<(i64, i32)>) -> Job {
        let photo =
            tl::types::MessageMediaPhoto { spoiler: false, live_photo: false, photo: None, ttl_seconds: None, video: None };
        Job {
            chat_id: -1001234,
            username: username.map(str::to_string),
            message_id: 55,
            posted_at: 1_764_583_200,
            caption: caption.map(str::to_string),
            backup,
            kind: Kind::Photo,
            media: Media::Photo(grammers_client::media::Photo::from_raw_media(photo)),
        }
    }

    #[test]
    fn builds_the_form_fields() {
        let fields = form_fields(&job(None, Some("  "), None), "newsmix");
        assert_eq!(
            fields,
            vec![
                ("channel_id", "-1001234".to_string()),
                ("message_id", "55".to_string()),
                ("posted_at", "1764583200".to_string()),
                ("collection", "newsmix".to_string()),
            ]
        );
        let fields = form_fields(&job(Some("chan"), Some(" hi "), Some((-1009, 77))), "newsmix");
        assert!(fields.contains(&("channel_username", "chan".to_string())));
        assert!(fields.contains(&("caption", "hi".to_string())));
        assert!(fields.contains(&("backup_channel_id", "-1009".to_string())));
        assert!(fields.contains(&("backup_message_id", "77".to_string())));
    }

    #[test]
    fn classifies_responses() {
        assert_eq!(outcome(StatusCode::OK, None), Outcome::Done);
        assert_eq!(outcome(StatusCode::ACCEPTED, None), Outcome::Done);
        assert_eq!(outcome(StatusCode::SERVICE_UNAVAILABLE, Some("30")), Outcome::Retry(Some(Duration::from_secs(30))));
        let capped = Outcome::Retry(Some(Duration::from_secs(120)));
        assert_eq!(outcome(StatusCode::SERVICE_UNAVAILABLE, Some("9999")), capped);
        assert_eq!(outcome(StatusCode::TOO_MANY_REQUESTS, None), Outcome::Retry(None));
        assert_eq!(outcome(StatusCode::BAD_GATEWAY, Some("soon")), Outcome::Retry(None));
        assert_eq!(outcome(StatusCode::BAD_REQUEST, None), Outcome::Rejected);
        assert_eq!(outcome(StatusCode::UNAUTHORIZED, None), Outcome::Rejected);
        assert_eq!(outcome(StatusCode::NOT_FOUND, None), Outcome::Rejected);
        assert_eq!(outcome(StatusCode::UNPROCESSABLE_ENTITY, None), Outcome::Rejected);
    }

    #[test]
    fn pace_spaces_downloads() {
        let start = Instant::now();
        let mut pace = Pace::new(12); // one every 5 s
        assert_eq!(pace.wait(start), Duration::ZERO);
        assert_eq!(pace.wait(start), Duration::from_secs(5));
        assert_eq!(pace.wait(start + Duration::from_secs(1)), Duration::from_secs(9));
        // After a quiet spell the next download starts at once.
        assert_eq!(pace.wait(start + Duration::from_secs(60)), Duration::ZERO);
        assert_eq!(Pace::new(0).gap, Duration::from_secs(60));
    }

    #[test]
    fn flood_slows_the_pace_and_success_recovers_it() {
        let mut pace = Pace::new(60); // one every second
        pace.flood(10);
        assert_eq!(pace.gap(), Duration::from_secs(2));
        // Nothing starts before the flood wait is over.
        assert!(pace.wait(Instant::now()) >= Duration::from_secs(10));
        pace.flood(10);
        assert_eq!(pace.gap(), Duration::from_secs(4));
        for _ in 0..100 {
            pace.ok();
        }
        assert_eq!(pace.gap(), Duration::from_secs(1));
    }
}
