//! The processor's real side effects and the backup-channel loop that feeds it:
//! the account's Telegram client, the database and the cached lookups behind
//! [`Effects`], plus album buffering for backup messages.

use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

use anyhow::Result;
use grammers_client::message::Message;
use grammers_client::tl;
use tokio::sync::Mutex;

use crate::app::App;
use crate::cache::{Lookups, SourceInfo};
use crate::dedup::Dedup;
use crate::delivery::{Deliverer, PostRecord, TgDeliverer};
use crate::extension::Extension;
use crate::post::Posted;
use crate::processor::{BackupMessage, Delivered, Effects, Outcome, Replied, process};
use crate::tg::raw_peer_id;

/// How long a source, its patterns or a footer stay cached.
const LOOKUP_TTL: Duration = Duration::from_secs(300);
/// Upper bound for one outbound HTTP call of the processor.
const HTTP_TIMEOUT: Duration = Duration::from_secs(60);
/// Remembered source messages for the duplicate check.
const DEDUP_SIZE: usize = 10_000;

/// The real [`Effects`]: Telegram through the collector's client, data from the
/// database, and the same TTL caches the collector uses elsewhere.
pub struct Runtime {
    app: Arc<App>,
    lookups: Mutex<Lookups>,
    dedup: Mutex<Dedup>,
    /// The destination map changes rarely; cached separately from the lookups.
    destinations: Mutex<Option<(Instant, HashMap<String, i64>)>>,
    http: reqwest::Client,
    /// Translates posts to German before they are published.
    translator: crate::translate::Translator,
}

impl Runtime {
    pub fn new(app: Arc<App>) -> Self {
        // A default deadline for every call that sets none (the article photo
        // download): a stalled server must not hold the processor forever.
        // Calls with their own `.timeout()` keep it.
        let http = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(10))
            .timeout(HTTP_TIMEOUT)
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        let translator = crate::translate::Translator::new(
            http.clone(),
            app.settings.deepl_key.clone(),
            app.settings.openrouter_api_key.clone(),
            app.settings.libretranslate_url.clone(),
        );
        Self {
            app,
            lookups: Mutex::new(Lookups::new(LOOKUP_TTL)),
            dedup: Mutex::new(Dedup::new(DEDUP_SIZE)),
            destinations: Mutex::new(None),
            http,
            translator,
        }
    }

    async fn destination_map(&self) -> HashMap<String, i64> {
        let now = Instant::now();
        let mut slot = self.destinations.lock().await;
        if let Some((at, map)) = slot.as_ref()
            && now.duration_since(*at) < LOOKUP_TTL
        {
            return map.clone();
        }
        match crate::db::destinations(&self.app.db).await {
            Ok(map) => {
                *slot = Some((now, map.clone()));
                map
            }
            Err(error) => {
                tracing::warn!(error = format!("{error:#}"), "loading the destinations failed");
                HashMap::new()
            }
        }
    }
}

impl Deliverer for Runtime {
    async fn send_text(&self, destination: i64, text: &str, reply_to: Option<i32>) -> Result<i32> {
        TgDeliverer { tg: &self.app.tg }
            .send_text(destination, text, reply_to)
            .await
    }

    async fn forward(
        &self,
        destination: i64,
        backup: i64,
        ids: &[i32],
        reply_to: Option<i32>,
    ) -> Result<i32> {
        TgDeliverer { tg: &self.app.tg }
            .forward(destination, backup, ids, reply_to)
            .await
    }

    async fn copy_media(
        &self,
        destination: i64,
        backup: i64,
        ids: &[i32],
        caption: &str,
        reply_to: Option<i32>,
    ) -> Result<i32> {
        TgDeliverer { tg: &self.app.tg }
            .copy_media(destination, backup, ids, caption, reply_to)
            .await
    }
}

impl Effects for Runtime {
    async fn source(&self, channel: i64) -> Option<SourceInfo> {
        let now = Instant::now();
        if let Some(hit) = self.lookups.lock().await.sources.get(channel, now) {
            return Some(hit.clone());
        }
        let loaded = crate::db::source_info(&self.app.db, channel).await.ok().flatten();
        self.lookups.lock().await.source(channel, now, || loaded)
    }

    async fn patterns(&self, channel: i64) -> Vec<String> {
        let now = Instant::now();
        if let Some(hit) = self.lookups.lock().await.patterns.get(channel, now) {
            return hit.clone();
        }
        let loaded = crate::db::promo_patterns(&self.app.db, channel).await.unwrap_or_default();
        self.lookups.lock().await.patterns_of(channel, now, || loaded)
    }

    async fn footer(&self, destination: i64) -> Option<String> {
        let now = Instant::now();
        if let Some(hit) = self.lookups.lock().await.footers.get(destination, now) {
            return Some(hit.clone());
        }
        let loaded = crate::db::destination_footer(&self.app.db, destination).await.ok().flatten();
        self.lookups.lock().await.footer_of(destination, now, || loaded)
    }

