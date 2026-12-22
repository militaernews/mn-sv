//! New posts in the account's active sources: forward them to the backup channel (albums in
//! one call so they stay grouped), record them in `posts` and count them. Also answers the
//! `/chats` admin command in the log group.

use std::sync::Arc;
use std::time::{Duration, Instant};

use anyhow::{anyhow, Result};
use grammers_client::media::Media;
use grammers_client::message::Message;
use grammers_client::sender::UpdatesConfiguration;
use grammers_client::session::updates::UpdatesLike;
use grammers_client::update::Update;
use grammers_client::update::MessageDeletion;
use grammers_client::session::types::PeerId;
use serde_json::json;
use tokio::sync::mpsc;

use crate::album::Part;
use crate::app::App;
use crate::db::{self, NewPost};
use crate::logic::{chats_caption, is_command};
use crate::processor_runtime::{Runtime, backup_message, run_one};
use crate::tg::retry_flood;
use crate::viz::Job;

const SYNC_STATE_EVERY: Duration = Duration::from_secs(30);
const SWEEP_EVERY: Duration = Duration::from_millis(500);
/// Longest flood wait a forward sleeps out before giving up.
const FORWARD_MAX_WAIT: u64 = 120;

/// Runs until the update stream cannot be started; read errors are retried.
pub async fn run(app: Arc<App>, updates: mpsc::Receiver<UpdatesLike>) -> Result<()> {
    let config = UpdatesConfiguration { catch_up: app.settings.catch_up };
    let mut stream =
        app.tg.client.stream_updates(updates, config).await.map_err(|e| anyhow!("starting the update stream: {e}"))?;
    let mut sync = tokio::time::interval(SYNC_STATE_EVERY);
    let mut sweep = tokio::time::interval(SWEEP_EVERY);
    // The processor delivers the posts the listener forwards to the backup
    // channel. Off by default: the Python processor must not run alongside.
    let runtime = app
        .settings
        .processor
        .then(|| Arc::new(Runtime::new(Arc::clone(&app))));
    if runtime.is_some() {
        tracing::info!("processor loop on: delivering backup posts");
    }
    tracing::info!(account = %app.account.name, sources = app.sources.read().await.len(), "listening for new posts");
    loop {
        tokio::select! {
            update = stream.next() => match update {
                Ok(Update::NewMessage(message)) => handle(&app, runtime.as_ref(), message.into_inner()).await,
                Ok(Update::MessageEdited(message)) => handle_edit(&app, message.into_inner()).await,
                Ok(Update::MessageDeleted(deletion)) => handle_delete(&app, &deletion).await,
                Ok(_) => {}
                Err(error) => {
                    tracing::warn!(error = %error, "update stream error, backing off");
                    tokio::time::sleep(Duration::from_secs(5)).await;
                }
            },
            _ = sync.tick() => {
                // Persisting the state lets `catch_up` replay posts missed during a restart.
                if let Err(error) = stream.sync_update_state().await {
                    tracing::warn!(error = %error, "saving the update state failed");
                }
            }
            _ = sweep.tick() => {
                let due = app.albums.lock().await.take_due(Instant::now());
                for album in due {
                    let app = Arc::clone(&app);
                    tokio::spawn(async move { forward(&app, album.chat_id, album.parts).await });
                }
                if let Some(runtime) = &runtime {
                    let due = app.backup_albums.lock().await.take_due(Instant::now());
                    for message in due {
                        let runtime = Arc::clone(runtime);
                        tokio::spawn(async move { run_one(&runtime, &message).await });
                    }
                }
            }
        }
    }
}

fn now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs() as i64)
        .unwrap_or(0)
}

/// An edited post: keep the text it had, then store the new one.
async fn handle_edit(app: &Arc<App>, message: Message) {
    let Some(chat_id) = message.peer_id().bot_api_dialog_id() else { return };
    if !app.sources.read().await.contains(&chat_id) {
        return;
    }
    let message_id = i64::from(message.id());
    let text = message.text();
    match db::post_text(&app.db, chat_id, message_id).await {
        Ok(Some(previous)) if previous != text => {
            let at = now();
            if let Err(error) =
                db::record_post_event(&app.db, chat_id, message_id, "edit", Some(&previous), at).await
            {
                tracing::warn!(error = %error, "recording a post edit failed");
                return;
            }
            match db::store_edited_text(&app.db, chat_id, message_id, &text).await {
                Ok(()) => tracing::info!(channel = chat_id, post = message_id, "post edited"),
                Err(error) => tracing::warn!(error = %error, "storing an edited text failed"),
            }
        }
        Ok(_) => {}
        Err(error) => tracing::warn!(error = %error, "reading a post for its edit failed"),
    }
}

