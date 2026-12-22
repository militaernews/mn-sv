//! Telegram access over one collector account's session.
//!
//! The collector owns its session file, so this client works on a snapshot
//! copied at startup and never consumes the update stream: it can resolve
//! channels, read their full info and history, list shared folders and join
//! them, and nothing it does moves the collector's update state.

use std::path::{Path, PathBuf};
use std::sync::Arc;

use anyhow::{anyhow, Context, Result};
use grammers_client::sender::{ConnectionParams, SenderPool};
use grammers_client::session::types::{PeerId, PeerRef};
use grammers_client::session::updates::UpdatesLike;
use grammers_client::session::Session;
use grammers_client::{tl, Client};
use grammers_session::storages::SqliteSession;
use serde_json::{json, Value};

pub struct Telegram {
    client: Client,
    session: Arc<SqliteSession>,
    /// Kept alive (and never read) so the update queue has its receiver.
    _updates: tokio::sync::mpsc::Receiver<UpdatesLike>,
}

impl Telegram {
    /// Opens the snapshot at `session_path` and connects without consuming updates.
    pub async fn connect(api_id: i32, session_path: &Path) -> Result<Self> {
        let session = Arc::new(
            SqliteSession::open(session_path)
                .await
                .map_err(|error| anyhow!("opening Telegram session {}: {error}", session_path.display()))?,
        );
        let params = ConnectionParams::default();
        let SenderPool { runner, updates, handle } =
            SenderPool::with_configuration(Arc::clone(&session), api_id, params);
        let client = Client::new(handle);
        tokio::spawn(runner.run());
        if !client.is_authorized().await.context("checking the session")? {
            return Err(anyhow!("the session is not authorised"));
        }
        Ok(Self { client, session, _updates: updates })
    }

    /// A peer reference for a `@username` or a Bot API style numeric id.
    async fn peer(&self, value: &str) -> Result<PeerRef> {
        let value = value.trim();
        if let Ok(id) = value.parse::<i64>() {
            let peer_id = PeerId::from_bot_api_dialog_id(id)
                .ok_or_else(|| anyhow!("{id} is not a channel id"))?;
            return self
                .session
                .peer_ref(peer_id)
                .await?
                .ok_or_else(|| anyhow!("the session does not know channel {id}"));
        }
        let username = value.trim_start_matches('@').to_lowercase();
        let peer = self
            .client
            .resolve_username(&username)
            .await?
            .ok_or_else(|| anyhow!("@{username} was not found"))?;
        peer.to_ref()
            .await
            .map_err(|error| anyhow!("no reference for @{username}: {error}"))?
            .ok_or_else(|| anyhow!("@{username} has no peer reference"))
    }

    pub async fn me(&self) -> Result<Value> {
        let user = self.client.get_me().await?;
        Ok(json!({
            "id": user.id().bare_id(),
            "name": user.first_name(),
            "username": user.username(),
        }))
    }

    pub async fn resolve(&self, value: &str) -> Result<Value> {
        let peer = self.peer(value).await?;
        Ok(json!({ "id": peer.id.bot_api_dialog_id(), "kind": format!("{:?}", peer.auth) }))
    }

    /// Everything Telegram knows about a channel: title, handle, about text,
    /// subscriber count, badges, creation date and exported invite link.
    pub async fn channel_info(&self, value: &str) -> Result<Value> {
        let peer = self.peer(value).await?;
        let request = tl::functions::channels::GetFullChannel { channel: peer.into() };
        let tl::enums::messages::ChatFull::Full(full) = self.client.invoke(&request).await?;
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
        Ok(json!({
            "id": peer.id.bot_api_dialog_id(),
            "title": channel.map(|c| c.title.clone()),
            "username": channel.and_then(|c| c.username.clone()),
            "about": about.filter(|text| !text.is_empty()),
            "subscribers": subscribers,
            "verified": channel.is_some_and(|c| c.verified),
            "scam": channel.is_some_and(|c| c.scam),
            "fake": channel.is_some_and(|c| c.fake),
            "restricted": channel.is_some_and(|c| c.restricted),
            "created_at": channel.map(|c| i64::from(c.date)),
            "invite_link": invite_link.filter(|link| !link.is_empty()),
        }))
    }

    /// The newest `limit` posts, newest first, starting below `offset_id`.
    pub async fn history(&self, value: &str, limit: usize, offset_id: i32) -> Result<Value> {
        let peer = self.peer(value).await?;
        let request = tl::functions::messages::GetHistory {
            peer: peer.into(),
            offset_id,
            offset_date: 0,
            add_offset: 0,
            limit: limit.min(100) as i32,
            max_id: 0,
            min_id: 0,
            hash: 0,
        };
        let messages = self.client.invoke(&request).await?;
        Ok(json!({ "messages": summarise(messages) }))
    }

