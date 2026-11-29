"""/start, including the website's `?start=login` and `?start=webapp` deep links."""
import base64
import hashlib
import hmac
import json
import logging
import time

from telegram import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    LabeledPrice,
    LoginUrl,
    PreCheckoutQuery,
    Update,
    WebAppInfo,
)
from telegram.error import BadRequest, TelegramError
from telegram.ext import CommandHandler, ContextTypes, MessageHandler, PreCheckoutQueryHandler, filters

from settings.config import SITE_URL, TOKEN

logger = logging.getLogger(__name__)

WEBAPP_URL = f"{SITE_URL}/auth/webapp"
STAR_PRICES = {"pro": 200, "max": 500}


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
    if args and args[0].startswith("gift_"):
        code = args[0][5:][:64]
        await update.message.reply_text(
            "Gift code accepted. Open it here to redeem it with your Telegram account:",
            reply_markup=InlineKeyboardMarkup.from_button(
                InlineKeyboardButton("🎁 Redeem gift", web_app=WebAppInfo(f"{SITE_URL}/gift/{code}"))
            ),
        )
        return
    if args and args[0].startswith("buy_"):
        plan = args[0][4:]
        if plan in STAR_PRICES:
            await send_invoice(update, context, plan)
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


async def gift_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    code = (context.args or [""])[0][:64]
    if not code:
        await update.message.reply_text("Send /gift CODE with the gift code.")
        return
    await update.message.reply_text(
        "Redeem your gift with your Telegram account:",
        reply_markup=InlineKeyboardMarkup.from_button(
            InlineKeyboardButton("🎁 Redeem gift", web_app=WebAppInfo(f"{SITE_URL}/gift/{code}"))
        ),
    )


async def send_invoice(update: Update, context: ContextTypes.DEFAULT_TYPE, plan: str) -> None:
    """Pay with Telegram Stars; the website verifies the payment and grants the pass."""
    uid = update.effective_user.id
    stars = STAR_PRICES[plan]
    await context.bot.send_invoice(
        chat_id=update.effective_chat.id,
        title=f"MilitärNews {plan.upper()}",
        description=f"30-day {plan.upper()} pass",
        payload=f"mn:{plan}:{uid}",
        currency="XTR",
        prices=[LabeledPrice(f"{plan.upper()} · 30 days", stars)],
    )
    await update.message.reply_text(
        f"After paying, open {SITE_URL}/profile and tap “Activate pass”."
    )


async def pre_checkout(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query: PreCheckoutQuery = update.pre_checkout_query
    await query.answer(ok=True)


def activation_token(uid: int, plan: str) -> str:
    """Same signed format as the website's mn-access cookie."""
    payload = base64.urlsafe_b64encode(
        json.dumps(
            {"uid": uid, "plan": plan, "exp": int(time.time()) + 30 * 86400},
            separators=(",", ":"),
        ).encode()
    ).decode().rstrip("=")
    signature = base64.urlsafe_b64encode(
        hmac.new(TOKEN.encode(), payload.encode(), hashlib.sha256).digest()
    ).decode().rstrip("=")
    return f"{payload}.{signature}"


async def successful_payment(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    payload = update.message.successful_payment.invoice_payload or ""
    parts = payload.split(":")
    plan = parts[1] if len(parts) == 3 and parts[0] == "mn" and parts[1] in STAR_PRICES else None
    uid = int(parts[2]) if plan and parts[2].isdigit() else update.effective_user.id
    token = activation_token(uid, plan or "pro")
    await update.message.reply_text(
        "Payment received. Tap below to activate your pass on MilitärNews.",
        reply_markup=InlineKeyboardMarkup.from_button(
            InlineKeyboardButton(
                "Activate pass",
                web_app=WebAppInfo(f"{SITE_URL}/stars/activate?token={token}"),
            )
        ),
    )


def register_start(application) -> None:
    application.add_handler(CommandHandler("start", start))
    application.add_handler(CommandHandler("webapp", webapp_command))
    application.add_handler(CommandHandler("gift", gift_command))
    application.add_handler(PreCheckoutQueryHandler(pre_checkout))
    application.add_handler(MessageHandler(filters.SUCCESSFUL_PAYMENT, successful_payment))
