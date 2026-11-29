"""/start, including the website's `?start=login` deep link."""
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, LoginUrl, Update
from telegram.ext import CommandHandler, ContextTypes

from settings.config import SITE_URL


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    args = context.args or []
    if args and args[0] == "login":
        await update.message.reply_text(
            "Welcome back. Tap below to securely sign in to MilitärNews with Telegram.",
            reply_markup=InlineKeyboardMarkup.from_button(
                InlineKeyboardButton(
                    "🔐 Log in to MilitärNews",
                    login_url=LoginUrl(url=f"{SITE_URL}/auth/telegram/callback"),
                )
            ),
        )
        return
    await update.message.reply_text(f"MilitärNews login bot. Open {SITE_URL}/login to sign in.")


def register_start(application) -> None:
    application.add_handler(CommandHandler("start", start))
