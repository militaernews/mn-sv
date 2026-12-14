//! The processor runtime, ported from the Python processor's message handler:
//! one backup-channel message in, a delivered and recorded post (or a skip)
//! out. Telegram, the database and the caches sit behind [`Effects`], so the
//! whole orchestration is unit-tested with a recording fake. Posts are
//! translated to German before routing and delivery — the destinations are
//! German channels, and a post no provider can translate is dropped rather
//! than published in the source language.

use std::collections::HashMap;
use std::future::Future;

use anyhow::Result;

use crate::cache::SourceInfo;
use crate::debloat::{Cleaned, clean, minimum_length};
use crate::delivery::{Deliverer, PostRecord, Target, deliver};
use crate::extension::Extension;
use crate::format::{SourceLine, format_post};
use crate::giveaway;
use crate::pipeline::{self, Facts as PipelineFacts, Plan, Skip};
use crate::post::{Posted, post_method, reply_target};
use crate::route::{SourceRoute, destination_for, is_topic_destination, pick_answer, route};

/// One message that arrived in the backup channel.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BackupMessage {
    /// Its id in the backup channel.
    pub id: i32,
    /// Whether it forwarded a channel post (the pipeline only handles those).
    pub is_forward: bool,
    /// The channel the post was forwarded from.
    pub source_channel: i64,
    /// The post's id in that channel.
    pub source_message: i32,
    /// Text or caption, HTML.
    pub text: String,
    /// Whether `text` is a media caption rather than a text message.
    pub is_caption: bool,
    /// The backup message this one replies to, if any.
    pub reply_to: Option<i32>,
    /// All parts of the album this message belongs to (empty when it is none).
    pub album_ids: Vec<i32>,
    pub is_giveaway: bool,
}

/// The destination post a replied-to backup message became.
pub struct Replied {
    /// The post of the backup message itself (usually without a destination).
    pub backup: Posted,
    /// The destination post of the same source message, when it was delivered.
    pub destination: Option<Posted>,
}

/// A post the runtime delivered on its own (extensions post several messages).
pub struct Delivered {
    pub destination: i64,
    pub message_id: i32,
    pub text: String,
}

/// What happened to one backup message.
#[derive(Debug, PartialEq, Eq)]
pub enum Outcome {
    Posted { destination: i64, message_id: i32 },
    Giveaway { destination: i64 },
    /// The pipeline left it alone.
    Skipped(Skip),
    /// It should have been posted but could not be.
    Dropped(Drop),
}

/// Why a message the pipeline wanted was not posted.
#[derive(Debug, PartialEq, Eq)]
pub enum Drop {
    UnknownSource,
    EmptyText,
    /// No translation provider produced a usable German text.
    TranslationFailed,
    NoDestination,
    /// An extension ran but sent nothing.
    NothingSent,
    /// A Telegram or database call failed.
    Failed,
}

/// What the processor needs from the outside world: the cached lookups, the
/// stored post state, the classifier and the Telegram calls.
pub trait Effects: Deliverer {
    // ── Cached lookups ──────────────────────────────────────────────────────
    /// A channel's facts, from the cache.
    fn source(&self, channel: i64) -> impl Future<Output = Option<SourceInfo>>;
    /// A channel's promo patterns, from the cache.
    fn patterns(&self, channel: i64) -> impl Future<Output = Vec<String>>;
    /// A destination's footer, from the cache.
    fn footer(&self, destination: i64) -> impl Future<Output = Option<String>>;
    /// Region and topic names mapped to their destination channels.
    fn destinations(&self) -> impl Future<Output = HashMap<String, i64>>;

    // ── Stored message state ────────────────────────────────────────────────
    /// Seen moments ago (the in-memory dedup).
    fn is_duplicate(&self, source: i64, message: i32) -> impl Future<Output = bool>;
    /// The stored post of a source message, if any.
    fn existing_post(&self, source: i64, message: i32) -> impl Future<Output = Option<Posted>>;
    /// What a replied-to backup message became.
    fn replied(&self, backup: i32) -> impl Future<Output = Option<Replied>>;
    /// Remember a delivered post.
    fn record(&self, post: PostRecord) -> impl Future<Output = Result<()>>;
    /// The backup channel (Bot API id) that media is copied from.
    fn backup_channel(&self) -> i64;

