//! Session setup: converting a Pyrogram session into a grammers session, and interactive login.

use std::io::{BufRead, Write};
use std::path::Path;
use std::time::Duration;

use anyhow::{anyhow, bail, Context, Result};
use grammers_client::session::types::{ChannelKind, PeerAuth, PeerId, PeerInfo};
use grammers_client::session::Session;
use grammers_client::{Client, SignInError};
use grammers_session::storages::SqliteSession;

/// What an import copied, for the log line.
#[derive(Debug, PartialEq, Eq)]
pub struct Imported {
    pub dc_id: i32,
    pub user_id: Option<i64>,
    pub peers: usize,
}

/// Converts the Pyrogram (or kurigram) SQLite session at `source` into a grammers session at
/// `dest`: the home datacenter, its authorization key and the cached peers with access hashes.
/// The account stays logged in; no code or password is needed.
pub async fn import_pyrogram(source: &Path, dest: &Path) -> Result<Imported> {
    if !source.is_file() {
        bail!("{} does not exist", source.display());
    }
    if dest.exists() {
        bail!("{} exists already; move it away first", dest.display());
    }
    let conn = libsql::Builder::new_local(source)
        .build()
        .await
        .with_context(|| format!("opening {}", source.display()))?
        .connect()?;

    let mut rows = conn.query("SELECT dc_id, test_mode, auth_key, user_id FROM sessions LIMIT 1", ()).await?;
    let row = rows.next().await?.ok_or_else(|| anyhow!("the sessions table is empty"))?;
    let dc_id: i32 = row.get(0)?;
    let test_mode: Option<i64> = row.get(1)?;
    let auth_key: Vec<u8> = row.get(2)?;
    let user_id: Option<i64> = row.get(3)?;
    drop(rows);
    if test_mode.unwrap_or(0) != 0 {
        bail!("test-mode sessions are not supported");
    }
    let auth_key: [u8; 256] =
        auth_key.try_into().map_err(|key: Vec<u8>| anyhow!("auth key has {} bytes, expected 256", key.len()))?;

    let mut peers = Vec::new();
    let mut rows = conn.query("SELECT id, access_hash, type FROM peers", ()).await?;
    while let Some(row) = rows.next().await? {
        let id: i64 = row.get(0)?;
        let hash: Option<i64> = row.get(1)?;
        let kind: String = row.get(2)?;
        if let Some(info) = peer_info(id, hash, &kind, user_id) {
            peers.push(info);
        }
    }
    drop(rows);

    if let Some(parent) = dest.parent().filter(|p| !p.as_os_str().is_empty()) {
        std::fs::create_dir_all(parent)?;
    }
    let session = SqliteSession::open(dest).await.map_err(|e| anyhow!("creating {}: {e}", dest.display()))?;
    let mut option = session
        .dc_option(dc_id)
        .map_err(|e| anyhow!("{e}"))?
        .ok_or_else(|| anyhow!("unknown datacenter {dc_id}"))?;
    option.auth_key = Some(auth_key);
    session.set_dc_option(&option).await.map_err(|e| anyhow!("{e}"))?;
    session.set_home_dc_id(dc_id).await.map_err(|e| anyhow!("{e}"))?;
    let count = peers.len();
    session.cache_peers(peers).await.map_err(|e| anyhow!("{e}"))?;
    Ok(Imported { dc_id, user_id, peers: count })
}

/// One row of Pyrogram's `peers` table (Bot API style id) as a grammers peer.
fn peer_info(id: i64, hash: Option<i64>, kind: &str, self_id: Option<i64>) -> Option<PeerInfo> {
    let peer = PeerId::from_bot_api_dialog_id(id)?;
    let auth = hash.map(PeerAuth::from_hash);
    let bare = peer.bare_id()?;
    match kind {
        "user" | "bot" => Some(PeerInfo::User {
            id: bare,
            auth,
            bot: Some(kind == "bot"),
            is_self: self_id.map(|me| me == bare),
        }),
        "group" => Some(PeerInfo::Chat { id: bare }),
        "channel" => Some(PeerInfo::Channel { id: bare, auth, kind: Some(ChannelKind::Broadcast) }),
        "supergroup" | "forum" | "direct" => Some(PeerInfo::Channel { id: bare, auth, kind: Some(ChannelKind::Megagroup) }),
        _ => None,
    }
}

/// Logs the account in interactively; the session file persists as it goes.
pub async fn login(client: &Client, phone: &str, api_hash: &str) -> Result<()> {
    if client.is_authorized().await? {
        println!("session is already authorized");
        return Ok(());
    }
    let token = client.request_login_code(phone, api_hash).await?;
    let code = prompt("Enter the code you received: ")?;
    match client.sign_in(&token, code.trim()).await {
        Ok(_) => {}
        Err(SignInError::PasswordRequired(password_token)) => {
            let password = match std::env::var("PASSWORD") {
                Ok(password) if !password.is_empty() => password,
                _ => {
                    let hint = password_token.hint().unwrap_or("none").to_string();
                    prompt(&format!("Enter the 2FA password (hint: {hint}): "))?
                }
            };
            client.check_password(password_token, password.trim()).await?;
        }
        Err(error) => bail!("sign-in failed: {error}"),
    }
    Ok(())
}

