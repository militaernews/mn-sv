//! Article extensions: special sources whose posts are rebuilt from their
//! website. Ported from the Python `extension/postillon.py` (fetching stays in
//! the caller; this module only assembles the text).

/// Longer posts are cut: only whole paragraphs that still fit are added.
pub const POST_LIMIT: usize = 920;

/// Assemble a post from an article: a bold title, then every paragraph that is
/// neither empty nor boilerplate while the whole stays under [`POST_LIMIT`]
/// characters, ending with a read-more link.
pub fn assemble(title: &str, paragraphs: &[String], url: &str, bloat: &[&str]) -> String {
    let mut out = format!("<b>{title}</b>");
    let mut length = title.chars().count() + "<b></b>".len();
    for paragraph in paragraphs {
        let text = paragraph.trim();
        if text.is_empty() || bloat.contains(&text) {
            continue;
        }
        let added = text.chars().count() + "\n\n".len();
        if length + added < POST_LIMIT {
            out.push_str("\n\n");
            out.push_str(text);
            length += added;
        }
    }
    out.push_str(&format!("\n\n<a href='{url}'>Mehr lesen...</a>"));
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_title_paragraphs_and_the_link() {
        let got = assemble(
            "Big news",
            &["First part.".into(), "Second part.".into()],
            "https://example.org/a",
            &[],
        );
        assert_eq!(
            got,
            "<b>Big news</b>\n\nFirst part.\n\nSecond part.\n\n<a href='https://example.org/a'>Mehr lesen...</a>"
        );
    }

    #[test]
    fn skips_empty_and_boilerplate_paragraphs() {
        let got = assemble(
            "T",
            &["".into(), "   ".into(), "Mehr zum Thema:".into(), "Real text.".into()],
            "u",
            &["Mehr zum Thema:"],
        );
        assert!(!got.contains("Mehr zum Thema:"));
        assert!(got.contains("Real text."));
        assert_eq!(got.matches("\n\n").count(), 2);
    }

    #[test]
    fn stops_before_the_limit() {
        let long = "x".repeat(POST_LIMIT - 40);
        let too_long = "y".repeat(100);
        let got = assemble("T", &[long.clone(), too_long.clone()], "u", &[]);
        assert!(got.contains(&long));
        assert!(!got.contains(&too_long));
        // The link is always there, even past the limit.
        assert!(got.ends_with("Mehr lesen...</a>"));
    }
}
