//! mn-tg-mcp: a Telegram MCP server over one collector account.
//!
//! Usage: `mn-tg-mcp --account Martin [--session-dir DIR]`, with `TG_API_ID`
//! in the environment (the application id the session was created with).
//! Speaks MCP over stdio: newline-delimited JSON-RPC 2.0.
//! Reads channels, history and searches them; joins a public channel by
//! username, and lists and joins shared folder invite links (`t.me/addlist/<slug>`).

mod telegram;

use std::path::PathBuf;

use anyhow::{anyhow, Result};
use serde_json::{json, Value};

use crate::telegram::Telegram;

fn arg(args: &[String], name: &str) -> Option<String> {
    args.iter().position(|a| a == name).and_then(|i| args.get(i + 1)).cloned()
}

const TOOLS: &str = r#"[
  {"name":"tg_me","description":"The Telegram account this server is connected as (id, name, username).","inputSchema":{"type":"object","properties":{}}},
  {"name":"tg_resolve","description":"Resolve a @username or Bot API channel id to its Telegram peer id.","inputSchema":{"type":"object","properties":{"peer":{"type":"string","description":"@username or numeric channel id"}},"required":["peer"]}},
  {"name":"tg_channel_info","description":"Full Telegram info about a channel: title, username, about text, subscribers, verified/scam/fake/restricted flags, creation date and invite link.","inputSchema":{"type":"object","properties":{"peer":{"type":"string","description":"@username or numeric channel id"}},"required":["peer"]}},
  {"name":"tg_history","description":"The newest posts of a channel, newest first: id, date, text, views, forwards, media kind, forwarded.","inputSchema":{"type":"object","properties":{"peer":{"type":"string"},"limit":{"type":"integer","minimum":1,"maximum":100},"offsetId":{"type":"integer","description":"Read below this message id (0 = newest)"}},"required":["peer"]}},
  {"name":"tg_search","description":"Search one channel's posts for a text query.","inputSchema":{"type":"object","properties":{"peer":{"type":"string"},"query":{"type":"string"},"limit":{"type":"integer","minimum":1,"maximum":100}},"required":["peer","query"]}},
  {"name":"tg_join","description":"Join a public channel or group with this account, by @username, t.me link or Bot API id.","inputSchema":{"type":"object","properties":{"peer":{"type":"string","description":"@username, t.me/<username> link or numeric channel id"}},"required":["peer"]}},
  {"name":"tg_chatlist","description":"Chats of a shared folder invite link (t.me/addlist/<slug>) without joining: id, kind, title, username.","inputSchema":{"type":"object","properties":{"slug":{"type":"string","description":"Folder slug or full t.me/addlist link"}},"required":["slug"]}},
  {"name":"tg_join_chatlist","description":"Join every chat of a shared folder invite link (t.me/addlist/<slug>) with this account.","inputSchema":{"type":"object","properties":{"slug":{"type":"string","description":"Folder slug or full t.me/addlist link"}},"required":["slug"]}}
]"#;

async fn call(tg: &Telegram, name: &str, args: &Value) -> String {
    let peer = args.get("peer").and_then(Value::as_str).unwrap_or_default();
    let outcome: Result<Value> = match name {
        "tg_me" => tg.me().await,
        "tg_resolve" => tg.resolve(peer).await,
        "tg_channel_info" => tg.channel_info(peer).await,
        "tg_history" => {
            let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(20) as usize;
            let offset = args.get("offsetId").and_then(Value::as_i64).unwrap_or(0) as i32;
            tg.history(peer, limit, offset).await
        }
        "tg_search" => {
            let query = args.get("query").and_then(Value::as_str).unwrap_or_default();
            let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(20) as usize;
            tg.search(peer, query, limit).await
        }
        "tg_join" => tg.join(peer).await,
        "tg_chatlist" => {
            let slug = args.get("slug").and_then(Value::as_str).unwrap_or_default();
            tg.chatlist_invite(slug).await
        }
        "tg_join_chatlist" => {
            let slug = args.get("slug").and_then(Value::as_str).unwrap_or_default();
            tg.join_chatlist(slug).await
        }
        other => Err(anyhow!("unknown tool {other}")),
    };
    match outcome {
        Ok(value) => serde_json::to_string_pretty(&value).unwrap_or_default(),
        Err(error) => format!("error: {error:#}"),
    }
}

fn send(message: Value) {
    println!("{message}");
}

#[tokio::main]
async fn main() -> Result<()> {
    tracing_subscriber::fmt()
        .with_writer(std::io::stderr)
        .with_env_filter(tracing_subscriber::EnvFilter::from_default_env())
        .init();
    let args: Vec<String> = std::env::args().collect();
    let account = arg(&args, "--account").unwrap_or_else(|| "Martin".into());
    let session_dir = arg(&args, "--session-dir")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(format!(
            "{}/.config/mn-collector/sessions",
            std::env::var("HOME").unwrap_or_default()
        )));
    let api_id: i32 = std::env::var("TG_API_ID")
        .map_err(|_| anyhow!("TG_API_ID is required"))?
        .trim()
        .parse()
        .map_err(|_| anyhow!("TG_API_ID is not a number"))?;

    // `_snapshot_dir` keeps the private copy alive until the server exits.
    let (_snapshot_dir, snapshot) = telegram::snapshot(&account, &session_dir)?;
    tracing::info!(account, snapshot = %snapshot.display(), "connecting");
    let tg = Telegram::connect(api_id, &snapshot).await?;

    let tools: Value = serde_json::from_str(TOOLS)?;
    use tokio::io::AsyncBufReadExt;
    let mut lines = tokio::io::BufReader::new(tokio::io::stdin()).lines();
    while let Some(line) = lines.next_line().await? {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let Ok(message) = serde_json::from_str::<Value>(line) else { continue };
        let id = message.get("id").cloned().unwrap_or(Value::Null);
        let method = message.get("method").and_then(Value::as_str).unwrap_or_default();
        match method {
            "initialize" => send(json!({"jsonrpc":"2.0","id":id,"result":{
                "protocolVersion": message.pointer("/params/protocolVersion").and_then(Value::as_str).unwrap_or("2025-06-18"),
                "capabilities": {"tools": {}},
                "serverInfo": {"name": format!("mn-tg-{account}"), "version": "1.0.0"}
            }})),
            "tools/list" => send(json!({"jsonrpc":"2.0","id":id,"result":{"tools":tools}})),
            "tools/call" => {
                let name = message.pointer("/params/name").and_then(Value::as_str).unwrap_or_default();
                let args = message.pointer("/params/arguments").cloned().unwrap_or_else(|| json!({}));
                let text = call(&tg, name, &args).await;
                send(json!({"jsonrpc":"2.0","id":id,"result":{"content":[{"type":"text","text":text}]}}));
            }
            "ping" => send(json!({"jsonrpc":"2.0","id":id,"result":{}})),
            other if !other.starts_with("notifications/") && id != Value::Null => {
                send(json!({"jsonrpc":"2.0","id":id,"error":{"code":-32601,"message":format!("unknown method {other}")}}))
            }
            _ => {}
        }
    }
    Ok(())
}
