# @MilitaerBot

The website's Telegram login bot, implemented in the Rust workspace at `backend/rust/crates/bot`
(binary `mn-bot`). It is unrelated to `MNPostingBot` (ptb-mn).

- `/start login` / `/start webapp` — open the MilitärNews WebApp, signed in with Telegram.
- `/start report_…`, `/gift CODE`, `/start buy_<plan>` — error reports, gift codes and Stars invoices.
- `/set_cmd` — admin-only; refreshes the bot's command menu, name and menu button.

Environment: `TELEGRAM_BOT_TOKEN`, `ADMIN_TELEGRAM_IDS`, `MN_SITE_URL`, and optionally
`MN_BOT_NAME`. The deployment unit is `backend/rust/quadlets/mn-auth-bot.container`.
