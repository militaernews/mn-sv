//! Telegram access: connection, flood-wait handling, dialogs, history and peer lookups.

use std::collections::HashMap;
use std::future::Future;
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;

use anyhow::{anyhow, Context, Result};
use grammers_client::message::InputMessage;
use grammers_client::peer::Peer;
use grammers_client::sender::{ConnectionParams, InvocationError};
use grammers_client::session::types::{PeerId, PeerRef};
use grammers_client::session::updates::UpdatesLike;
use grammers_client::session::Session;
use grammers_client::{tl, Client, SenderPool};
use grammers_session::storages::SqliteSession;
use tokio::sync::{mpsc, Mutex, RwLock};

use crate::logic::{invite_hashes, media_kind_in, ChatEntry, ChatKind, HistoryItem, Rich, Style};

/// Updates buffered while the listener is busy forwarding.
const UPDATE_QUEUE: usize = 10_000;
/// Telegram returns history in pages of this size.
pub const PAGE: usize = 100;

pub struct Tg {
    pub client: Client,
    pub session: Arc<SqliteSession>,
    /// Bot API id -> reference with access hash, from the account's dialogs.
    peers: RwLock<HashMap<i64, PeerRef>>,
    /// Lower-cased username -> reference, so public channels are resolved only once.
    usernames: Mutex<HashMap<String, PeerRef>>,
}

/// Opens (or creates) the session file and starts the MTProto sender pool.
pub async fn connect(api_id: i32, session_path: &Path) -> Result<(Arc<Tg>, mpsc::Receiver<UpdatesLike>)> {
    if let Some(parent) = session_path.parent().filter(|p| !p.as_os_str().is_empty()) {
        std::fs::create_dir_all(parent).with_context(|| format!("creating {}", parent.display()))?;
    }
    let session = Arc::new(
        SqliteSession::open(session_path)
            .await
            .map_err(|e| anyhow!("opening Telegram session {}: {e}", session_path.display()))?,
    );
    let params = ConnectionParams {
        updates_channel_capacity: UPDATE_QUEUE.try_into().expect("non-zero capacity"),
        ..Default::default()
    };
    let SenderPool { runner, updates, handle } = SenderPool::with_configuration(Arc::clone(&session), api_id, params);
    let client = Client::new(handle);
    tokio::spawn(runner.run());
    let tg = Tg { client, session, peers: RwLock::new(HashMap::new()), usernames: Mutex::new(HashMap::new()) };
    Ok((Arc::new(tg), updates))
}

/// Seconds Telegram asks to wait, for FLOOD_WAIT, FLOOD_PREMIUM_WAIT and SLOWMODE_WAIT errors.
pub fn flood_wait(error: &InvocationError) -> Option<u64> {
    match error {
        InvocationError::Rpc(rpc) if rpc.code == 420 || rpc.name.ends_with("_WAIT") => {
            Some(u64::from(rpc.value.unwrap_or(30)))
        }
        _ => None,
    }
}

/// Like [`flood_wait`] for any error that wraps an [`InvocationError`].
pub fn flood_wait_of(error: &anyhow::Error) -> Option<u64> {
    error.chain().find_map(|cause| cause.downcast_ref::<InvocationError>()).and_then(flood_wait)
}

/// Runs `call`; on a flood wait of at most `max_wait` seconds, sleeps it out and retries once.
pub async fn retry_flood<T, F, Fut>(what: &str, max_wait: u64, mut call: F) -> Result<T, InvocationError>
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Result<T, InvocationError>>,
{
    match call().await {
        Err(error) => match flood_wait(&error) {
            Some(seconds) if seconds <= max_wait => {
                tracing::info!(what, seconds, "flood wait, retrying once");
                tokio::time::sleep(Duration::from_secs(seconds + 5)).await;
                call().await
            }
            _ => Err(error),
        },
        ok => ok,
    }
}

fn channel_username(channel: &tl::types::Channel) -> Option<String> {
    channel.username.clone().or_else(|| {
        channel.usernames.as_ref().and_then(|names| {
            names.iter().find_map(|tl::enums::Username::Username(u)| u.active.then(|| u.username.clone()))
        })
    })
}