    /// Posts of one channel matching `query`.
    pub async fn search(&self, value: &str, query: &str, limit: usize) -> Result<Value> {
        let peer = self.peer(value).await?;
        let request = tl::functions::messages::Search {
            peer: peer.into(),
            q: query.to_string(),
            from_id: None,
            saved_peer_id: None,
            saved_reaction: None,
            top_msg_id: None,
            filter: tl::enums::MessagesFilter::InputMessagesFilterEmpty,
            min_date: 0,
            max_date: 0,
            offset_id: 0,
            add_offset: 0,
            limit: limit.min(100) as i32,
            max_id: 0,
            min_id: 0,
            hash: 0,
        };
        let messages = self.client.invoke(&request).await?;
        Ok(json!({ "messages": summarise(messages) }))
    }

    /// Joins a public channel or group by `@username`, `t.me/<username>` or Bot API id.
    pub async fn join(&self, value: &str) -> Result<Value> {
        // Accept a full t.me link as well as a bare @username or id.
        let value = value.trim().trim_end_matches('/');
        let peer = self.peer(value.rsplit('/').next().unwrap_or(value)).await?;
        let mut already = false;
        let joined = match self.client.join_chat(peer).await {
            Ok(joined) => joined,
            // A repeat join is the state the caller wants, not a failure.
            Err(grammers_client::sender::InvocationError::Rpc(error))
                if error.name == "USER_ALREADY_PARTICIPANT" =>
            {
                already = true;
                None
            }
            Err(error) => return Err(error.into()),
        };
        Ok(json!({
            "id": peer.id.bot_api_dialog_id(),
            "joined": true,
            "already_member": already,
            "title": joined.as_ref().and_then(|peer| peer.name().map(str::to_string)),
            "username": joined.as_ref().and_then(|peer| peer.username().map(str::to_string)),
        }))
    }

    /// Chats of a shared folder invite link (`t.me/addlist/<slug>`), without joining it.
    pub async fn chatlist_invite(&self, slug: &str) -> Result<Value> {
        let slug = slug.trim().trim_end_matches('/');
        let slug = slug.rsplit('/').next().unwrap_or(slug);
        let request = tl::functions::chatlists::CheckChatlistInvite { slug: slug.to_string() };
        let invite = self.client.invoke(&request).await?;
        let (folder, peers, chats) = match invite {
            tl::enums::chatlists::ChatlistInvite::Invite(invite) => {
                let folder = match invite.title {
                    tl::enums::TextWithEntities::Entities(title) => Some(title.text),
                };
                (folder, invite.peers, invite.chats)
            }
            tl::enums::chatlists::ChatlistInvite::Already(invite) => {
                (None, invite.already_peers, invite.chats)
            }
        };
        let mut items = Vec::with_capacity(peers.len());
        for peer in peers {
            let item = match peer {
                tl::enums::Peer::Channel(peer) => {
                    let chat = chats.iter().find_map(|chat| match chat {
                        tl::enums::Chat::Channel(channel) if channel.id == peer.channel_id => Some(channel),
                        _ => None,
                    });
                    json!({
                        "id": -(1_000_000_000_000i64 + peer.channel_id as i64),
                        "kind": if chat.is_some_and(|chat| chat.megagroup) { "supergroup" } else { "channel" },
                        "title": chat.map(|chat| chat.title.clone()),
                        "username": chat.and_then(|chat| chat.username.clone()),
                        "subscribers": chat.and_then(|chat| chat.participants_count),
                    })
                }
                tl::enums::Peer::Chat(peer) => json!({
                    "id": -(peer.chat_id as i64),
                    "kind": "group",
                    "title": chats.iter().find_map(|chat| match chat {
                        tl::enums::Chat::Chat(group) if group.id == peer.chat_id => Some(group.title.clone()),
                        _ => None,
                    }),
                }),
                tl::enums::Peer::User(peer) => json!({ "id": peer.user_id, "kind": "user" }),
            };
            items.push(item);
        }
        Ok(json!({ "folder": folder, "count": items.len(), "chats": items }))
    }