/// Reads a value from stdin, or, if TG_CODE_FILE is set, polls that file instead so the login
/// also works without a TTY (inside a container or service).
fn prompt(message: &str) -> Result<String> {
    if let Ok(code_file) = std::env::var("TG_CODE_FILE") {
        println!("{message}(waiting for {code_file} to contain the value...)");
        loop {
            if let Ok(contents) = std::fs::read_to_string(&code_file) {
                let value = contents.trim().to_string();
                if !value.is_empty() {
                    std::fs::remove_file(&code_file).ok();
                    return Ok(value);
                }
            }
            std::thread::sleep(Duration::from_secs(2));
        }
    }
    let mut stdout = std::io::stdout().lock();
    stdout.write_all(message.as_bytes())?;
    stdout.flush()?;
    let mut line = String::new();
    std::io::stdin().lock().read_line(&mut line)?;
    Ok(line)
}

#[cfg(test)]
mod tests {
    use super::*;
    use grammers_client::session::types::PeerRef;

    async fn pyrogram_file(path: &Path, key: &[u8]) {
        let conn = libsql::Builder::new_local(path).build().await.unwrap().connect().unwrap();
        conn.execute_batch(
            "CREATE TABLE sessions (dc_id INTEGER PRIMARY KEY, server_address TEXT, port INTEGER, api_id INTEGER,
                 test_mode INTEGER, auth_key BLOB, date INTEGER NOT NULL, user_id INTEGER, is_bot INTEGER);
             CREATE TABLE peers (id INTEGER PRIMARY KEY, access_hash INTEGER, type INTEGER NOT NULL,
                 phone_number TEXT, last_update_on INTEGER NOT NULL DEFAULT 0);",
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO sessions VALUES (4, NULL, NULL, 1, 0, ?1, 0, 777, 0)",
            libsql::params![key.to_vec()],
        )
        .await
        .unwrap();
        conn.execute_batch(
            "INSERT INTO peers (id, access_hash, type) VALUES
                 (777, 11, 'user'), (-1001234567890, 22, 'channel'), (-1009876543210, 33, 'supergroup'),
                 (-4242, NULL, 'group'), (555, 44, 'bot');",
        )
        .await
        .unwrap();
    }

    #[tokio::test]
    async fn imports_auth_key_home_dc_and_peers() {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("collector.session");
        let dest = dir.path().join("out/collector.grammers.session");
        let key: Vec<u8> = (0..256).map(|i| i as u8).collect();
        pyrogram_file(&source, &key).await;

        let imported = import_pyrogram(&source, &dest).await.unwrap();
        assert_eq!(imported, Imported { dc_id: 4, user_id: Some(777), peers: 5 });
        // A second import must not overwrite the result.
        assert!(import_pyrogram(&source, &dest).await.is_err());

        let session = SqliteSession::open(&dest).await.unwrap();
        assert_eq!(session.home_dc_id().unwrap(), 4);
        let option = session.dc_option(4).unwrap().unwrap();
        assert_eq!(option.auth_key.map(|k| k.to_vec()), Some(key));

        let channel = PeerId::from_bot_api_dialog_id(-1001234567890).unwrap();
        let found: Option<PeerRef> = session.peer_ref(channel).await.unwrap();
        assert_eq!(found.map(|p| p.auth.hash()), Some(22));
        let me = session.peer(PeerId::user(777).unwrap()).await.unwrap().unwrap();
        assert!(matches!(me, PeerInfo::User { is_self: Some(true), .. }));
    }

    #[tokio::test]
    async fn refuses_test_mode_sessions() {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("test.session");
        pyrogram_file(&source, &[0u8; 256]).await;
        let conn = libsql::Builder::new_local(&source).build().await.unwrap().connect().unwrap();
        conn.execute("UPDATE sessions SET test_mode = 1", ()).await.unwrap();
        drop(conn);
        let err = import_pyrogram(&source, &dir.path().join("out.session")).await.unwrap_err();
        assert!(err.to_string().contains("test-mode"));
    }

    #[test]
    fn maps_pyrogram_peer_types() {
        assert!(matches!(peer_info(-1000000000001, Some(1), "channel", None), Some(PeerInfo::Channel { id: 1, kind: Some(ChannelKind::Broadcast), .. })));
        assert!(matches!(peer_info(-1000000000002, Some(1), "forum", None), Some(PeerInfo::Channel { id: 2, kind: Some(ChannelKind::Megagroup), .. })));
        assert!(matches!(peer_info(-42, None, "group", None), Some(PeerInfo::Chat { id: 42 })));
        assert!(matches!(peer_info(9, Some(1), "bot", Some(1)), Some(PeerInfo::User { bot: Some(true), is_self: Some(false), .. })));
        assert!(peer_info(9, Some(1), "unknown", None).is_none());
    }
}