fn channel_entry(id: i64, channel: &tl::types::Channel) -> ChatEntry {
    ChatEntry {
        id,
        kind: if channel.broadcast { ChatKind::Channel } else { ChatKind::Supergroup },
        title: Some(channel.title.clone()),
        username: channel_username(channel),
        members: channel.participants_count,
        creator: channel.creator,
        admin: channel.creator || channel.admin_rights.is_some(),
        left: channel.left,
    }
}

/// The dialog-dump entry of a peer.
pub fn peer_entry(id: i64, peer: &Peer) -> ChatEntry {
    match peer {
        Peer::User(user) => ChatEntry {
            title: Some(user.full_name()).filter(|name| !name.is_empty()),
            username: user.username().map(str::to_string),
            ..ChatEntry::new(id, if user.is_bot() { ChatKind::Bot } else { ChatKind::Private })
        },
        Peer::Channel(channel) => channel_entry(id, &channel.raw),
        Peer::Group(group) => match &group.raw {
            tl::enums::Chat::Channel(channel) => channel_entry(id, channel),
            tl::enums::Chat::Chat(chat) => ChatEntry {
                title: Some(chat.title.clone()),
                members: Some(chat.participants_count),
                creator: chat.creator,
                admin: chat.creator || chat.admin_rights.is_some(),
                left: chat.left,
                ..ChatEntry::new(id, ChatKind::Group)
            },
            _ => ChatEntry { title: group.title().map(str::to_string), ..ChatEntry::new(id, ChatKind::Unavailable) },
        },
        Peer::Community(_) => ChatEntry { title: peer.name().map(str::to_string), ..ChatEntry::new(id, ChatKind::Unavailable) },
    }
}

/// Bot API id of a peer of a raw `Peer`.
pub(crate) fn raw_peer_id(peer: &tl::enums::Peer) -> Option<i64> {
    PeerId::from(peer.clone()).bot_api_dialog_id()
}

/// Id of a raw history message, including empty ones `history_item` drops.
pub fn raw_message_id(message: &tl::enums::Message) -> Option<i32> {
    match message {
        tl::enums::Message::Empty(m) => Some(m.id),
        tl::enums::Message::Service(m) => Some(m.id),
        tl::enums::Message::Message(m) => Some(m.id),
    }
}

/// Converts one raw history message. `None` for empty messages.
pub fn history_item(message: &tl::enums::Message) -> Option<HistoryItem> {
    match message {
        tl::enums::Message::Empty(_) => None,
        tl::enums::Message::Service(service) => {
            Some(HistoryItem { id: service.id, date: i64::from(service.date), service: true, ..Default::default() })
        }
        tl::enums::Message::Message(m) => {
            let header = m.fwd_from.as_ref().map(|tl::enums::MessageFwdHeader::Header(h)| h);
            let forward_from = header
                .and_then(|h| h.from_id.as_ref())
                .filter(|peer| matches!(peer, tl::enums::Peer::Channel(_)))
                .and_then(raw_peer_id);
            let mut invites = invite_hashes(&m.message);
            for entity in m.entities.iter().flatten() {
                if let tl::enums::MessageEntity::TextUrl(link) = entity {
                    invites.extend(invite_hashes(&link.url));
                }
            }
            let reactions = m.reactions.as_ref().map(|tl::enums::MessageReactions::Reactions(r)| {
                r.results.iter().map(|tl::enums::ReactionCount::Count(c)| i64::from(c.count)).sum()
            });
            // Photos are images, animations (GIFs) their own kind, the rest by mime type.
            let (photo, animated, mime) = match m.media.as_ref() {
                Some(tl::enums::MessageMedia::Photo(_)) => (true, false, None),
                Some(tl::enums::MessageMedia::Document(media)) => {
                    let doc = match media.document.as_ref() {
                        Some(tl::enums::Document::Document(doc)) => Some(doc),
                        _ => None,
                    };
                    let animated = doc
                        .map(|doc| doc.attributes.iter().any(|attr| matches!(attr, tl::enums::DocumentAttribute::Animated)))
                        .unwrap_or(false);
                    (false, animated, doc.map(|doc| doc.mime_type.as_str()))
                }
                _ => (false, false, None),
            };
            Some(HistoryItem {
                id: m.id,
                date: i64::from(m.date),
                service: false,
                grouped_id: m.grouped_id,
                forwarded: header.is_some(),
                forward_from,
                text: m.message.clone(),
                views: m.views,
                forwards: m.forwards,
                reactions,
                invites,
                media: media_kind_in(photo, false, mime, animated),
            })
        }
    }
}

