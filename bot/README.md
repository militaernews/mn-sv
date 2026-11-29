# @MilitaerBot

The website's Telegram login bot. It is unrelated to `MNPostingBot` (ptb-mn).

- `/start login` — the target of the website's login button; replies with a LoginUrl button to
  `/auth/telegram/callback` on the site. BotFather `/setdomain` must point to the site domain.
- `/set_cmd` — admin-only; refreshes the bot's command menu, name and profile photo.

Environment: `TELEGRAM_BOT_TOKEN`, `ADMIN_TELEGRAM_IDS`, `MN_SITE_URL`, and optionally
`MN_BOT_NAME` / `MN_BOT_PHOTO`.

Runs on the bot host from `mn-auth-bot.container`.
