"""Entrypoint for @MilitaerBot, the MilitärNews website login bot."""
import logging

from ptbkit import setup_logging
from telegram.ext import ApplicationBuilder

from private.setup import post_init, register_setup
from private.start import register_start
from settings.config import TOKEN

setup_logging()
logging.getLogger("httpx").setLevel(logging.WARNING)

app = ApplicationBuilder().token(TOKEN).post_init(post_init).build()
register_start(app)
register_setup(app)
app.run_polling()