/// Username and title of the channels in a response, by Bot API id.
pub type ChatInfo = HashMap<i64, (Option<String>, Option<String>)>;

fn chat_info(chats: &[tl::enums::Chat], info: &mut ChatInfo) {
    for chat in chats {
        if let tl::enums::Chat::Channel(channel) = chat
            && let Some(id) = PeerId::channel(channel.id).and_then(PeerId::bot_api_dialog_id)
        {
            info.insert(id, (channel_username(channel), Some(channel.title.clone())));
        }
    }
}

/// History read newest first.
pub struct History {
    pub items: Vec<HistoryItem>,
    pub chats: ChatInfo,
    /// Whether the start of the channel was reached.
    pub exhausted: bool,
}

/// Profile of a channel from `channels.getFullChannel`.
pub struct FullChannel {
    pub title: Option<String>,
    pub username: Option<String>,
    pub about: Option<String>,
    pub subscribers: Option<i32>,
    pub verified: bool,
    pub scam: bool,
    pub fake: bool,
    /// The channel's own invite link, when the account may see it.
    pub invite_link: Option<String>,
}

impl InvitePreview {
    /// Whether the link leads to the source: a member sees the chat itself, anyone else a
    /// preview with the same title.
    pub fn leads_to(&self, source_id: i64, title: Option<&str>) -> bool {
        match self {
            Self::Member(id) => *id == source_id,
            Self::Title(found) => title == Some(found.as_str()),
        }
    }
}

/// What opening an invite link shows.
#[derive(Debug, PartialEq, Eq)]
pub enum InvitePreview {
    /// The account is a member: the chat's Bot API id.
    Member(i64),
    /// A preview with the chat's title.
    Title(String),
}

impl Tg {
    /// All dialogs of the account. Refreshes the peer index (and the session's peer cache, which
    /// the update stream needs to fill gaps).
    pub async fn dialogs(&self) -> Result<Vec<ChatEntry>> {
        let mut entries = Vec::new();
        let mut index = HashMap::new();
        let mut iter = self.client.iter_dialogs();
        loop {
            let next = match iter.next().await {
                Ok(next) => next,
                Err(error) => match flood_wait(&error) {
                    Some(seconds) if seconds <= 300 => {
                        tokio::time::sleep(Duration::from_secs(seconds + 5)).await;
                        iter.next().await?
                    }
                    _ => return Err(error.into()),
                },
            };
            let Some(dialog) = next else { break };
            let Some(id) = dialog.peer_id().bot_api_dialog_id() else { continue };
            index.insert(id, dialog.peer_ref());
            entries.push(peer_entry(id, dialog.peer()));
        }
        *self.peers.write().await = index;
        Ok(entries)
    }

    /// A reference to a chat by Bot API id: from the dialogs, else from the session's cache.
    pub async fn peer_ref(&self, id: i64) -> Option<PeerRef> {
        if let Some(peer) = self.peers.read().await.get(&id) {
            return Some(*peer);
        }
        let peer_id = PeerId::from_bot_api_dialog_id(id)?;
        self.session.peer_ref(peer_id).await.ok().flatten()
    }

    /// Resolves a public username once (those lookups are rate limited hard).
    pub async fn resolve(&self, username: &str) -> Result<Option<PeerRef>> {
        let key = username.trim_start_matches('@').to_lowercase();
        if let Some(peer) = self.usernames.lock().await.get(&key) {
            return Ok(Some(*peer));
        }
        let Some(peer) = retry_flood("resolve username", 300, || self.client.resolve_username(&key)).await? else {
            return Ok(None);
        };
        let Some(reference) = peer.to_ref().await.map_err(|e| anyhow!("no reference for @{key}: {e}"))? else {
            return Ok(None);
        };
        self.usernames.lock().await.insert(key, reference);
        Ok(Some(reference))
    }

