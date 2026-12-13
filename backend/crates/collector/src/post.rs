//! The posting decision, ported from the Python processor: how a post is
//! delivered to its destination and which message a reply threads to.

/// How a post reaches its destination channel.
#[derive(Debug, PartialEq, Eq)]
pub enum PostMethod {
    /// An album is copied as a whole group.
    CopyMediaGroup,
    /// Plain text is sent as a message.
    SendText,
    /// Anything else (photos, videos, documents) is copied.
    CopyMedia,
}

/// Choose the delivery method: albums as a group, text as text, the rest as media.
pub fn post_method(is_media_group: bool, has_text: bool) -> PostMethod {
    if is_media_group {
        PostMethod::CopyMediaGroup
    } else if has_text {
        PostMethod::SendText
    } else {
        PostMethod::CopyMedia
    }
}

/// A stored post: where it went and which message it became.
pub struct Posted {
    pub destination: Option<i64>,
    pub message_id: i64,
}

/// The destination message a forwarded reply should thread to: the post that
/// the replied-to backup message became, but only when it went to the same
/// destination.
pub fn reply_target(
    replied_backup: Option<&Posted>,
    replied_dest: Option<&Posted>,
    destination: i64,
) -> Option<i64> {
    replied_backup?;
    let dest = replied_dest?;
    (dest.destination == Some(destination)).then_some(dest.message_id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picks_the_delivery_method() {
        assert_eq!(post_method(true, true), PostMethod::CopyMediaGroup);
        assert_eq!(post_method(true, false), PostMethod::CopyMediaGroup);
        assert_eq!(post_method(false, true), PostMethod::SendText);
        assert_eq!(post_method(false, false), PostMethod::CopyMedia);
    }

    #[test]
    fn threads_replies_only_to_the_same_destination() {
        let backup = Posted { destination: None, message_id: 5 };
        let dest = Posted { destination: Some(7), message_id: 55 };
        assert_eq!(reply_target(Some(&backup), Some(&dest), 7), Some(55));
        assert_eq!(reply_target(Some(&backup), Some(&dest), 8), None);
        assert_eq!(reply_target(None, Some(&dest), 7), None);
        assert_eq!(reply_target(Some(&backup), None, 7), None);
    }
}
