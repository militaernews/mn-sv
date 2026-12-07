from bot.regions import display_bias


def test_flags_are_kept():
    assert display_bias("🇺🇦") == "🇺🇦"
    assert display_bias("🇸🇩🇷🇺") == "🇸🇩🇷🇺"


def test_codes_become_flags():
    assert display_bias("UA") == "🇺🇦"
    assert display_bias("ua") == "🇺🇦"
    assert display_bias("SD RU") == "🇸🇩🇷🇺"
    assert display_bias("UA,RU") == "🇺🇦🇷🇺"


def test_other_values_stay():
    assert display_bias("") == ""
    assert display_bias(None) == ""
    assert display_bias("pro-Kremlin") == "pro-Kremlin"
    assert display_bias("UA pro-Kremlin") == "UA pro-Kremlin"
