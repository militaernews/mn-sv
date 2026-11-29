"""Minimal auth bot for @MilitaerBot: /start login returns a LoginUrl button."""

from __future__ import annotations

import os

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, LoginUrl, Update
from telegram.ext import Application, CommandHandler, ContextTypes

TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
SITE = os.getenv("MN_SITE_URL", "https://militaernews.vercel.app").rstrip("/")


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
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
    await update.message.reply_text(
        f"MilitärNews login bot. Open {SITE}/login to sign in."
    )


if __name__ == "__main__":
    app = Application.builder().token(TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    app.run_polling()