    /// Reads history newest first, starting below `offset_id` (0 = newest), page by page.
    /// Stops after `limit` messages or at the first message for which `stop` is true
    /// (that message is included). Sleeps `pause` after every page.
    pub async fn history(
        &self,
        peer: PeerRef,
        offset_id: i32,
        limit: usize,
        pause: Duration,
        stop: impl Fn(&HistoryItem) -> bool,
    ) -> Result<History> {
        let mut history = History { items: Vec::new(), chats: HashMap::new(), exhausted: false };
        let mut offset = offset_id;
        while history.items.len() < limit {
            let want = (limit - history.items.len()).min(PAGE) as i32;
            let request = tl::functions::messages::GetHistory {
                peer: peer.into(),
                offset_id: offset,
                offset_date: 0,
                add_offset: 0,
                limit: want,
                max_id: 0,
                min_id: 0,
                hash: 0,
            };
            let response = retry_flood("history", 300, || self.client.invoke(&request)).await?;
            let (messages, chats) = match response {
                tl::enums::messages::Messages::Messages(m) => (m.messages, m.chats),
                tl::enums::messages::Messages::Slice(m) => (m.messages, m.chats),
                tl::enums::messages::Messages::ChannelMessages(m) => (m.messages, m.chats),
                tl::enums::messages::Messages::NotModified(_) => (Vec::new(), Vec::new()),
            };
            chat_info(&chats, &mut history.chats);
            let count = messages.len();
            for message in &messages {
                // Advance past every raw message, including empty ones, or a page of
                // only empty (deleted) messages would be refetched forever.
                offset = raw_message_id(message).unwrap_or(offset);
                let Some(item) = history_item(message) else { continue };
                let done = stop(&item);
                history.items.push(item);
                if done {
                    return Ok(history);
                }
            }
            if count < want as usize || count == 0 {
                history.exhausted = true;
                break;
            }
            tokio::time::sleep(pause).await;
        }
        Ok(history)
    }

    pub async fn full_channel(&self, peer: PeerRef) -> Result<FullChannel> {
        let request = tl::functions::channels::GetFullChannel { channel: peer.into() };
        let tl::enums::messages::ChatFull::Full(full) =
            retry_flood("full channel", 300, || self.client.invoke(&request)).await?;
        let exported = |invite: Option<tl::enums::ExportedChatInvite>| match invite {
            Some(tl::enums::ExportedChatInvite::ChatInviteExported(invite)) => Some(invite.link),
            _ => None,
        };
        let (about, subscribers, invite_link) = match full.full_chat {
            tl::enums::ChatFull::ChannelFull(channel) => {
                (Some(channel.about), channel.participants_count, exported(channel.exported_invite))
            }
            tl::enums::ChatFull::Full(chat) => (Some(chat.about), None, exported(chat.exported_invite)),
            tl::enums::ChatFull::CommunityFull(_) => (None, None, None),
        };
        let bare = peer.id.bare_id();
        let channel = full.chats.iter().find_map(|chat| match chat {
            tl::enums::Chat::Channel(channel) if Some(channel.id) == bare => Some(channel),
            _ => None,
        });
        Ok(FullChannel {
            title: channel.map(|c| c.title.clone()),
            username: channel.and_then(channel_username),
            about: about.filter(|text| !text.is_empty()),
            subscribers,
            verified: channel.is_some_and(|c| c.verified),
            scam: channel.is_some_and(|c| c.scam),
            fake: channel.is_some_and(|c| c.fake),
            invite_link: invite_link.filter(|link| !link.is_empty()),
        })
    }

    /// When a channel started: the date of its first message that still exists among ids 1..20
    /// (message 1 is the "channel created" service message unless it was deleted).
    pub async fn first_post_at(&self, peer: PeerRef) -> Result<Option<i64>> {
        let request = tl::functions::channels::GetMessages {
            channel: peer.into(),
            id: (1..=20).map(|id| tl::types::InputMessageId { id }.into()).collect(),
        };
        let messages = match retry_flood("first posts", 300, || self.client.invoke(&request)).await? {
            tl::enums::messages::Messages::Messages(m) => m.messages,
            tl::enums::messages::Messages::Slice(m) => m.messages,
            tl::enums::messages::Messages::ChannelMessages(m) => m.messages,
            tl::enums::messages::Messages::NotModified(_) => Vec::new(),
        };
        Ok(messages.iter().filter_map(history_item).map(|item| item.date).filter(|date| *date > 0).min())
    }

