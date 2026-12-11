"""Forward-metadata helpers for kurigram.

kurigram deprecates ``Message.forward_from_chat``, ``forward_from_message_id`` and
``forward_date`` in favour of ``Message.forward_origin``. These wrappers keep the call
sites readable and also accept plain objects (the collector tests use ``SimpleNamespace``).
"""

from __future__ import annotations

from typing import Optional

from pyrogram.types import Chat, Message

__all__ = ["forwarded_chat", "forwarded_message_id", "is_forwarded"]


def forwarded_chat(message: Message) -> Optional[Chat]:
    """The chat this message was forwarded from, like the old ``forward_from_chat``.

    ``forward_origin`` is a ``MessageOriginChannel`` for channel forwards (``chat``),
    a ``MessageOriginChat`` for chat forwards (``sender_chat``) and not a chat at all
    for forwards from users, which is why this returns ``None`` there.
    """
    origin = getattr(message, "forward_origin", None)
    if origin is None:
        return None
    chat = getattr(origin, "chat", None)
    if chat is None:
        chat = getattr(origin, "sender_chat", None)
    return chat


def forwarded_message_id(message: Message) -> Optional[int]:
    """The original message id of a channel forward, else ``None``."""
    origin = getattr(message, "forward_origin", None)
    if origin is None:
        return None
    return getattr(origin, "message_id", None)


def is_forwarded(message: Message) -> bool:
    """Whether the message carries a forward origin at all (replaces ``forward_date``)."""
    return getattr(message, "forward_origin", None) is not None
