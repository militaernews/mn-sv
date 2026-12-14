//! Post formatting for the destination channels, ported from the Python
//! processor's `format_text`: the text, a source line with the channel's
//! countries as flags, backup/invite/detail links and the destination footer.
//!
//! Length checking happens before this: the function only assembles.

const REGIONAL_A: u32 = 0x1F1E6;

fn is_regional(c: char) -> bool {
    (REGIONAL_A..REGIONAL_A + 26).contains(&(c as u32))
}

fn code_to_flag(code: &str) -> Option<String> {
    let letters: Vec<char> = code.trim().to_uppercase().chars().collect();
    if letters.len() != 2 || !letters.iter().all(|c| c.is_ascii_alphabetic()) {
        return None;
    }
    Some(letters.iter().map(|&c| char::from_u32(REGIONAL_A + c as u32 - 'A' as u32).unwrap()).collect())
}

/// The stored region value as flags for display: flags are kept, ISO codes
/// become their flags, anything else is returned unchanged.
pub fn region_flags(value: &str) -> String {
    let raw = value.trim();
    if raw.is_empty() {
        return String::new();
    }
    if raw.chars().filter(|&c| is_regional(c)).count() >= 2 {
        return raw.to_string();
    }
    let tokens: Vec<&str> = raw.split(|c: char| c == ',' || c == ';' || c.is_whitespace()).filter(|t| !t.is_empty()).collect();
    let flags: Vec<Option<String>> = tokens.iter().map(|token| code_to_flag(token)).collect();
    if !tokens.is_empty() && flags.iter().all(Option::is_some) {
        return flags.into_iter().flatten().collect();
    }
    raw.to_string()
}

/// What the source line needs to know about the channel.
pub struct SourceLine<'a> {
    pub display_name: &'a str,
    /// Stored region value: flags or ISO codes.
    pub bias: Option<&'a str>,
    pub username: Option<&'a str>,
    pub invite: Option<&'a str>,
    pub detail_id: Option<i64>,
}

/// Assemble a post: text, source line with country flags and links, footer.
pub fn format_post(
    text: &str,
    message_link: &str,
    source: &SourceLine,
    backup_id: i64,
    footer: Option<&str>,
) -> String {
    let mut out = format!(
        "{text}\n\nQuelle: <a href='{message_link}'>{name}",
        name = source.display_name
    );
    if let Some(bias) = source.bias {
        let flags = region_flags(bias);
        if !flags.is_empty() {
            out.push(' ');
            out.push_str(&flags);
        }
    }
    out.push_str(&format!("</a> |<a href='https://t.me/nn_backup/{backup_id}'> 💾 </a>"));
    if source.username.is_none() && let Some(invite) = source.invite {
        out.push_str(&format!("|<a href='https://t.me/+{invite}'> 🔗️ </a>"));
    }
    if let Some(detail) = source.detail_id {
        out.push_str(&format!("|<a href='https://t.me/nn_sources/{detail}'> ℹ️ </a>"));
    }
    if let Some(footer) = footer {
        out.push_str(footer);
    }
    out
}

/// Shorten a post text to `max` characters, preferring a sentence end past
/// 60% of the budget and otherwise the last word break; an ellipsis marks
/// the cut. Used to keep a translated caption plus its source line and
/// footer inside Telegram's 1024-char caption limit.
pub fn truncate(text: &str, max: usize) -> String {
    if text.chars().count() <= max {
        return text.to_string();
    }
    let budget = max.saturating_sub(4);
    let prefix: String = text.chars().take(budget).collect();
    let cut = [". ", "! ", "? ", "\n\n", "\n"]
        .iter()
        .filter_map(|sep| prefix.rfind(sep).map(|i| i + sep.len()))
        .max()
        .filter(|&i| i > budget * 3 / 5)
        .or_else(|| prefix.rfind(' ').map(|i| i + 1))
        .unwrap_or(prefix.len());
    format!("{} ...", prefix[..cut.min(prefix.len())].trim_end())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn source() -> SourceLine<'static> {
        SourceLine {
            display_name: "Example News",
            bias: Some("🇩🇪"),
            username: Some("example"),
            invite: None,
            detail_id: None,
        }
    }

    #[test]
    fn flags_are_kept_and_codes_become_flags() {
        assert_eq!(region_flags("🇺🇦"), "🇺🇦");
        assert_eq!(region_flags("UA"), "🇺🇦");
        assert_eq!(region_flags("SD RU"), "🇸🇩🇷🇺");
        assert_eq!(region_flags("ua,ru"), "🇺🇦🇷🇺");
        assert_eq!(region_flags("pro-Kremlin"), "pro-Kremlin");
        assert_eq!(region_flags(""), "");
    }

    #[test]
    fn assembles_text_source_line_and_links() {
        let out = format_post("Hello world", "https://t.me/src/7", &source(), 99, None);
        assert_eq!(
            out,
            "Hello world\n\nQuelle: <a href='https://t.me/src/7'>Example News 🇩🇪</a> |<a href='https://t.me/nn_backup/99'> 💾 </a>"
        );
    }

    #[test]
    fn adds_invite_only_without_username_and_detail_when_known() {
        let mut s = source();
        s.username = None;
        s.invite = Some("AbCdEf");
        s.detail_id = Some(12);
        let out = format_post("x", "https://t.me/c/1/2", &s, 3, Some("\n\nFooter"));
        assert!(out.contains("|<a href='https://t.me/+AbCdEf'> 🔗️ </a>"));
        assert!(out.contains("|<a href='https://t.me/nn_sources/12'> ℹ️ </a>"));
        assert!(out.ends_with("\n\nFooter"));
    }

    #[test]
    fn truncate_respects_the_budget() {
        assert_eq!(truncate("short", 10), "short");
        let long = "First sentence here. Second sentence follows with quite a few more words in it.";
        let cut = truncate(long, 40);
        assert!(cut.chars().count() <= 40, "{cut}");
        assert!(cut.starts_with("First sentence here."), "{cut}");
        let words = truncate(&"word ".repeat(30), 25);
        assert!(words.chars().count() <= 25, "{words}");
        assert!(words.ends_with(" ..."), "{words}");
    }

    #[test]
    fn no_bias_means_no_trailing_space() {
        let mut s = source();
        s.bias = None;
        let out = format_post("x", "l", &s, 1, None);
        assert!(out.contains(">Example News</a>"));
    }
}