/// A deleted post: keep the content captured before it went.
async fn handle_delete(app: &Arc<App>, deletion: &MessageDeletion) {
    let Some(raw) = deletion.channel_id() else { return };
    let Some(chat_id) = PeerId::channel(raw).and_then(PeerId::bot_api_dialog_id) else { return };
    if !app.sources.read().await.contains(&chat_id) {
        return;
    }
    let at = now();
    for id in deletion.messages() {
        let message_id = i64::from(*id);
        let text = db::post_text(&app.db, chat_id, message_id).await.ok().flatten();
        match db::record_post_event(&app.db, chat_id, message_id, "delete", text.as_deref(), at).await {
            Ok(()) => tracing::info!(channel = chat_id, post = message_id, "post deleted"),
            Err(error) => tracing::warn!(error = %error, "recording a post deletion failed"),
        }
    }
}

async fn handle(app: &Arc<App>, runtime: Option<&Arc<Runtime>>, message: Message) {
    let Some(chat_id) = message.peer_id().bot_api_dialog_id() else { return };
    if chat_id == app.settings.log_group {
        admin_command(app, &message).await;
        return;
    }
    if chat_id == app.settings.backup_channel {
        // Our own forwarded posts come back here: hand them to the processor,
        // which delivers them to their destinations.
        if let Some(runtime) = runtime
            && message.outgoing()
            && message.action().is_none()
            && let Some(backup) = backup_message(&message)
        {
            match message.grouped_id() {
                Some(grouped) => {
                    app.backup_albums.lock().await.push(grouped, backup, Instant::now());
                }
                None => {
                    let runtime = Arc::clone(runtime);
                    tokio::spawn(async move { run_one(&runtime, &backup).await });
                }
            }
        }
        return;
    }
    if message.outgoing() || message.forward_header().is_some() || message.action().is_some() {
        return;
    }
    if !app.sources.read().await.contains(&chat_id) {
        return;
    }
    let media = message.media();
    // Stickers carry no text and nothing to search: they are not forwarded or counted.
    if is_sticker(media.as_ref()) {
        tracing::trace!(chat_id, message_id = message.id(), "sticker ignored");
        return;
    }
    let text = message.text();
    let viz = app.viz.as_ref().and_then(|viz| {
        viz.pick(media, message.date().as_second(), crate::viz::channel_username(message.peer()))
    });
    let part = Part {
        chat_id,
        message_id: message.id(),
        reply_to: message.reply_to_message_id(),
        text: (!text.is_empty()).then(|| text.to_string()),
        viz,
    };
    if let Some(grouped_id) = message.grouped_id() {
        app.albums.lock().await.push(grouped_id, part, Instant::now());
        return;
    }
    let app = Arc::clone(app);
    tokio::spawn(async move { forward(&app, chat_id, vec![part]).await });
}

/// Forwards a post (one part, or every part of an album) to the backup channel in one call and
/// records each part. Parts recorded before (e.g. replayed after a restart) are skipped.
async fn forward(app: &App, chat_id: i64, parts: Vec<Part>) {
    if let Err(error) = try_forward(app, chat_id, parts).await {
        app.report(&format!("forwarding a post of {chat_id}"), &error).await;
    }
}

async fn try_forward(app: &App, chat_id: i64, parts: Vec<Part>) -> Result<()> {
    // One lookup for every part and reply target instead of one query per id.
    let mut wanted: Vec<i32> = parts.iter().map(|part| part.message_id).collect();
    wanted.extend(parts.iter().filter_map(|part| part.reply_to));
    wanted.sort_unstable();
    wanted.dedup();
    let recorded = db::backup_ids(&app.db, chat_id, &wanted).await?;
    let fresh: Vec<Part> = parts.into_iter().filter(|part| !recorded.contains_key(&part.message_id)).collect();
    if fresh.is_empty() {
        return Ok(());
    }
    let backup = app
        .tg
        .peer_ref(app.settings.backup_channel)
        .await
        .ok_or_else(|| anyhow!("backup channel {} is not in the account's dialogs", app.settings.backup_channel))?;
    let source = app.tg.peer_ref(chat_id).await.ok_or_else(|| anyhow!("source {chat_id} has no access hash"))?;
    let ids: Vec<i32> = fresh.iter().map(|part| part.message_id).collect();
    let forwarded = retry_flood("forward", FORWARD_MAX_WAIT, || app.tg.client.forward_messages(backup, &ids, source)).await?;
    let mut new_posts = Vec::with_capacity(fresh.len());
    for (part, copy) in fresh.iter().zip(forwarded) {
        let Some(copy) = copy else {
            tracing::warn!(chat_id, message_id = part.message_id, "Telegram did not forward this part");
            continue;
        };
        let reply_id = part.reply_to.and_then(|reply| recorded.get(&reply).copied());
        new_posts.push(NewPost { chat_id, message_id: part.message_id, backup_id: copy.id(), reply_id, text: part.text.as_deref() });
        if let (Some(viz), Some(pending)) = (&app.viz, &part.viz) {
            viz.offer(Job {
                chat_id,
                username: pending.username.clone(),
                message_id: part.message_id,
                posted_at: pending.posted_at,
                caption: part.text.clone(),
                backup: Some((app.settings.backup_channel, copy.id())),
                kind: pending.kind,
                media: pending.media.clone(),
            });
        }
    }
    db::record_posts(&app.db, &new_posts).await?;
    let recorded = new_posts.len();
    tracing::info!(chat_id, ids = ?ids, recorded, "forwarded to backup");
    if recorded > 0 {
        // An album is one post.
        if let Err(error) = db::count_post(&app.db, app.account.api_id).await {
            tracing::debug!(error = %error, "count_post failed");
        }
    }
    Ok(())
}