    // ── Model and extensions ────────────────────────────────────────────────
    /// Translate a post to German; an error means no provider produced a
    /// usable translation and the post must not be published as-is.
    fn translate(&self, text: &str) -> impl Future<Output = Result<String>>;
    /// The models' parsed region answers, in fallback order.
    fn answers(&self, text: &str, source: i64) -> impl Future<Output = Vec<Option<(String, f64)>>>;
    /// The extension that rebuilds this source's posts, if any.
    fn extension(&self, source: i64) -> impl Future<Output = Option<Extension>>;
    /// Run an extension: fetch, post its media and texts, and report the first post.
    fn extended(
        &self,
        message: &BackupMessage,
        extension: Extension,
    ) -> impl Future<Output = Result<Option<Delivered>>>;

    // ── Giveaways ───────────────────────────────────────────────────────────
    /// Where giveaways go; none means the feature is off.
    fn giveaway_destination(&self) -> Option<i64>;
    /// Whether this giveaway already went to `destination`.
    fn giveaway_posted(
        &self,
        source: i64,
        message: i32,
        destination: i64,
    ) -> impl Future<Output = bool>;
    /// Forward the giveaway itself to `destination`.
    fn forward_giveaway(&self, backup: i32, destination: i64) -> impl Future<Output = Result<i32>>;
}

/// Handle one backup message: decide, then post, forward or skip it.
pub async fn process<E: Effects>(effects: &E, message: &BackupMessage) -> Outcome {
    let source = effects.source(message.source_channel).await;
    let active = source.as_ref().is_some_and(|row| row.is_active);
    let duplicate = effects
        .is_duplicate(message.source_channel, message.source_message)
        .await;
    let existing = effects
        .existing_post(message.source_channel, message.source_message)
        .await;
    let already_posted = existing.as_ref().is_some_and(|post| post.destination.is_some());
    let giveaway_destination = effects.giveaway_destination();
    let giveaway_posted = match giveaway_destination {
        Some(destination) => {
            effects
                .giveaway_posted(message.source_channel, message.source_message, destination)
                .await
        }
        None => false,
    };
    let extension = match &source {
        Some(row) => effects.extension(row.channel_id).await,
        None => None,
    };

    let facts = PipelineFacts {
        is_forward: message.is_forward,
        duplicate,
        already_posted,
        source_active: active,
        extension,
        giveaway: giveaway::Facts {
            destination: giveaway_destination,
            is_giveaway: message.is_giveaway,
            is_forward: message.is_forward,
            source_active: active,
            already_posted: giveaway_posted,
        },
    };

    match pipeline::plan(&facts) {
        Plan::Skip(reason) => Outcome::Skipped(reason),
        Plan::Giveaway => post_giveaway(effects, message, source.as_ref()).await,
        Plan::Extension(extension) => match effects.extended(message, extension).await {
            Ok(Some(delivered)) => {
                let record = PostRecord {
                    destination: delivered.destination,
                    message_id: delivered.message_id,
                    source_channel_id: message.source_channel,
                    source_message_id: message.source_message,
                    backup_id: message.id,
                    reply_id: None,
                    message_text: delivered.text,
                };
                match effects.record(record).await {
                    Ok(()) => Outcome::Posted {
                        destination: delivered.destination,
                        message_id: delivered.message_id,
                    },
                    Err(_) => Outcome::Dropped(Drop::Failed),
                }
            }
            Ok(None) => Outcome::Dropped(Drop::NothingSent),
            Err(_) => Outcome::Dropped(Drop::Failed),
        },
        Plan::Post => post(effects, message, source).await,
    }
}

