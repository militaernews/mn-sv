"""Auth bot for @MilitaerBot: /start login and admin-only /set_cmd."""

from __future__ import annotations

import logging
import os
from pathlib import Path

from telegram import (
    Bot,
    BotCommand,
    BotCommandScopeChat,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    InputProfilePhotoStatic,
    LoginUrl,
    Update,
)
from telegram.error import BadRequest, TelegramError
from telegram.ext import Application, CallbackContext, CommandHandler

TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
SITE = os.getenv("MN_SITE_URL", "https://militaernews.vercel.app").rstrip("/")
BOT_NAME = os.getenv("MN_BOT_NAME", "MilitärNews")
PHOTO = Path(os.getenv("MN_BOT_PHOTO", "/app/server/assets/militaerbot.jpg"))
ADMINS = {
    int(part)
    for part in os.getenv("ADMIN_TELEGRAM_IDS", "").replace("[", "").replace("]", "").split(",")
    if part.strip().isdigit()
}
logger = logging.getLogger(__name__)

PUBLIC_COMMANDS = (("start", "Open the MilitärNews login page"),)
ADMIN_COMMANDS = PUBLIC_COMMANDS + (("set_cmd", "Refresh name, photo and commands"),)


async def start(update: Update, context: CallbackContext) -> None:
    args = context.args or []
    if args and args[0] == "login":
        await update.message.reply_text(
            "Welcome back. Tap below to securely sign in to MilitärNews with Telegram.",
            reply_markup=InlineKeyboardMarkup.from_button(
                InlineKeyboardButton(
                    "🔐 Log in to MilitärNews",
                    login_url=LoginUrl(url=f"{SITE}/auth/telegram/callback"),
                )
            ),
        )
        return
    await update.message.reply_text(f"MilitärNews login bot. Open {SITE}/login to sign in.")


async def apply_profile(bot: Bot, admin_chat_id: int | None = None) -> tuple[list[str], list[str]]:
    """Set commands, name and photo; return (updated, failed) field names."""
    done: list[str] = []
    failed: list[str] = []

    try:
        await bot.delete_my_commands()
        await bot.set_my_commands([BotCommand(cmd, text) for cmd, text in PUBLIC_COMMANDS])
        if admin_chat_id is not None:
            await bot.set_my_commands(
                [BotCommand(cmd, text) for cmd, text in ADMIN_COMMANDS],
                scope=BotCommandScopeChat(chat_id=admin_chat_id),
            )
        done.append("commands")
    except (BadRequest, TelegramError) as error:
        logger.warning("Could not set commands: %s", error)
        failed.append("commands")

    try:
        if (await bot.get_my_name()).name != BOT_NAME:
            await bot.set_my_name(BOT_NAME)
        done.append("name")
    except (BadRequest, TelegramError) as error:
        logger.warning("Could not set name: %s", error)
        failed.append("name")

    try:
        with PHOTO.open("rb") as image:
            await bot.set_my_profile_photo(InputProfilePhotoStatic(image))
        done.append("photo")
    except (OSError, BadRequest, TelegramError) as error:
        logger.warning("Could not set profile photo from %s: %s", PHOTO, error)
        failed.append("photo")

    return done, failed


async def set_cmd(update: Update, context: CallbackContext) -> None:
    """Admin-only refresh of the bot's name, photo and command menu."""
    if update.effective_user.id not in ADMINS:
        await update.message.reply_text("Only administrators can change the bot's profile.")
        return
    done, failed = await apply_profile(context.bot, update.effective_chat.id)
    summary = "Bot profile updated: " + ", ".join(done) + "." if done else "Nothing was updated."
    if failed:
        summary += "\nCould not update: " + ", ".join(failed) + " (see bot logs)."
    await update.message.reply_text(summary)


async def post_init(application: Application) -> None:
    """Keep the profile in sync on every start."""
    done, failed = await apply_profile(application.bot)
    logger.info("Bot profile applied: updated=%s failed=%s", done, failed)
    for admin_id in ADMINS:
        try:
            await application.bot.set_my_commands(
                [BotCommand(cmd, text) for cmd, text in ADMIN_COMMANDS],
                scope=BotCommandScopeChat(chat_id=admin_id),
            )
        except (BadRequest, TelegramError) as error:
            logger.warning("Could not set admin commands for %s: %s", admin_id, error)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    # httpx logs request URLs containing the bot token at INFO - keep it quiet.
    logging.getLogger('httpx').setLevel(logging.WARNING)
    app = Application.builder().token(TOKEN).post_init(post_init).build()
    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("set_cmd", set_cmd))
    app.run_polling()