async fn admin_command(app: &Arc<App>, message: &Message) {
    let me = app.me_username.read().await.clone();
    if !is_command(message.text(), "chats", me.as_deref()) {
        return;
    }
    let sender = message.sender_id().and_then(|id| id.bot_api_dialog_id());
    if !sender.is_some_and(|id| app.settings.admins.contains(&id)) {
        return;
    }
    let app = Arc::clone(app);
    let reply_to = message.id();
    tokio::spawn(async move {
        if let Err(error) = dump_chats(&app, reply_to).await {
            app.report("/chats", &error).await;
        }
    });
}

/// Every chat the account is in, annotated with its Newsmix source config, as a JSON file.
async fn dump_chats(app: &App, reply_to: i32) -> Result<()> {
    let (user_id, _, premium) = app.tg.me().await?;
    let entries = app.tg.dialogs().await?;
    let flags = db::source_flags(&app.db).await?;
    let mut sources = 0;
    let mut active = 0;
    let dump: Vec<serde_json::Value> = entries
        .iter()
        .map(|entry| {
            let mut value = entry.to_json();
            if let Some((is_active, spread, destination)) = flags.get(&entry.id) {
                sources += 1;
                active += usize::from(*is_active);
                value["source"] = json!({"active": is_active, "spread": spread, "destination": destination});
            }
            value
        })
        .collect();
    let caption = chats_caption(&app.account.name, user_id, &entries, premium, sources, active);
    let name = format!("chats_{}_{}.json", app.account.name, chrono::Utc::now().format("%Y-%m-%d_%H%M"));
    let bytes = serde_json::to_vec_pretty(&dump)?;
    let group = app.tg.peer_ref(app.settings.log_group).await.ok_or_else(|| anyhow!("log group not found"))?;
    app.tg.send_document(group, &name, bytes, &caption, reply_to).await
}

/// Whether a message's media is a sticker. Stickers are ignored: they carry no
/// text and nothing the feeds or the media search can use.
fn is_sticker(media: Option<&Media>) -> bool {
    matches!(media, Some(Media::Sticker(_)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use grammers_client::tl;

    #[test]
    fn stickers_are_ignored_but_other_media_is_not() {
        let document = tl::types::Document {
            id: 1,
            access_hash: 2,
            file_reference: Vec::new(),
            date: 0,
            mime_type: "image/webp".into(),
            size: 10,
            thumbs: None,
            video_thumbs: None,
            dc_id: 2,
            attributes: vec![tl::enums::DocumentAttribute::Sticker(tl::types::DocumentAttributeSticker {
                mask: false,
                alt: "🙂".into(),
                stickerset: tl::enums::InputStickerSet::Empty,
                mask_coords: None,
            })],
        };
        let raw = tl::enums::MessageMedia::Document(tl::types::MessageMediaDocument {
            nopremium: false,
            spoiler: false,
            video: false,
            round: false,
            voice: false,
            document: Some(tl::enums::Document::Document(document)),
            alt_documents: None,
            video_cover: None,
            video_timestamp: None,
            ttl_seconds: None,
        });
        let sticker = Media::from_raw(raw).expect("sticker media");
        assert!(is_sticker(Some(&sticker)));

        let raw = tl::enums::MessageMedia::Photo(tl::types::MessageMediaPhoto {
            spoiler: false,
            live_photo: false,
            photo: None,
            ttl_seconds: None,
            video: None,
        });
        let photo = Media::from_raw(raw).expect("photo media");
        assert!(!is_sticker(Some(&photo)));
        assert!(!is_sticker(None));
    }
}
