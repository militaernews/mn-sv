//! Shared secrets: data API bearer keys, site access passes and Telegram data.

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use hmac::{Hmac, KeyInit, Mac};
use sha2::Sha256;
use tracing::warn;

type HmacSha256 = Hmac<Sha256>;

/// Percent-encodes a value for a query string (RFC 3986 unreserved kept).
fn percent_encode(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'.' | b'_' | b'~') {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

/// The query string Telegram's Login Widget would send for this user, signed
/// with the bot token (`hash = HMAC-SHA256(SHA256(token), sorted fields)`), so
/// the bot's browser-login link can carry the same payload the widget does.
pub fn telegram_login_query(
    user_id: i64,
    first_name: Option<&str>,
    username: Option<&str>,
    token: &str,
    auth_date: i64,
) -> String {
    use sha2::Digest;
    let mut fields: Vec<(String, String)> = vec![
        ("id".to_string(), user_id.to_string()),
        ("auth_date".to_string(), auth_date.to_string()),
    ];
    if let Some(name) = first_name.filter(|name| !name.is_empty()) {
        fields.push(("first_name".to_string(), name.to_string()));
    }
    if let Some(handle) = username.filter(|handle| !handle.is_empty()) {
        fields.push(("username".to_string(), handle.to_string()));
    }
    fields.sort();
    let data = fields
        .iter()
        .map(|(key, value)| format!("{key}={value}"))
        .collect::<Vec<_>>()
        .join("\n");
    let secret = Sha256::digest(token.as_bytes());
    let mut mac = HmacSha256::new_from_slice(&secret).expect("hmac accepts any key");
    mac.update(data.as_bytes());
    let hash = mac
        .finalize()
        .into_bytes()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect::<String>();
    let query = fields
        .iter()
        .map(|(key, value)| format!("{key}={}", percent_encode(value)))
        .collect::<Vec<_>>()
        .join("&");
    format!("{query}&hash={hash}")
}

pub fn authorized(authorization: Option<&str>, tokens: &[String]) -> bool {
    let Some(header) = authorization else { return false };
    let Some(supplied) = header.strip_prefix("Bearer ").map(str::trim) else { return false };
    !supplied.is_empty() && tokens.iter().any(|known| constant_eq(supplied.as_bytes(), known.as_bytes()))
}

/// Comparison time doesn't depend on where the inputs differ.
pub fn constant_eq(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |diff, (x, y)| diff | (x ^ y)) == 0
}

fn sign(body: &str, secret: &str) -> String {
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).expect("hmac accepts any key");
    mac.update(body.as_bytes());
    URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes())
}

#[derive(Clone, Debug, serde::Deserialize, serde::Serialize)]
pub struct Pass {
    pub uid: i64,
    pub plan: String,
    pub exp: i64,
}

/// Sign a pass as `base64url(json).base64url(hmac)`, the format the site reads.
pub fn sign_pass(pass: &Pass, secret: &str) -> String {
    let body = URL_SAFE_NO_PAD.encode(serde_json::to_vec(pass).expect("pass serialises"));
    let signature = sign(&body, secret);
    format!("{body}.{signature}")
}

pub fn verify_pass(token: &str, secret: &str, allowed: &[&str]) -> Option<Pass> {
    let (body, signature) = token.split_once('.')?;
    if !constant_eq(sign(body, secret).as_bytes(), signature.as_bytes()) { return None; }
    let pass: Pass = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(body).ok()?).ok()?;
    if !allowed.contains(&pass.plan.as_str()) || pass.exp <= chrono::Utc::now().timestamp_millis() {
        return None;
    }
    Some(pass)
}

/// A pass end in unix milliseconds, the unit the site, the data API and signed
/// tokens all use. Kept here so bot and server cannot drift into seconds again.
pub fn pass_expiry(now_ms: i64, days: i64) -> i64 {
    now_ms + days * 86_400_000
}

/// How old signed Telegram data (Mini App init data) may be, in seconds. The
/// signature never expires on its own, so without this a leaked init string
/// would stay a valid credential forever. A day matches the site's login check.
pub const TELEGRAM_INIT_MAX_AGE: i64 = 86_400;

/// The Telegram user id of valid, fresh Mini App init data.
pub fn verify_telegram_init(init_data: &str, token: &str) -> Option<i64> {
    verify_telegram_init_at(init_data, token, chrono::Utc::now().timestamp())
}

/// [`verify_telegram_init`] at a given time (unix seconds), for tests.
pub fn verify_telegram_init_at(init_data: &str, token: &str, now: i64) -> Option<i64> {
    if token.is_empty() || init_data.is_empty() { return None; }
    let mut hash = String::new();
    let mut parts: Vec<(String, String)> = Vec::new();
    for pair in init_data.split('&') {
        let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
        let value = urlencoding_decode(value);
        if key == "hash" { hash = value; } else { parts.push((key.to_string(), value)); }
    }
    parts.sort_by(|a, b| a.0.cmp(&b.0));
    let check = parts.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("\n");
    let mut key = HmacSha256::new_from_slice(b"WebAppData").expect("hmac");
    key.update(token.as_bytes());
    let mut mac = HmacSha256::new_from_slice(&key.finalize().into_bytes()).expect("hmac");
    mac.update(check.as_bytes());
    if !constant_eq(hex::encode(mac.finalize().into_bytes()).as_bytes(), hash.as_bytes()) { return None; }
    let auth_date: i64 = parts.iter().find(|(k, _)| k == "auth_date")?.1.parse().ok()?;
    if (now - auth_date).abs() > TELEGRAM_INIT_MAX_AGE { return None; }
    let user_part = parts.iter().find(|(k, _)| k == "user")?.1.clone();
    let user: serde_json::Value = serde_json::from_str(&user_part).ok()?;
    match user.get("id")?.as_i64() {
        Some(uid) => Some(uid),
        None => { warn!("telegram init data without numeric user id"); None }
    }
}