    /// Opens an invite link by its hash without joining.
    pub async fn check_invite(&self, hash: &str) -> Result<InvitePreview> {
        let request = tl::functions::messages::CheckChatInvite { hash: hash.to_string() };
        let chat = match self.client.invoke(&request).await? {
            tl::enums::ChatInvite::Already(already) => already.chat,
            tl::enums::ChatInvite::Peek(peek) => peek.chat,
            tl::enums::ChatInvite::Invite(invite) => return Ok(InvitePreview::Title(invite.title)),
        };
        let id = match &chat {
            tl::enums::Chat::Channel(channel) => PeerId::channel(channel.id).and_then(PeerId::bot_api_dialog_id),
            tl::enums::Chat::Chat(chat) => PeerId::chat(chat.id).and_then(PeerId::bot_api_dialog_id),
            _ => None,
        };
        id.map(InvitePreview::Member).ok_or_else(|| anyhow!("invite leads to an unavailable chat"))
    }

    /// Whether the account has Telegram Premium, its user id and username.
    pub async fn me(&self) -> Result<(i64, Option<String>, bool)> {
        let me = retry_flood("get me", 300, || self.client.get_me()).await?;
        let premium = matches!(&me.raw, tl::enums::User::User(user) if user.premium);
        Ok((me.id().bare_id().unwrap_or_default(), me.username().map(str::to_string), premium))
    }

    /// Sends a message with bold/code/pre spans, optionally as a reply (or into a forum topic).
    pub async fn send_rich(&self, chat: PeerRef, rich: &Rich, reply_to: Option<i32>) -> Result<()> {
        let message = InputMessage::new().text(rich.text.clone()).fmt_entities(entities(rich)).reply_to(reply_to);
        retry_flood("send message", 60, || self.client.send_message(chat, message.clone())).await?;
        Ok(())
    }

    /// Sends a file with a caption as a reply.
    pub async fn send_document(&self, chat: PeerRef, name: &str, bytes: Vec<u8>, caption: &Rich, reply_to: i32) -> Result<()> {
        let size = bytes.len();
        let mut stream = std::io::Cursor::new(bytes);
        let uploaded = self.client.upload_stream(&mut stream, size, name.to_string()).await?;
        let message = InputMessage::new()
            .text(caption.text.clone())
            .fmt_entities(entities(caption))
            .document(uploaded)
            .mime_type("application/json")
            .reply_to(Some(reply_to));
        retry_flood("send document", 60, || self.client.send_message(chat, message.clone())).await?;
        Ok(())
    }

    /// Sends a photo with an HTML caption, uploading the image bytes.
    pub async fn send_photo(&self, chat: PeerRef, name: &str, bytes: Vec<u8>, caption: &str) -> Result<i32> {
        let size = bytes.len();
        let mut stream = std::io::Cursor::new(bytes);
        let uploaded = self.client.upload_stream(&mut stream, size, name.to_string()).await?;
        let message = InputMessage::new().html(caption).photo(uploaded).link_preview(false);
        let sent = retry_flood("send photo", 60, || self.client.send_message(chat, message.clone())).await?;
        Ok(sent.id())
    }
}

/// Telegram message entities of a [`Rich`] text.
pub fn entities(rich: &Rich) -> Vec<tl::enums::MessageEntity> {
    rich.spans
        .iter()
        .map(|&(style, offset, length)| match style {
            Style::Bold => tl::types::MessageEntityBold { offset, length }.into(),
            Style::Code => tl::types::MessageEntityCode { offset, length }.into(),
            Style::Pre => tl::types::MessageEntityPre { offset, length, language: String::new() }.into(),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::InvitePreview;

    #[test]
    fn invite_preview_matches_the_source() {
        assert!(InvitePreview::Member(-1001).leads_to(-1001, Some("A")));
        assert!(!InvitePreview::Member(-1002).leads_to(-1001, Some("A")));
        assert!(InvitePreview::Title("A".into()).leads_to(-1001, Some("A")));
        assert!(!InvitePreview::Title("B".into()).leads_to(-1001, Some("A")));
        assert!(!InvitePreview::Title("A".into()).leads_to(-1001, None));
    }
}