/// The normal post: debloat, route, format, thread, deliver and record.
async fn post<E: Effects>(effects: &E, message: &BackupMessage, source: Option<SourceInfo>) -> Outcome {
    let Some(source) = source else {
        return Outcome::Dropped(Drop::UnknownSource);
    };

    // Debloat: the source's promo patterns, its handle and trailing hashtags.
    let patterns = effects.patterns(source.channel_id).await;
    let text = match clean(
        &message.text,
        &patterns,
        source.username.as_deref(),
        minimum_length(message.is_caption),
    ) {
        Cleaned::Text(text) => text,
        Cleaned::Rejected(_) => return Outcome::Dropped(Drop::EmptyText),
    };

    // Translate to German (the destinations are German channels) before
    // routing and publishing. When no provider can translate, drop the post
    // rather than publish the source language.
    let text = match effects.translate(&text).await {
        Ok(translated) => translated,
        Err(_) => return Outcome::Dropped(Drop::TranslationFailed),
    };

    // Route: a confident region answer can override the source's destination,
    // except for subject channels, which always keep their own.
    let destinations = effects.destinations().await;
    let answer = pick_answer(effects.answers(&text, source.channel_id).await);
    let routed = source.destination.map(|default| {
        route(
            answer
                .as_ref()
                .map(|(region, confidence)| (region.as_str(), *confidence)),
            &destinations,
            default,
        )
    });
    let topic = source
        .destination
        .is_some_and(|destination| is_topic_destination(destination, &destinations));
    let Some(destination) = destination_for(
        Some(&SourceRoute { destination: source.destination, topic }),
        routed,
    ) else {
        return Outcome::Dropped(Drop::NoDestination);
    };

    let footer = effects.footer(destination).await;
    let link = post_link(&source, message.source_message);
    let source_line = SourceLine {
        display_name: &source.display_name,
        bias: source.bias.as_deref(),
        username: source.username.as_deref(),
        invite: source.invite.as_deref(),
        detail_id: source.detail_id,
    };
    let method = post_method(!message.album_ids.is_empty(), !message.is_caption);
    // Keep text plus source line and footer inside Telegram's limit (1024
    // for captions, 4096 for text messages) by shortening the text itself.
    let overhead = format_post("", &link, &source_line, i64::from(message.id), footer.as_deref()).chars().count();
    let limit: usize = if method == crate::post::PostMethod::SendText { 4096 } else { 1024 };
    let text = crate::format::truncate(&text, limit.saturating_sub(overhead));
    let formatted = format_post(
        &text,
        &link,
        &source_line,
        i64::from(message.id),
        footer.as_deref(),
    );

    // Reply threading: only onto a post that landed on the same destination.
    let reply_to = match message.reply_to {
        Some(backup) => match effects.replied(backup).await {
            Some(replied) => reply_target(
                Some(&replied.backup),
                replied.destination.as_ref(),
                destination,
            )
            .and_then(|id| i32::try_from(id).ok()),
            None => None,
        },
        None => None,
    };

    let backup_ids = if message.album_ids.is_empty() {
        vec![message.id]
    } else {
        message.album_ids.clone()
    };
    let ready = pipeline::ready(method, formatted.clone(), backup_ids);
    let target = Target { destination, backup: effects.backup_channel(), reply_to };
    let Ok(message_id) = deliver(effects, &ready, target).await else {
        return Outcome::Dropped(Drop::Failed);
    };
    let record = PostRecord::delivered(
        target,
        message_id,
        (message.source_channel, message.source_message),
        message.id,
        &formatted,
    );
    match effects.record(record).await {
        Ok(()) => Outcome::Posted { destination, message_id },
        Err(_) => Outcome::Dropped(Drop::Failed),
    }
}

