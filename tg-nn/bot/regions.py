"""Region display for forwarded posts.

A source's `bias` holds the countries it reports for, either as flag emoji
("🇺🇦", "🇸🇩🇷🇺") or as ISO 3166-1 alpha-2 codes ("UA", "SD RU"). Flags are what
readers should see, so codes are turned back into flags here; anything else
(free text) is left untouched.
"""

from __future__ import annotations

REGIONAL_A = 0x1F1E6


def _is_regional(char: str) -> bool:
    return REGIONAL_A <= ord(char) < REGIONAL_A + 26


def _code_to_flag(code: str) -> str | None:
    code = code.strip().upper()
    if len(code) != 2 or not code.isalpha() or not code.isascii():
        return None
    return "".join(chr(REGIONAL_A + ord(letter) - ord("A")) for letter in code)


def display_bias(value: str | None) -> str:
    """The stored region value as flags for display, or unchanged when it is not a region."""
    raw = (value or "").strip()
    if not raw:
        return ""
    # Already flags (one or more): keep them exactly as stored.
    if sum(1 for char in raw if _is_regional(char)) >= 2:
        return raw
    tokens = [token for token in raw.replace(",", " ").replace(";", " ").split() if token]
    flags = [_code_to_flag(token) for token in tokens]
    if tokens and all(flags):
        return "".join(flag for flag in flags if flag)
    return raw