    async fn destinations(&self) -> HashMap<String, i64> {
        self.destination_map().await
    }

    async fn is_duplicate(&self, source: i64, message: i32) -> bool {
        !self.dedup.lock().await.check_and_add(source, message)
    }

    async fn existing_post(&self, source: i64, message: i32) -> Option<Posted> {
        crate::db::source_post(&self.app.db, source, message)
            .await
            .ok()
            .flatten()
            .map(|post| Posted { destination: post.destination, message_id: post.message_id })
    }

    async fn replied(&self, backup: i32) -> Option<Replied> {
        let (channel, message) = crate::db::backup_post(&self.app.db, backup).await.ok().flatten()?;
        let post = crate::db::source_post(&self.app.db, channel, message).await.ok().flatten()?;
        let destination = post
            .destination
            .map(|destination| Posted { destination: Some(destination), message_id: post.message_id });
        Some(Replied {
            backup: Posted { destination: post.destination, message_id: post.message_id },
            destination,
        })
    }

    async fn record(&self, post: PostRecord) -> Result<()> {
        crate::db::record_delivery(&self.app.db, &post).await
    }

    async fn translate(&self, text: &str) -> Result<String> {
        self.translator.to_german(text).await
    }

    async fn answers(&self, text: &str, _source: i64) -> Vec<Option<(String, f64)>> {
        let Some(key) = self.app.settings.openrouter_api_key.as_deref() else {
            return Vec::new();
        };
        if self.app.settings.route_models.is_empty() {
            return Vec::new();
        }
        let regions: Vec<String> = self.destination_map().await.into_keys().collect();
        let prompt = crate::route::prompt(text, &regions);
        let mut answers = Vec::new();
        // The first model that answers ends the fallback, like the Python loop.
        for model in &self.app.settings.route_models {
            let parsed = crate::llm::call(&self.http, key, model, &prompt)
                .await
                .as_deref()
                .and_then(crate::route::parse_region);
            let answered = parsed.is_some();
            answers.push(parsed);
            if answered {
                break;
            }
        }
        answers
    }

    async fn extension(&self, source: i64) -> Option<Extension> {
        crate::extension::extension_for(source)
    }

    async fn extended(
        &self,
        message: &BackupMessage,
        _extension: Extension,
    ) -> Result<Option<Delivered>> {
        // Rebuild the post from the article the source linked to.
        let Some(url) = crate::processor::first_link(&message.text) else {
            return Ok(None);
        };
        let Some(html) = crate::extension::fetch_article(&self.http, &url).await else {
            return Ok(None);
        };
        let Some(article) = crate::extension::parse_article(&html) else {
            return Ok(None);
        };
        let assembled = crate::extension::assemble(&article.title, &article.paragraphs, &url, &[]);
        // Articles are rebuilt in the source's language; publish the German
        // translation like every other post (an error drops the extension).
        let assembled = self.translator.to_german(&assembled).await?;
        let Some(source) = self.source(message.source_channel).await else {
            return Ok(None);
        };
        let Some(destination) = source.destination else {
            return Ok(None);
        };
        let footer = self.footer(destination).await;
        let link = crate::processor::post_link(&source, message.source_message);
        let formatted = crate::format::format_post(
            &assembled,
            &link,
            &crate::format::SourceLine {
                display_name: &source.display_name,
                bias: source.bias.as_deref(),
                username: source.username.as_deref(),
                invite: source.invite.as_deref(),
                detail_id: source.detail_id,
            },
            i64::from(message.id),
            footer.as_deref(),
        );
        // The article photo goes with the caption; a page without one is text.
        let message_id = match &article.photo {
            Some(photo) if photo.starts_with("http") => {
                let bytes = self.http.get(photo).send().await?.bytes().await?.to_vec();
                let peer = self
                    .app
                    .tg
                    .peer_ref(destination)
                    .await
                    .ok_or_else(|| anyhow::anyhow!("destination {destination} is not in the dialogs"))?;
                self.app.tg.send_photo(peer, "photo.jpg", bytes, &formatted).await?
            }
            _ => self.send_text(destination, &formatted, None).await?,
        };
        Ok(Some(Delivered { destination, message_id, text: formatted }))
    }

    fn backup_channel(&self) -> i64 {
        self.app.settings.backup_channel
    }

    fn giveaway_destination(&self) -> Option<i64> {
        self.app.settings.giveaway_destination
    }

    async fn giveaway_posted(&self, source: i64, message: i32, destination: i64) -> bool {
        self.existing_post(source, message)
            .await
            .is_some_and(|post| post.destination == Some(destination))
    }

    async fn forward_giveaway(&self, backup: i32, destination: i64) -> Result<i32> {
        self.forward(destination, self.app.settings.backup_channel, &[backup], None)
            .await
    }
}

