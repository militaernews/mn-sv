"""/start, including the website's `?start=login` and `?start=webapp` deep links."""
import logging

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, LoginUrl, Update, WebAppInfo
from telegram.error import BadRequest, TelegramError
from telegram.ext import CommandHandler, ContextTypes

from settings.config import SITE_URL

logger = logging.getLogger(__name__)

WEBAPP_URL = f"{SITE_URL}/auth/webapp"


def webapp_button(label: str = "Open MilitärNews") -> InlineKeyboardMarkup:
    """Mini App buttons need no BotFather domain and always work."""
    return InlineKeyboardMarkup.from_button(
        InlineKeyboardButton(label, web_app=WebAppInfo(WEBAPP_URL))
    )


async def _send_login_url(update: Update) -> None:
    """Optional second button; a missing BotFather domain must not block the reply."""
    try:
        await update.message.reply_text(
            "Prefer a browser window? Sign in with Telegram:",
            reply_markup=InlineKeyboardMarkup.from_button(
                InlineKeyboardButton(
                    "🔐 Log in to MilitärNews",
                    login_url=LoginUrl(url=f"{SITE_URL}/auth/telegram/callback"),
                )
            ),
        )
    except (BadRequest, TelegramError) as error:
        logger.warning("LoginUrl unavailable (set /setdomain in BotFather): %s", error)


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    args = context.args or []
    if args and args[0].startswith("report_"):
        ref = args[0][len("report_") :][:32]
        if not ref.replace("_", "").isalnum():
            ref = "unknown"
        await update.message.reply_text(
            "MilitärNews error report\n\n"
            f"Ref: {ref}\n"
            f"Status: reported from {SITE_URL}\n\n"
            "Copy this message into the support channel: @MilitaernewsKontakt",
            reply_markup=InlineKeyboardMarkup.from_button(
                InlineKeyboardButton(
                    "Open support channel",
                    url="https://t.me/MilitaernewsKontakt",
                )
            ),
        )
        return
    if args and args[0] in ("login", "webapp"):
        await update.message.reply_text(
            "Welcome back. Tap below to open MilitärNews inside Telegram, signed in with your "
            "Telegram account.",
            reply_markup=webapp_button("🔐 Open MilitärNews WebApp"),
        )
        await _send_login_url(update)
        return
    await update.message.reply_text(
        f"MilitärNews login bot. Open {SITE_URL}/login to sign in.",
        reply_markup=webapp_button(),
    )


async def webapp_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(
        "Open MilitärNews inside Telegram, signed in with your account.",
        reply_markup=webapp_button(),
    )


def register_start(application) -> None:
    application.add_handler(CommandHandler("start", start))
    application.add_handler(CommandHandler("webapp", webapp_command))
