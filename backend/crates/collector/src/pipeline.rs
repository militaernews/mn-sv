//! The message pipeline, ported from the Python processor's
//! `process_message_logic`: decide what a backup message becomes, then build
//! the ready post from the cleaned text, routing answer and delivery method.

use crate::delivery::{Ready};
use crate::extension::Extension;
use crate::giveaway::{self, Facts as GiveawayFacts, Step as GiveawayStep};
use crate::post::PostMethod;

/// What the pipeline decided to do with one message.
#[derive(Debug, PartialEq, Eq)]
pub enum Plan {
    /// Forward the giveaway and post its source line.
    Giveaway,
    /// Rebuild the post from the source's website.
    Extension(Extension),
    /// Clean, route, format and deliver.
    Post,
    /// Leave it alone.
    Skip(Skip),
}

/// Why a message was left alone.
#[derive(Debug, PartialEq, Eq)]
pub enum Skip {
    /// Not a forward of a channel post.
    NotAForward,
    /// Seen moments ago.
    Duplicate,
    /// Already posted (or the giveaway was).
    AlreadyPosted,
    /// The source is unknown or inactive.
    SourceInactive,
}

/// What the decision needs to know, gathered by the caller.
pub struct Facts {
    pub is_forward: bool,
    pub duplicate: bool,
    pub already_posted: bool,
    pub source_active: bool,
    pub extension: Option<Extension>,
    pub giveaway: GiveawayFacts,
}

/// Apply the steps in the Python order: giveaway first, then forward,
/// duplicate, already posted, source, extension, and finally the normal post.
pub fn plan(facts: &Facts) -> Plan {
    match giveaway::step(&facts.giveaway) {
        GiveawayStep::Handle => return Plan::Giveaway,
        GiveawayStep::AlreadyHandled => return Plan::Skip(Skip::AlreadyPosted),
        GiveawayStep::Skip => {}
    }
    if !facts.is_forward {
        return Plan::Skip(Skip::NotAForward);
    }
    if facts.duplicate {
        return Plan::Skip(Skip::Duplicate);
    }
    if facts.already_posted {
        return Plan::Skip(Skip::AlreadyPosted);
    }
    if !facts.source_active {
        return Plan::Skip(Skip::SourceInactive);
    }
    if let Some(extension) = facts.extension {
        return Plan::Extension(extension);
    }
    Plan::Post
}

/// The ready post for a message: text as text, albums as a group, the rest as
/// media. Media and albums carry the formatted text as their caption so the
/// destination sees the translated post, not the source-language original.
pub fn ready(method: PostMethod, text: String, backup_ids: Vec<i32>) -> Ready {
    match method {
        PostMethod::SendText => Ready::Text(text),
        PostMethod::CopyMediaGroup => Ready::Album(backup_ids, text),
        PostMethod::CopyMedia => Ready::Media(backup_ids, text),
    }
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;
    use std::sync::Mutex;

    use super::*;
    use crate::debloat::{Cleaned, clean};
    use crate::delivery::{Deliverer, Target, deliver};
    use crate::post::post_method;
    use crate::route::{pick_answer, route};

    fn facts() -> Facts {
        Facts {
            is_forward: true,
            duplicate: false,
            already_posted: false,
            source_active: true,
            extension: None,
            giveaway: GiveawayFacts {
                destination: None,
                is_giveaway: false,
                is_forward: true,
                source_active: true,
                already_posted: false,
            },
        }
    }

    #[test]
    fn steps_run_in_the_python_order() {
        assert_eq!(plan(&facts()), Plan::Post);
        assert_eq!(plan(&Facts { is_forward: false, ..facts() }), Plan::Skip(Skip::NotAForward));
        assert_eq!(plan(&Facts { duplicate: true, ..facts() }), Plan::Skip(Skip::Duplicate));
        assert_eq!(plan(&Facts { already_posted: true, ..facts() }), Plan::Skip(Skip::AlreadyPosted));
        assert_eq!(plan(&Facts { source_active: false, ..facts() }), Plan::Skip(Skip::SourceInactive));
        assert_eq!(
            plan(&Facts { extension: Some(Extension::Postillon), ..facts() }),
            Plan::Extension(Extension::Postillon)
        );
        // The duplicate check comes before the extension.
        assert_eq!(
            plan(&Facts { duplicate: true, extension: Some(Extension::Militarnyi), ..facts() }),
            Plan::Skip(Skip::Duplicate)
        );
    }

    #[test]
    fn a_handled_giveaway_wins_over_everything() {
        let giveaway = GiveawayFacts {
            destination: Some(7),
            is_giveaway: true,
            is_forward: true,
            source_active: true,
            already_posted: false,
        };
        assert_eq!(plan(&Facts { is_forward: true, giveaway, ..facts() }), Plan::Giveaway);
        // Even a non-forward message is checked for giveaways first, like Python.
        assert_eq!(plan(&Facts { is_forward: false, giveaway, ..facts() }), Plan::Giveaway);
        let done = GiveawayFacts { already_posted: true, ..giveaway };
        assert_eq!(plan(&Facts { giveaway: done, ..facts() }), Plan::Skip(Skip::AlreadyPosted));
    }

    #[derive(Default)]
    struct Recorder {
        calls: Mutex<Vec<String>>,
    }

    impl Deliverer for Recorder {
        async fn send_text(&self, destination: i64, text: &str, reply_to: Option<i32>) -> anyhow::Result<i32> {
            self.calls.lock().unwrap().push(format!("text {destination} {text} reply={reply_to:?}"));
            Ok(1)
        }

        async fn forward(&self, destination: i64, backup: i64, ids: &[i32], _reply: Option<i32>) -> anyhow::Result<i32> {
            self.calls.lock().unwrap().push(format!("forward {destination} from {backup} {ids:?}"));
            Ok(2)
        }

        async fn copy_media(
            &self,
            destination: i64,
            backup: i64,
            ids: &[i32],
            caption: &str,
            _reply: Option<i32>,
        ) -> anyhow::Result<i32> {
            self.calls
                .lock()
                .unwrap()
                .push(format!("copy {destination} from {backup} {ids:?} caption={caption}"));
            Ok(3)
        }
    }

    #[tokio::test]
    async fn a_text_post_is_cleaned_routed_and_delivered() {
        // debloat -> route -> ready -> deliver, as the processor chains them.
        let Cleaned::Text(text) = clean("Headline <b>x</b>", &[], None, 3) else {
            panic!("text expected")
        };
        let destinations = HashMap::from([("ukraine".to_string(), 5)]);
        let answer = pick_answer(vec![None, Some(("ukraine".to_string(), 0.9))]);
        let destination = route(answer.as_ref().map(|(r, c)| (r.as_str(), *c)), &destinations, 9);
        let ready = ready(post_method(false, true), text, vec![]);
        let rec = Recorder::default();
        deliver(&rec, &ready, Target { destination, backup: 1, reply_to: None }).await.unwrap();
        assert_eq!(rec.calls.lock().unwrap().clone(), vec!["text 5 Headline x reply=None"]);
    }
}
