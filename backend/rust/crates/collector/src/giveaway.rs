//! Giveaway handling, ported from the Python processor: a giveaway forwarded
//! into the backup channel is forwarded on to one destination, with a source
//! line posted under it.

use crate::format::region_flags;

/// What to do with a message that may be a giveaway.
#[derive(Debug, PartialEq, Eq)]
pub enum Step {
    /// Not a giveaway, no destination configured, or the source is unknown or inactive.
    Skip,
    /// This giveaway already went to the destination; nothing to do.
    AlreadyHandled,
    /// Forward it and post the source line.
    Handle,
}

/// What the decision needs to know.
#[derive(Debug, Clone, Copy)]
pub struct Facts {
    /// Where giveaways go; none means the feature is off.
    pub destination: Option<i64>,
    pub is_giveaway: bool,
    pub is_forward: bool,
    pub source_active: bool,
    /// The source post was already posted to the giveaway destination.
    pub already_posted: bool,
}

/// Decide what happens to a message: the Python order matters - an already
/// posted giveaway counts as handled even if its source went inactive.
pub fn step(facts: &Facts) -> Step {
    if facts.destination.is_none() || !facts.is_giveaway || !facts.is_forward {
        return Step::Skip;
    }
    if facts.already_posted {
        return Step::AlreadyHandled;
    }
    if !facts.source_active {
        return Step::Skip;
    }
    Step::Handle
}

/// The source shown under a forwarded giveaway.
pub struct Source<'a> {
    pub display_name: &'a str,
    /// Stored region value: flags or ISO codes.
    pub bias: Option<&'a str>,
    pub username: Option<&'a str>,
    pub invite: Option<&'a str>,
    pub detail_id: Option<i64>,
}

/// The line posted under the forwarded giveaway, linking back to the post.
pub fn detail_text(message_link: &str, source: &Source) -> String {
    let mut out = format!(
        "Giveaway von: <a href='{message_link}'>{name}",
        name = source.display_name
    );
    if let Some(bias) = source.bias {
        let flags = region_flags(bias);
        if !flags.is_empty() {
            out.push(' ');
            out.push_str(&flags);
        }
    }
    out.push_str("</a>");
    if source.username.is_none() && let Some(invite) = source.invite {
        out.push_str(&format!(" | <a href='https://t.me/+{invite}'>🔗</a>"));
    }
    if let Some(detail) = source.detail_id {
        out.push_str(&format!(" | <a href='https://t.me/nn_sources/{detail}'>ℹ️</a>"));
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn facts() -> Facts {
        Facts {
            destination: Some(7),
            is_giveaway: true,
            is_forward: true,
            source_active: true,
            already_posted: false,
        }
    }

    #[test]
    fn only_active_forwarded_giveaways_with_a_destination_are_handled() {
        assert_eq!(step(&facts()), Step::Handle);
        assert_eq!(step(&Facts { destination: None, ..facts() }), Step::Skip);
        assert_eq!(step(&Facts { is_giveaway: false, ..facts() }), Step::Skip);
        assert_eq!(step(&Facts { is_forward: false, ..facts() }), Step::Skip);
        assert_eq!(step(&Facts { source_active: false, ..facts() }), Step::Skip);
    }

    #[test]
    fn an_already_posted_giveaway_counts_as_handled() {
        let done = Facts { already_posted: true, ..facts() };
        assert_eq!(step(&done), Step::AlreadyHandled);
        // Even when the source is no longer active.
        assert_eq!(step(&Facts { source_active: false, ..done }), Step::AlreadyHandled);
    }

    #[test]
    fn the_source_line_has_flags_and_optional_links() {
        let base = Source {
            display_name: "Example",
            bias: Some("UA"),
            username: Some("example"),
            invite: None,
            detail_id: None,
        };
        assert_eq!(
            detail_text("https://t.me/x/1", &base),
            "Giveaway von: <a href='https://t.me/x/1'>Example 🇺🇦</a>"
        );
        let more = Source {
            username: None,
            invite: Some("AbC"),
            detail_id: Some(9),
            ..base
        };
        assert_eq!(
            detail_text("l", &more),
            "Giveaway von: <a href='l'>Example 🇺🇦</a> | <a href='https://t.me/+AbC'>🔗</a> | <a href='https://t.me/nn_sources/9'>ℹ️</a>"
        );
    }
}