/// A giveaway: forward it, post the source line under it and record both.
async fn post_giveaway<E: Effects>(
    effects: &E,
    message: &BackupMessage,
    source: Option<&SourceInfo>,
) -> Outcome {
    let Some(destination) = effects.giveaway_destination() else {
        return Outcome::Dropped(Drop::NoDestination);
    };
    let Some(source) = source else {
        return Outcome::Dropped(Drop::UnknownSource);
    };
    if effects.forward_giveaway(message.id, destination).await.is_err() {
        return Outcome::Dropped(Drop::Failed);
    }
    let link = post_link(source, message.source_message);
    let detail = giveaway::detail_text(
        &link,
        &giveaway::Source {
            display_name: &source.display_name,
            bias: source.bias.as_deref(),
            username: source.username.as_deref(),
            invite: source.invite.as_deref(),
            detail_id: source.detail_id,
        },
    );
    let Ok(detail_id) = effects.send_text(destination, &detail, None).await else {
        return Outcome::Dropped(Drop::Failed);
    };
    let record = PostRecord {
        destination,
        message_id: detail_id,
        source_channel_id: message.source_channel,
        source_message_id: message.source_message,
        backup_id: message.id,
        reply_id: None,
        message_text: detail,
    };
    match effects.record(record).await {
        Ok(()) => Outcome::Giveaway { destination },
        Err(_) => Outcome::Dropped(Drop::Failed),
    }
}

/// Public link to a source post: `t.me/<username>/<id>`, or the `/c/` form
/// with the internal channel id for channels without a username.
pub fn post_link(source: &SourceInfo, message_id: i32) -> String {
    if let Some(username) = &source.username {
        return format!("https://t.me/{username}/{message_id}");
    }
    let id = source.channel_id.abs();
    // Supergroups and channels are stored as -100…; links leave that prefix out.
    let internal = if id > 1_000_000_000_000 { id - 1_000_000_000_000 } else { id };
    format!("https://t.me/c/{internal}/{message_id}")
}

