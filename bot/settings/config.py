"""Environment settings for the @MilitaerBot auth bot."""
from os import getenv
from pathlib import Path

from ptbkit import admin_ids

TOKEN: str = getenv("TELEGRAM_BOT_TOKEN", "")
SITE_URL: str = getenv("MN_SITE_URL", "https://militaernews.vercel.app").rstrip("/")
BOT_NAME: str = getenv("MN_BOT_NAME", "MilitärNews")
PROFILE_PHOTO: Path = Path(
    getenv("MN_BOT_PHOTO", str(Path(__file__).resolve().parents[1] / "res" / "militaerbot.jpg"))
)
ADMINS = admin_ids(getenv("ADMIN_TELEGRAM_IDS"))
