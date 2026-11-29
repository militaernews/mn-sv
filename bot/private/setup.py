"""Admin-only /set_cmd: keep commands, name and profile photo in sync."""
import logging

from telegram import (
    Bot,
    BotCommand,
    BotCommandScopeChat,
    InputProfilePhotoStatic,
    MenuButtonWebApp,
    Update,
    WebAppInfo,
)
from telegram.error import BadRequest, TelegramError
from telegram.ext import CommandHandler, ContextTypes

from settings.config import ADMINS, BOT_NAME, PROFILE_PHOTO, SITE_URL

logger = logging.getLogger(__name__)

PUBLIC_COMMANDS = (
    ("start", "Open the MilitärNews login page"),
    ("webapp", "Open the MilitärNews WebApp"),
)
ADMIN_COMMANDS = PUBLIC_COMMANDS + (("set_cmd", "Refresh name, photo and commands"),)


async def apply_profile(bot: Bot, admin_chat_id: int | None = None) -> tuple[list[str], list[str]]:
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
        with PROFILE_PHOTO.open("rb") as image:
            await bot.set_my_profile_photo(InputProfilePhotoStatic(image))
        done.append("photo")
    except (OSError, BadRequest, TelegramError) as error:
        logger.warning("Could not set profile photo from %s: %s", PROFILE_PHOTO, error)
        failed.append("photo")

    try:
        await bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(
                BOT_NAME, WebAppInfo(f"{SITE_URL}/auth/webapp")
            )
        )
        done.append("menu button")
    except (BadRequest, TelegramError) as error:
        logger.warning("Could not set menu button: %s", error)
        failed.append("menu button")
    return done, failed


async def post_init(application) -> None:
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


async def set_cmd(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.effective_user.id not in ADMINS:
        await update.message.reply_text("Only administrators can change the bot's profile.")
        return
    done, failed = await apply_profile(context.bot, update.effective_chat.id)
    summary = "Bot profile updated: " + ", ".join(done) + "." if done else "Nothing was updated."
    if failed:
        summary += "\nCould not update: " + ", ".join(failed) + " (see bot logs)."
    await update.message.reply_text(summary)


def register_setup(application) -> None:
    application.add_handler(CommandHandler("set_cmd", set_cmd))