fn hex_digit(byte: u8) -> Option<u8> {
    (byte as char).to_digit(16).map(|digit| digit as u8)
}

fn urlencoding_decode(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        match bytes[index] {
            // Decode on bytes: slicing the str here could cut a multi-byte
            // character and panic on crafted input such as "%aé".
            b'%' if index + 2 < bytes.len() => {
                match (hex_digit(bytes[index + 1]), hex_digit(bytes[index + 2])) {
                    (Some(high), Some(low)) => { out.push(high << 4 | low); index += 3; }
                    _ => { out.push(bytes[index]); index += 1; }
                }
            }
            b'+' => { out.push(b' '); index += 1; }
            byte => { out.push(byte); index += 1; }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_unknown_bearer() {
        assert!(!authorized(Some("Bearer nope"), &["right".into()]));
        assert!(authorized(Some("Bearer right"), &["right".into()]));
        assert!(!authorized(Some("Bearer "), &["".into()]));
    }

    /// Mini App init data signed like Telegram does (values are left unencoded).
    fn signed_init(fields: &[(&str, &str)], token: &str) -> String {
        let mut sorted: Vec<_> = fields.to_vec();
        sorted.sort();
        let check = sorted.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("\n");
        let mut key = HmacSha256::new_from_slice(b"WebAppData").unwrap();
        key.update(token.as_bytes());
        let mut mac = HmacSha256::new_from_slice(&key.finalize().into_bytes()).unwrap();
        mac.update(check.as_bytes());
        let hash = hex::encode(mac.finalize().into_bytes());
        let query = fields.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("&");
        format!("{query}&hash={hash}")
    }

    #[test]
    fn telegram_init_data_must_be_signed_and_fresh() {
        let now = 1_700_000_000;
        let fresh = signed_init(&[("auth_date", &now.to_string()), ("user", r#"{"id":42}"#)], "tok");
        assert_eq!(verify_telegram_init_at(&fresh, "tok", now + 60), Some(42));
        assert_eq!(verify_telegram_init_at(&fresh, "other", now + 60), None);
        // A captured init string stops working after a day, and so does one dated in the future.
        assert_eq!(verify_telegram_init_at(&fresh, "tok", now + TELEGRAM_INIT_MAX_AGE + 1), None);
        assert_eq!(verify_telegram_init_at(&fresh, "tok", now - TELEGRAM_INIT_MAX_AGE - 1), None);
        // Signed but without auth_date: refused.
        let undated = signed_init(&[("user", r#"{"id":42}"#)], "tok");
        assert_eq!(verify_telegram_init_at(&undated, "tok", now), None);
    }

    #[test]
    fn init_data_decoding_never_panics_on_crafted_escapes() {
        assert_eq!(urlencoding_decode("%aé"), "%aé");
        assert_eq!(urlencoding_decode("%é1"), "%é1");
        assert_eq!(urlencoding_decode("a%20b+c%4"), "a b c%4");
        assert_eq!(urlencoding_decode("%7B%22id%22%3A1%7D"), r#"{"id":1}"#);
        assert_eq!(verify_telegram_init("user=%aé&hash=%", "tok"), None);
    }

    #[test]
    fn passes_are_signed_and_expire() {
        let token = "secret";
        let body = URL_SAFE_NO_PAD.encode(br#"{"uid":7,"plan":"admin","exp":9999999999999}"#);
        let signed = format!("{body}.{}", sign(&body, token));
        let pass = verify_pass(&signed, token, &["admin"]).expect("valid pass");
        assert_eq!(pass.uid, 7);
        assert!(verify_pass(&signed, "other", &["admin"]).is_none());
        let pass = Pass { uid: 9, plan: "max".into(), exp: 9999999999999 };
        assert_eq!(verify_pass(&sign_pass(&pass, token), token, &["max"]).unwrap().uid, 9);
    }

    #[test]
    fn pass_expiry_is_in_milliseconds() {
        let start = 1_800_000_000_000;
        let exp = pass_expiry(start, 30);
        assert_eq!(exp, start + 30 * 86_400_000);
        // A token with that end is valid now and a seconds value would not be.
        let pass = Pass { uid: 9, plan: "max".into(), exp: pass_expiry(chrono::Utc::now().timestamp_millis(), 30) };
        assert!(verify_pass(&sign_pass(&pass, "secret"), "secret", &["max"]).is_some());
        let broken = Pass { uid: 9, plan: "max".into(), exp: chrono::Utc::now().timestamp() + 30 * 86_400 };
        assert!(verify_pass(&sign_pass(&broken, "secret"), "secret", &["max"]).is_none());
    }
}
