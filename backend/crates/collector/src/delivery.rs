//! Posting a prepared post to its destination, ported from the Python
//! processor: text goes as a formatted message, media and albums are copied
//! from the backup channel with the formatted (translated) caption —
//! forwarding would keep the source-language caption — threading the reply
//! when it points at a post that landed on the same destination.
//!
//! The Telegram side lives behind [`Deliverer`], so the orchestration is
//! tested with a recording fake.

use std::future::Future;

use anyhow::Result;

/// A post ready to be delivered.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Ready {
    /// Formatted text.
    Text(String),
    /// One media message, as backup-channel message ids, with its formatted caption.
    Media(Vec<i32>, String),
    /// An album, as backup-channel message ids (order does not matter), with its formatted caption.
    Album(Vec<i32>, String),
}

/// Where a post goes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Target {
    pub destination: i64,
    pub backup: i64,
    pub reply_to: Option<i32>,
}

/// The Telegram operations posting needs.
pub trait Deliverer {
    fn send_text(
        &self,
        destination: i64,
        text: &str,
        reply_to: Option<i32>,
    ) -> impl Future<Output = Result<i32>>;

    fn forward(
        &self,
        destination: i64,
        backup: i64,
        ids: &[i32],
        reply_to: Option<i32>,
    ) -> impl Future<Output = Result<i32>>;

    /// Copy backup media (one message or an album) to the destination with a
    /// new caption; the caption lands on the first part.
    fn copy_media(
        &self,
        destination: i64,
        backup: i64,
        ids: &[i32],
        caption: &str,
        reply_to: Option<i32>,
    ) -> impl Future<Output = Result<i32>>;
}

/// Deliver one prepared post and return the destination message id. Album
/// parts are sorted so the group keeps its order in the destination.
pub async fn deliver<D: Deliverer>(deliverer: &D, ready: &Ready, target: Target) -> Result<i32> {
    match ready {
        Ready::Text(text) => deliverer.send_text(target.destination, text, target.reply_to).await,
        Ready::Media(ids, caption) => {
            deliverer
                .copy_media(target.destination, target.backup, ids, caption, target.reply_to)
                .await
        }
        Ready::Album(ids, caption) => {
            let mut ids = ids.clone();
            ids.sort_unstable();
            deliverer
                .copy_media(target.destination, target.backup, &ids, caption, target.reply_to)
                .await
        }
    }
}

/// The real Deliverer over the collector's Telegram client.
pub struct TgDeliverer<'a> {
    pub tg: &'a crate::tg::Tg,
}

impl TgDeliverer<'_> {
    async fn peer(&self, channel: i64) -> Result<grammers_client::session::types::PeerRef> {
        self.tg
            .peer_ref(channel)
            .await
            .ok_or_else(|| anyhow::anyhow!("channel {channel} is not in the account's dialogs"))
    }
}

impl Deliverer for TgDeliverer<'_> {
    async fn send_text(&self, destination: i64, text: &str, reply_to: Option<i32>) -> Result<i32> {
        let peer = self.peer(destination).await?;
        // The text is our own formatted HTML: bold and anchors stay intact.
        let message = grammers_client::message::InputMessage::new()
            .html(text)
            .reply_to(reply_to)
            .link_preview(false);
        let sent = crate::tg::retry_flood("post text", 60, || {
            self.tg.client.send_message(peer, message.clone())
        })
        .await?;
        Ok(sent.id())
    }

    async fn forward(
        &self,
        destination: i64,
        backup: i64,
        ids: &[i32],
        _reply_to: Option<i32>,
    ) -> Result<i32> {
        let to = self.peer(destination).await?;
        let from = self.peer(backup).await?;
        // Telegram's forward call has no reply parameter; albums stay grouped
        // because all their parts go in one call.
        let copies = crate::tg::retry_flood("post forward", 60, || {
            self.tg.client.forward_messages(to, ids, from)
        })
        .await?;
        copies
            .into_iter()
            .flatten()
            .next()
            .map(|message| message.id())
            .ok_or_else(|| anyhow::anyhow!("Telegram forwarded nothing"))
    }

    async fn copy_media(
        &self,
        destination: i64,
        backup: i64,
        ids: &[i32],
        caption: &str,
        reply_to: Option<i32>,
    ) -> Result<i32> {
        // One flood-retry around the whole fetch-and-copy: the media objects
        // are rebuilt from the freshly fetched backup messages on a retry.
        for attempt in 0..2 {
            match self.try_copy(destination, backup, ids, caption, reply_to).await {
                Ok(message_id) => return Ok(message_id),
                Err(error) => {
                    if attempt == 0
                        && let Some(seconds) = crate::tg::flood_wait_of(&error)
                    {
                        tracing::info!(seconds, "flood wait copying media, retrying once");
                        tokio::time::sleep(std::time::Duration::from_secs(seconds + 5)).await;
                        continue;
                    }
                    // The media cannot be copied with a new caption (deleted
                    // backup part, unsupported media kind): forward the
                    // original rather than lose the post, and say so.
                    tracing::warn!(%error, destination, ids = ?ids, "copying media with caption failed, forwarding original");
                    return self.forward(destination, backup, ids, reply_to).await;
                }
            }
        }
        unreachable!("the loop returns on every path")
    }
}