/// The first http(s) link in a text, without surrounding punctuation.
pub fn first_link(text: &str) -> Option<String> {
    text.split_whitespace()
        .find_map(|token| {
            let token = token.trim_start_matches(['(', '[', '<', '"', '\'', '«', '„']);
            (token.starts_with("http://") || token.starts_with("https://")).then(|| {
                token
                    .trim_end_matches(['.', ',', ')', ']', '>', '"', '\'', ';', ':', '»', '“'])
                    .to_string()
            })
        })
        .filter(|link| link.len() > "https://".len())
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;

    use super::*;

    #[derive(Default)]
    struct Fake {
        calls: Mutex<Vec<String>>,
        records: Mutex<Vec<PostRecord>>,
        source: Option<SourceInfo>,
        patterns: Vec<String>,
        footer: Option<String>,
        destinations: HashMap<String, i64>,
        duplicate: bool,
        existing: Option<Posted>,
        replied: Option<Replied>,
        answers: Vec<Option<(String, f64)>>,
        extension: Option<Extension>,
        extended: Option<Delivered>,
        extended_error: bool,
        giveaway_destination: Option<i64>,
        giveaway_posted: bool,
        fail_delivery: bool,
        translated: Option<String>,
        translate_error: bool,
        backup_channel: i64,
    }

    impl Deliverer for Fake {
        async fn send_text(&self, destination: i64, text: &str, reply_to: Option<i32>) -> Result<i32> {
            if self.fail_delivery {
                anyhow::bail!("telegram down");
            }
            self.calls
                .lock()
                .unwrap()
                .push(format!("text {destination} {text} reply={reply_to:?}"));
            Ok(300)
        }

        async fn forward(
            &self,
            destination: i64,
            backup: i64,
            ids: &[i32],
            reply_to: Option<i32>,
        ) -> Result<i32> {
            if self.fail_delivery {
                anyhow::bail!("telegram down");
            }
            self.calls
                .lock()
                .unwrap()
                .push(format!("forward {destination} from {backup} {ids:?} reply={reply_to:?}"));
            Ok(400)
        }

        async fn copy_media(
            &self,
            destination: i64,
            backup: i64,
            ids: &[i32],
            caption: &str,
            reply_to: Option<i32>,
        ) -> Result<i32> {
            if self.fail_delivery {
                anyhow::bail!("telegram down");
            }
            self.calls
                .lock()
                .unwrap()
                .push(format!("copy {destination} from {backup} {ids:?} caption-start reply={reply_to:?}"));
            let _ = caption;
            Ok(401)
        }
    }

    impl Effects for Fake {
        async fn source(&self, _channel: i64) -> Option<SourceInfo> {
            self.source.clone()
        }
        async fn patterns(&self, _channel: i64) -> Vec<String> {
            self.patterns.clone()
        }
        async fn footer(&self, _destination: i64) -> Option<String> {
            self.footer.clone()
        }
        async fn destinations(&self) -> HashMap<String, i64> {
            self.destinations.clone()
        }
        async fn is_duplicate(&self, _source: i64, _message: i32) -> bool {
            self.duplicate
        }
        async fn existing_post(&self, _source: i64, _message: i32) -> Option<Posted> {
            self.existing
                .as_ref()
                .map(|post| Posted { destination: post.destination, message_id: post.message_id })
        }
        async fn replied(&self, _backup: i32) -> Option<Replied> {
            self.replied.as_ref().map(|replied| Replied {
                backup: Posted {
                    destination: replied.backup.destination,
                    message_id: replied.backup.message_id,
                },
                destination: replied
                    .destination
                    .as_ref()
                    .map(|post| Posted { destination: post.destination, message_id: post.message_id }),
            })
        }
        async fn record(&self, post: PostRecord) -> Result<()> {
            self.records.lock().unwrap().push(post);
            Ok(())
        }
        fn backup_channel(&self) -> i64 {
            self.backup_channel
        }
        async fn translate(&self, text: &str) -> Result<String> {
            if self.translate_error {
                anyhow::bail!("all translation providers failed");
            }
            Ok(self.translated.clone().unwrap_or_else(|| text.to_string()))
        }
        async fn answers(&self, _text: &str, _source: i64) -> Vec<Option<(String, f64)>> {
            self.answers.clone()
        }
        async fn extension(&self, _source: i64) -> Option<Extension> {
            self.extension
        }
        async fn extended(
            &self,
            _message: &BackupMessage,
            _extension: Extension,
        ) -> Result<Option<Delivered>> {
            if self.extended_error {
                anyhow::bail!("fetch failed");
            }
            Ok(self.extended.as_ref().map(|delivered| Delivered {
                destination: delivered.destination,
                message_id: delivered.message_id,
                text: delivered.text.clone(),
            }))
        }
        fn giveaway_destination(&self) -> Option<i64> {
            self.giveaway_destination
        }
        async fn giveaway_posted(&self, _source: i64, _message: i32, _destination: i64) -> bool {
            self.giveaway_posted
        }
        async fn forward_giveaway(&self, backup: i32, destination: i64) -> Result<i32> {
            self.calls
                .lock()
                .unwrap()
                .push(format!("giveaway {backup} to {destination}"));
            Ok(500)
        }
    }

    fn source() -> SourceInfo {
        SourceInfo {
            channel_id: -1_001_240_262_412,
            display_name: "Example News".into(),
            destination: Some(5),
            is_active: true,
            is_spread: true,
            bias: Some("UA".into()),
            username: Some("example".into()),
            invite: None,
            detail_id: None,
        }
    }

    fn message() -> BackupMessage {
        BackupMessage {
            id: 10,
            is_forward: true,
            source_channel: -1_001_240_262_412,
            source_message: 7,
            text: "Drone strike on the depot near the front line".into(),
            is_caption: false,
            reply_to: None,
            album_ids: vec![],
            is_giveaway: false,
        }
    }

    fn fixture() -> Fake {
        Fake {
            source: Some(source()),
            destinations: HashMap::from([("ukraine".to_string(), 9)]),
            backup_channel: 42,
            ..Fake::default()
        }
    }

    fn calls(fake: &Fake) -> Vec<String> {
        fake.calls.lock().unwrap().clone()
    }

    #[tokio::test]
    async fn a_text_post_is_routed_formatted_and_recorded() {
        let mut fake = fixture();
        fake.answers = vec![Some(("ukraine".to_string(), 0.9))];
        let outcome = process(&fake, &message()).await;
        assert_eq!(outcome, Outcome::Posted { destination: 9, message_id: 300 });
        let calls = calls(&fake);
        assert_eq!(calls.len(), 1);
        assert!(calls[0].starts_with("text 9 Drone strike on the depot"), "{calls:?}");
        assert!(calls[0].contains("Quelle: <a href='https://t.me/example/7'>Example News 🇺🇦</a>"));
        let records = fake.records.lock().unwrap();
        assert_eq!(records.len(), 1);
        assert_eq!(records[0].destination, 9);
        assert_eq!(records[0].source_message_id, 7);
        assert_eq!(records[0].backup_id, 10);
    }

    #[tokio::test]
    async fn a_low_confidence_answer_keeps_the_source_destination() {
        let mut fake = fixture();
        fake.answers = vec![Some(("ukraine".to_string(), 0.2))];
        process(&fake, &message()).await;
        assert!(calls(&fake)[0].starts_with("text 5 "), "{:?}", calls(&fake));
    }

    #[tokio::test]
    async fn a_topic_channel_keeps_its_own_destination() {
        let mut fake = fixture();
        fake.source = Some(SourceInfo { destination: Some(9), ..source() });
        fake.destinations = HashMap::from([
            ("it is interesting".to_string(), 9),
            ("ukraine".to_string(), 7),
        ]);
        fake.answers = vec![Some(("ukraine".to_string(), 0.9))];
        process(&fake, &message()).await;
        assert!(calls(&fake)[0].starts_with("text 9 "), "{:?}", calls(&fake));
    }

    #[tokio::test]
    async fn a_media_post_is_copied_with_its_caption() {
        let fake = fixture();
        let message = BackupMessage {
            text: "A long caption about the front line".into(),
            is_caption: true,
            ..message()
        };
        process(&fake, &message).await;
        assert_eq!(calls(&fake), vec!["copy 5 from 42 [10] caption-start reply=None"]);
    }

    #[tokio::test]
    async fn an_album_is_copied_as_one_group() {
        let fake = fixture();
        let message = BackupMessage {
            text: "A long caption about the front line".into(),
            is_caption: true,
            album_ids: vec![12, 11],
            ..message()
        };
        process(&fake, &message).await;
        assert_eq!(calls(&fake), vec!["copy 5 from 42 [11, 12] caption-start reply=None"]);
    }

    #[tokio::test]
    async fn posts_are_translated_before_they_are_published() {
        let mut fake = fixture();
        fake.translated = Some("Drohnenangriff auf das Depot an der Front".into());
        process(&fake, &message()).await;
        let sent = calls(&fake);
        assert!(sent[0].starts_with("text 5 Drohnenangriff auf das Depot"), "{sent:?}");

        // When no provider can translate, the post is dropped, not published
        // in the source language.
        let mut fake = fixture();
        fake.translate_error = true;
        assert_eq!(process(&fake, &message()).await, Outcome::Dropped(Drop::TranslationFailed));
        assert!(calls(&fake).is_empty());
    }

    #[tokio::test]
    async fn a_giveaway_is_forwarded_and_its_source_line_posted() {
        let mut fake = fixture();
        fake.giveaway_destination = Some(8);
        let message = BackupMessage { is_giveaway: true, ..message() };
        let outcome = process(&fake, &message).await;
        assert_eq!(outcome, Outcome::Giveaway { destination: 8 });
        let calls = calls(&fake);
        assert_eq!(calls[0], "giveaway 10 to 8");
        assert!(calls[1].starts_with("text 8 Giveaway von: <a href='https://t.me/example/7'>Example News 🇺🇦</a>"), "{calls:?}");
        assert!(fake.records.lock().unwrap()[0].message_text.starts_with("Giveaway von:"));
    }

    #[tokio::test]
    async fn duplicates_and_inactive_sources_are_skipped() {
        let mut fake = fixture();
        fake.duplicate = true;
        assert_eq!(process(&fake, &message()).await, Outcome::Skipped(Skip::Duplicate));

        let mut fake = fixture();
        fake.source = Some(SourceInfo { is_active: false, ..source() });
        assert_eq!(process(&fake, &message()).await, Outcome::Skipped(Skip::SourceInactive));
        assert!(calls(&fake).is_empty());
    }

    #[tokio::test]
    async fn an_already_posted_message_is_skipped() {
        let mut fake = fixture();
        fake.existing = Some(Posted { destination: Some(5), message_id: 1 });
        assert_eq!(process(&fake, &message()).await, Outcome::Skipped(Skip::AlreadyPosted));
    }

    #[tokio::test]
    async fn a_post_without_a_destination_is_dropped() {
        let mut fake = fixture();
        fake.source = Some(SourceInfo { destination: None, ..source() });
        assert_eq!(process(&fake, &message()).await, Outcome::Dropped(Drop::NoDestination));
        assert!(calls(&fake).is_empty());
    }

    #[tokio::test]
    async fn a_failed_delivery_is_reported_and_not_recorded() {
        let mut fake = fixture();
        fake.fail_delivery = true;
        assert_eq!(process(&fake, &message()).await, Outcome::Dropped(Drop::Failed));
        assert!(fake.records.lock().unwrap().is_empty());
    }

    #[tokio::test]
    async fn replies_thread_only_to_the_same_destination() {
        let mut fake = fixture();
        fake.answers = vec![Some(("ukraine".to_string(), 0.9))];
        fake.replied = Some(Replied {
            backup: Posted { destination: None, message_id: 100 },
            destination: Some(Posted { destination: Some(9), message_id: 77 }),
        });
        let message = BackupMessage { reply_to: Some(99), ..message() };
        process(&fake, &message).await;
        assert!(calls(&fake)[0].contains("reply=Some(77)"), "{:?}", calls(&fake));

        let mut fake = fixture();
        fake.replied = Some(Replied {
            backup: Posted { destination: None, message_id: 100 },
            destination: Some(Posted { destination: Some(7), message_id: 77 }),
        });
        process(&fake, &message).await;
        assert!(calls(&fake)[0].contains("reply=None"), "{:?}", calls(&fake));
    }

    #[tokio::test]
    async fn promo_patterns_are_stripped_before_counting() {
        let mut fake = fixture();
        fake.patterns = vec!["Example News – always first".to_string()];
        let message = BackupMessage {
            text: "Drone strike on the depot near the front line\nExample News – always first".into(),
            ..message()
        };
        process(&fake, &message).await;
        let calls = calls(&fake);
        assert!(calls[0].contains("Drone strike on the depot"), "{calls:?}");
        assert!(!calls[0].contains("Example News – always first"), "{calls:?}");
        assert!(calls[0].contains("Quelle: <a href='https://t.me/example/7'>"), "{calls:?}");
    }

    #[tokio::test]
    async fn an_extension_records_its_first_post() {
        let mut fake = fixture();
        fake.extension = Some(Extension::Postillon);
        fake.extended = Some(Delivered { destination: 5, message_id: 600, text: "Article".into() });
        let outcome = process(&fake, &message()).await;
        assert_eq!(outcome, Outcome::Posted { destination: 5, message_id: 600 });
        assert_eq!(fake.records.lock().unwrap()[0].message_text, "Article");

        let mut fake = fixture();
        fake.extension = Some(Extension::Militarnyi);
        assert_eq!(process(&fake, &message()).await, Outcome::Dropped(Drop::NothingSent));

        let mut fake = fixture();
        fake.extension = Some(Extension::Militarnyi);
        fake.extended_error = true;
        assert_eq!(process(&fake, &message()).await, Outcome::Dropped(Drop::Failed));
    }

    #[test]
    fn post_links_use_the_username_or_the_internal_id() {
        assert_eq!(post_link(&source(), 7), "https://t.me/example/7");
        let private = SourceInfo { username: None, channel_id: -1_001_240_262_412, ..source() };
        assert_eq!(post_link(&private, 7), "https://t.me/c/1240262412/7");
    }

    #[test]
    fn the_first_link_is_found_without_surrounding_punctuation() {
        assert_eq!(
            first_link("Read (https://example.com/a).").as_deref(),
            Some("https://example.com/a")
        );
        assert_eq!(first_link("no link here"), None);
        assert_eq!(first_link("http://"), None);
    }
}