    /// Joins every chat of a shared folder invite link (`t.me/addlist/<slug>`).
    pub async fn join_chatlist(&self, slug: &str) -> Result<Value> {
        let slug = slug.trim().trim_end_matches('/');
        let slug = slug.rsplit('/').next().unwrap_or(slug);
        let invite = self
            .client
            .invoke(&tl::functions::chatlists::CheckChatlistInvite { slug: slug.to_string() })
            .await?;
        let (peers, chats) = match invite {
            tl::enums::chatlists::ChatlistInvite::Invite(invite) => (invite.peers, invite.chats),
            tl::enums::chatlists::ChatlistInvite::Already(invite) => (invite.missing_peers, invite.chats),
        };
        let mut input = Vec::with_capacity(peers.len());
        let mut skipped = Vec::new();
        for peer in peers {
            let tl::enums::Peer::Channel(peer) = peer else { continue };
            let channel = chats.iter().find_map(|chat| match chat {
                tl::enums::Chat::Channel(channel) if channel.id == peer.channel_id => Some(channel),
                _ => None,
            });
            let mut access_hash = channel.and_then(|channel| channel.access_hash);
            if access_hash.is_none() {
                if let Some(id) = PeerId::from_bot_api_dialog_id(-(1_000_000_000_000i64 + peer.channel_id as i64)) {
                    access_hash = self.session.peer_ref(id).await?.map(|peer| peer.auth.hash());
                }
            }
            match access_hash {
                Some(access_hash) => input.push(tl::enums::InputPeer::Channel(tl::types::InputPeerChannel {
                    channel_id: peer.channel_id,
                    access_hash,
                })),
                None => skipped.push(peer.channel_id),
            }
        }
        if !input.is_empty() {
            self.client
                .invoke(&tl::functions::chatlists::JoinChatlistInvite { slug: slug.to_string(), peers: input.clone() })
                .await?;
        }
        Ok(json!({ "joined": input.len(), "skipped": skipped }))
    }
}

/// The parts of a message page an analysis needs.
fn summarise(messages: tl::enums::messages::Messages) -> Vec<Value> {
    let list = match messages {
        tl::enums::messages::Messages::Messages(m) => m.messages,
        tl::enums::messages::Messages::Slice(m) => m.messages,
        tl::enums::messages::Messages::ChannelMessages(m) => m.messages,
        tl::enums::messages::Messages::NotModified(_) => Vec::new(),
    };
    list.iter()
        .filter_map(|message| match message {
            tl::enums::Message::Message(m) => {
                let media = match m.media.as_ref() {
                    Some(tl::enums::MessageMedia::Photo(_)) => "image",
                    Some(tl::enums::MessageMedia::Document(doc)) => match doc.document.as_ref() {
                        Some(tl::enums::Document::Document(d)) if d.mime_type.starts_with("video/") => "video",
                        Some(tl::enums::Document::Document(_)) => "document",
                        _ => "media",
                    },
                    Some(tl::enums::MessageMedia::WebPage(_)) => "text",
                    Some(_) => "media",
                    None => "text",
                };
                Some(json!({
                    "id": m.id,
                    "date": i64::from(m.date),
                    "text": m.message,
                    "views": m.views,
                    "forwards": m.forwards,
                    "media": media,
                    "forwarded": m.fwd_from.is_some(),
                }))
            }
            _ => None,
        })
        .collect()
}

/// A copy of the collector's session, so the live file is never opened by two
/// processes. The copy lives in a fresh private (0700, randomly named) temp
/// directory: a fixed name in the shared temp dir could be created first by
/// another local user, who could then read or redirect the login session. The
/// directory is removed when the returned guard is dropped.
pub fn snapshot(account: &str, session_dir: &Path) -> Result<(tempfile::TempDir, PathBuf)> {
    let source = session_dir.join(format!("collector_{account}.grammers.session"));
    if !source.exists() {
        return Err(anyhow!("no session for {account} at {}", source.display()));
    }
    let mut builder = tempfile::Builder::new();
    builder.prefix("mn-tg-mcp-");
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        builder.permissions(std::fs::Permissions::from_mode(0o700));
    }
    let target_dir = builder.tempdir()?;
    let target = target_dir.path().join("session.sqlite");
    std::fs::copy(&source, &target)
        .with_context(|| format!("copying {} to {}", source.display(), target.display()))?;
    Ok((target_dir, target))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snapshots_go_to_a_private_directory_that_is_removed_afterwards() {
        let sessions = tempfile::tempdir().unwrap();
        std::fs::write(sessions.path().join("collector_Test.grammers.session"), b"session").unwrap();
        let (guard, copy) = snapshot("Test", sessions.path()).unwrap();
        assert_eq!(std::fs::read(&copy).unwrap(), b"session");
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = std::fs::metadata(guard.path()).unwrap().permissions().mode();
            assert_eq!(mode & 0o077, 0, "only the owner may enter the snapshot directory");
        }
        // A second snapshot never reuses the first one's directory.
        let (other, _) = snapshot("Test", sessions.path()).unwrap();
        assert_ne!(guard.path(), other.path());
        let dir = guard.path().to_path_buf();
        drop(guard);
        assert!(!dir.exists());
        assert!(snapshot("Missing", sessions.path()).is_err());
    }
}