impl TgDeliverer<'_> {
    /// Fetch the backup messages and send their media to the destination with
    /// `caption` on the first part. Albums go in one `send_album` call so
    /// Telegram keeps them grouped.
    async fn try_copy(
        &self,
        destination: i64,
        backup: i64,
        ids: &[i32],
        caption: &str,
        reply_to: Option<i32>,
    ) -> Result<i32> {
        use grammers_client::media::InputMedia;

        let to = self.peer(destination).await?;
        let from = self.peer(backup).await?;
        let fetched = self.tg.client.get_messages_by_id(from, ids).await?;
        let mut medias: Vec<InputMedia> = Vec::with_capacity(ids.len());
        for (index, message) in fetched.iter().enumerate() {
            let message = message
                .as_ref()
                .ok_or_else(|| anyhow::anyhow!("backup message {} not found", ids[index]))?;
            let media = message
                .media()
                .ok_or_else(|| anyhow::anyhow!("backup message {} has no media", ids[index]))?;
            let mut item = InputMedia::new().copy_media(&media);
            if index == 0 {
                item = item.html(caption).reply_to(reply_to);
            }
            medias.push(item);
        }
        if medias.is_empty() {
            anyhow::bail!("nothing to copy");
        }
        let sent = self.tg.client.send_album(to, medias).await?;
        sent.into_iter()
            .flatten()
            .next()
            .map(|message| message.id())
            .ok_or_else(|| anyhow::anyhow!("Telegram copied nothing"))
    }
}

/// The stored row after a post was delivered, as the Python `Post`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PostRecord {
    pub destination: i64,
    pub message_id: i32,
    pub source_channel_id: i64,
    pub source_message_id: i32,
    pub backup_id: i32,
    pub reply_id: Option<i32>,
    pub message_text: String,
}

impl PostRecord {
    /// The record for a delivered post: where it went, which source post it
    /// came from, the backup copy and the formatted text.
    pub fn delivered(
        target: Target,
        message_id: i32,
        source: (i64, i32),
        backup_id: i32,
        text: &str,
    ) -> Self {
        Self {
            destination: target.destination,
            message_id,
            source_channel_id: source.0,
            source_message_id: source.1,
            backup_id,
            reply_id: target.reply_to,
            message_text: text.to_string(),
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;

    use super::*;

    #[derive(Default)]
    struct Recorder {
        calls: Mutex<Vec<String>>,
    }

    impl Deliverer for Recorder {
        async fn send_text(&self, destination: i64, text: &str, reply_to: Option<i32>) -> Result<i32> {
            self.calls
                .lock()
                .unwrap()
                .push(format!("text {destination} {text} reply={reply_to:?}"));
            Ok(100)
        }

        async fn forward(
            &self,
            destination: i64,
            backup: i64,
            ids: &[i32],
            reply_to: Option<i32>,
        ) -> Result<i32> {
            self.calls
                .lock()
                .unwrap()
                .push(format!("forward {destination} from {backup} {ids:?} reply={reply_to:?}"));
            Ok(200)
        }

        async fn copy_media(
            &self,
            destination: i64,
            backup: i64,
            ids: &[i32],
            caption: &str,
            reply_to: Option<i32>,
        ) -> Result<i32> {
            self.calls
                .lock()
                .unwrap()
                .push(format!("copy {destination} from {backup} {ids:?} caption={caption} reply={reply_to:?}"));
            Ok(201)
        }
    }

    #[tokio::test]
    async fn text_is_sent_and_media_is_copied_with_caption() {
        let rec = Recorder::default();
        let target = Target { destination: 7, backup: 9, reply_to: Some(3) };
        assert_eq!(deliver(&rec, &Ready::Text("hello".into()), target).await.unwrap(), 100);
        assert_eq!(deliver(&rec, &Ready::Media(vec![11], "caption".into()), target).await.unwrap(), 201);
        let calls = rec.calls.lock().unwrap().clone();
        assert_eq!(
            calls,
            vec!["text 7 hello reply=Some(3)", "copy 7 from 9 [11] caption=caption reply=Some(3)"]
        );
    }

    #[tokio::test]
    async fn albums_are_copied_as_one_sorted_group() {
        let rec = Recorder::default();
        let target = Target { destination: 7, backup: 9, reply_to: None };
        deliver(&rec, &Ready::Album(vec![13, 11, 12], "album caption".into()), target).await.unwrap();
        let calls = rec.calls.lock().unwrap().clone();
        assert_eq!(calls, vec!["copy 7 from 9 [11, 12, 13] caption=album caption reply=None"]);
    }

    #[test]
    fn a_delivered_post_maps_to_its_record() {
        let target = Target { destination: 5, backup: 9, reply_to: Some(3) };
        let record = PostRecord::delivered(target, 70, (-100, 12), 9, "text");
        assert_eq!(
            record,
            PostRecord {
                destination: 5,
                message_id: 70,
                source_channel_id: -100,
                source_message_id: 12,
                backup_id: 9,
                reply_id: Some(3),
                message_text: "text".into()
            }
        );
    }
}
