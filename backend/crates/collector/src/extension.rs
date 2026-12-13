//! Article extensions: special sources whose posts are rebuilt from their
//! website. Ported from the Python `extension/postillon.py`: the page is
//! fetched (following one redirect), read with CSS selectors, and assembled
//! into a post.

use std::time::Duration;

use reqwest::header::LOCATION;
use scraper::{Html, Selector};

/// Longer posts are cut: only whole paragraphs that still fit are added.
pub const POST_LIMIT: usize = 920;
/// A page that takes longer is skipped.
const FETCH_TIMEOUT: Duration = Duration::from_secs(15);

/// A special source whose posts are rebuilt from its website.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Extension {
    Militarnyi,
    Postillon,
}

/// Source channel ids that have an extension (from the Python processor).
const MILITARNYI: i64 = -1_001_011_817_559;
const POSTILLON: i64 = -1_001_123_527_809;

/// Which extension, if any, handles a source channel.
pub fn extension_for(chat_id: i64) -> Option<Extension> {
    match chat_id {
        MILITARNYI => Some(Extension::Militarnyi),
        POSTILLON => Some(Extension::Postillon),
        _ => None,
    }
}

/// One article read from a source's website.
#[derive(Debug, PartialEq, Eq)]
pub struct Article {
    pub title: String,
    pub paragraphs: Vec<String>,
    /// The first image of the article, when it has one.
    pub photo: Option<String>,
}

/// Fetch an article page, following one redirect like the Python extension.
/// None on any transport, status or decoding failure.
pub async fn fetch_article(http: &reqwest::Client, url: &str) -> Option<String> {
    let mut response = http.get(url).timeout(FETCH_TIMEOUT).send().await.ok()?;
    if response.status().is_redirection()
        && let Some(location) = response
            .headers()
            .get(LOCATION)
            .and_then(|value| value.to_str().ok())
            .map(str::to_string)
    {
        response = http.get(location).timeout(FETCH_TIMEOUT).send().await.ok()?;
    }
    if !response.status().is_success() {
        return None;
    }
    response.text().await.ok()
}

/// Read the Postillon-style article: the entry title, the body paragraphs and
/// its first image. None when the page has no title.
pub fn parse_article(html: &str) -> Option<Article> {
    let doc = Html::parse_document(html);
    let selector = |css: &str| Selector::parse(css).ok();
    let title_selector = selector("h1.entry-title")?;
    let title = doc
        .select(&title_selector)
        .next()?
        .text()
        .collect::<String>()
        .trim()
        .to_string();
    let photo_selector = selector("div.post-body.entry-content img")?;
    let photo = doc
        .select(&photo_selector)
        .next()
        .and_then(|img| img.value().attr("src"))
        .map(str::to_string);
    let paragraph_selector = selector("div.post-body.entry-content p")?;
    let paragraphs = doc
        .select(&paragraph_selector)
        .map(|p| p.text().collect::<String>().trim().to_string())
        .filter(|text| !text.is_empty())
        .collect();
    Some(Article { title, paragraphs, photo })
}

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

    #[test]
    fn reads_title_paragraphs_and_photo() {
        let html = r#"
            <html><body><main><div>
            <h1 class="entry-title"> Big news </h1>
            <div class="post-body entry-content">
                <img src="https://example.org/a.jpg">
                <p>First part.</p>
                <p>   </p>
                <p>Second <b>part</b>.</p>
            </div>
            </div></main></body></html>"#;
        let article = parse_article(html).expect("article");
        assert_eq!(article.title, "Big news");
        assert_eq!(article.paragraphs, vec!["First part.", "Second part."]);
        assert_eq!(article.photo.as_deref(), Some("https://example.org/a.jpg"));
    }

    #[test]
    fn a_page_without_a_title_is_not_an_article() {
        assert!(parse_article("<html><body><main><div><p>hi</p></div></main></body></html>").is_none());
    }

    #[test]
    fn only_known_sources_have_an_extension() {
        assert_eq!(extension_for(-1_001_011_817_559), Some(Extension::Militarnyi));
        assert_eq!(extension_for(-1_001_123_527_809), Some(Extension::Postillon));
        assert_eq!(extension_for(-1_002_000_000_000), None);
    }
}
