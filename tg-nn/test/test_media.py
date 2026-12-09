"""Media kind of a post, for the history chart's colours."""

from types import SimpleNamespace

from bot.collector.engagement import media_kind


def message(**fields):
    base = {
        "photo": None,
        "sticker": None,
        "video": None,
        "video_note": None,
        "animation": None,
        "document": None,
    }
    base.update(fields)
    return SimpleNamespace(**base)


def test_photo_and_sticker_are_images():
    assert media_kind(message(photo=object())) == "image"
    assert media_kind(message(sticker=object())) == "image"


def test_video_kinds_are_videos():
    assert media_kind(message(video=object())) == "video"
    assert media_kind(message(video_note=object())) == "video"
    assert media_kind(message(animation=object())) == "video"


def test_documents_follow_their_mime_type():
    assert media_kind(message(document=SimpleNamespace(mime_type="video/mp4"))) == "video"
    assert media_kind(message(document=SimpleNamespace(mime_type="image/png"))) == "image"
    assert media_kind(message(document=SimpleNamespace(mime_type="application/pdf"))) == "text"


def test_plain_posts_are_text():
    assert media_kind(message()) == "text"