/// Albums of the backup channel: the parts arrive as separate updates, the
/// processor needs all part ids and the one caption.
#[derive(Default)]
pub struct BackupAlbums {
    pending: HashMap<i64, (Vec<BackupMessage>, Instant, Instant)>,
}

impl BackupAlbums {
    pub fn push(&mut self, grouped_id: i64, message: BackupMessage, now: Instant) {
        let entry = self
            .pending
            .entry(grouped_id)
            .or_insert_with(|| (Vec::new(), now, now));
        entry.1 = now;
        if !entry.0.iter().any(|part| part.id == message.id) {
            entry.0.push(message);
        }
    }

    /// Removes and returns the albums that are complete at `now`.
    pub fn take_due(&mut self, now: Instant) -> Vec<BackupMessage> {
        let due: Vec<i64> = self
            .pending
            .iter()
            .filter(|(_, (_, first, last))| {
                now.duration_since(*last) >= crate::album::QUIET
                    || now.duration_since(*first) >= crate::album::MAX_WAIT
            })
            .map(|(id, _)| *id)
            .collect();
        due.into_iter()
            .filter_map(|id| {
                let (mut parts, _, _) = self.pending.remove(&id)?;
                parts.sort_by_key(|part| part.id);
                let anchor = parts.first()?.clone();
                let caption = parts
                    .iter()
                    .find(|part| !part.text.trim().is_empty())
                    .cloned()
                    .unwrap_or_else(|| anchor.clone());
                Some(BackupMessage {
                    id: anchor.id,
                    is_forward: anchor.is_forward,
                    source_channel: anchor.source_channel,
                    source_message: anchor.source_message,
                    text: caption.text,
                    is_caption: true,
                    reply_to: caption.reply_to.or(anchor.reply_to),
                    album_ids: parts.iter().map(|part| part.id).collect(),
                    is_giveaway: false,
                })
            })
            .collect()
    }
}

/// The channel post a backup message forwarded: source channel and message id.
pub fn forwarded_source(message: &Message) -> Option<(i64, i32)> {
    match message.forward_header()? {
        tl::enums::MessageFwdHeader::Header(header) => {
            let channel = header.from_id.as_ref().and_then(raw_peer_id)?;
            Some((channel, header.channel_post?))
        }
    }
}

/// Turn one backup-channel message into the processor's input.
pub fn backup_message(message: &Message) -> Option<BackupMessage> {
    let (source_channel, source_message) = forwarded_source(message)?;
    Some(BackupMessage {
        id: message.id(),
        is_forward: true,
        source_channel,
        source_message,
        text: message.text().to_string(),
        // A web page preview is not media: a text post with a link must still
        // be sent as text (with its translated caption), not copied as media.
        is_caption: matches!(message.media(), Some(media)
            if !matches!(media, grammers_client::media::Media::WebPage(_))),
        reply_to: message.reply_to_message_id(),
        album_ids: Vec::new(),
        // grammers does not expose giveaways yet.
        is_giveaway: false,
    })
}

/// Run the processor for one backup message and log the outcome.
pub async fn run_one(runtime: &Runtime, message: &BackupMessage) {
    match process(runtime, message).await {
        Outcome::Posted { destination, message_id } => {
            tracing::info!(backup = message.id, destination, message_id, "processor posted")
        }
        Outcome::Giveaway { destination } => {
            tracing::info!(backup = message.id, destination, "processor forwarded a giveaway")
        }
        Outcome::Skipped(reason) => {
            tracing::debug!(backup = message.id, ?reason, "processor skipped")
        }
        Outcome::Dropped(reason) => {
            tracing::warn!(backup = message.id, ?reason, "processor dropped a message")
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn part(id: i32, text: &str) -> BackupMessage {
        BackupMessage {
            id,
            is_forward: true,
            source_channel: -100,
            source_message: id,
            text: text.into(),
            is_caption: true,
            reply_to: None,
            album_ids: vec![],
            is_giveaway: false,
        }
    }

    #[test]
    fn an_album_is_released_once_quiet_with_its_caption() {
        let mut albums = BackupAlbums::default();
        let start = Instant::now();
        albums.push(7, part(2, ""), start);
        albums.push(7, part(1, "the caption"), start);
        albums.push(7, part(1, "the caption"), start);
        assert!(albums.take_due(start).is_empty());
        let due = albums.take_due(start + crate::album::QUIET);
        assert_eq!(due.len(), 1);
        assert_eq!(due[0].id, 1);
        assert_eq!(due[0].text, "the caption");
        assert_eq!(due[0].album_ids, vec![1, 2]);
    }

    #[test]
    fn a_long_album_is_released_after_the_maximum_wait() {
        let mut albums = BackupAlbums::default();
        let start = Instant::now();
        albums.push(7, part(1, ""), start);
        albums.push(7, part(2, ""), start + crate::album::QUIET / 2);
        let due = albums.take_due(start + crate::album::MAX_WAIT);
        assert_eq!(due.len(), 1);
        assert_eq!(due[0].album_ids, vec![1, 2]);
    }
}
