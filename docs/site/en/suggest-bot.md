---
title: Suggestion bot
description: Collect reports and turn them into posts with AI
section: bots
order: 2
icon: sparkles
bot: mn_suggest_bot
avatar: /img/bots/ptb-suggest.webp
---

The suggestion bot collects reports from Newsmix and selected news sites and uses AI to write finished posts for the suggestion channel. Editors can review drafts, edit them and hand them to the posting bot's schedule.

## How a suggestion is made

```mermaid
flowchart TD
    A[Newsmix feeds] --> C[Queue];
    B[News sites via RSS] --> C;
    C --> D[Every 15 minutes: the oldest entry];
    D --> E{Similar to posts from the last 2 days?};
    E -->|no| F[AI writes the post];
    F --> G[Suggestion channel];
    E -->|yes| H[Discarded];
```

- **Candidate:** a raw report in the queue. Only reports rated as relevant are added.
- **Duplicate check:** candidates too similar to a post from the last two days are discarded.
- **Pace:** exactly one entry is processed every 15 minutes. There are no bulk posts.

## Commands

All commands work in the **private chat** with the bot only.

| Command           | Purpose                                         |
| ----------------- | ----------------------------------------------- |
| `/start`, `/apps` | Command overview and buttons for the Mini Apps  |
| `/chart`          | Opens the [chart tool](charts.md) as a Mini App |
| `/map`            | Opens the [map tool](maps.md) as a Mini App     |
| `/synthesize`     | Combines snippets into one post with AI         |
| `/compose`        | Opens the editorial workbench for a draft       |
| `/key`            | Stores your own LLM key for the workbench       |
| `/cancel`         | Stops the current process                       |

## Creating a post from snippets

1. Send `/synthesize`.
2. Send any number of texts, pictures or videos as separate messages.
3. Send `/done`. The AI combines everything into one post with a title and flags.
4. Choose **Publish**, **Edit** or **Discard**.

> [!WARNING]
> Sending a new snippet during the review starts a new synthesis, and the current draft is lost.

## The editorial workbench

1. Send `/compose`.
2. Check the preview and edit the text by replying with new text.
3. Publish with confirmation, or discard the draft.

A post published through `/compose` goes into the next free slot of the German channel in the [posting bot](posting-bot.md).

## Your own key for the workbench

By default the AI in the workbench runs on the bot's shared OpenRouter key. If you have your own key, store it once in the private chat and the AI revision of your posts uses it instead:

1. Send `/key` to see the supported providers.
2. Send the key as `/key sk-or-v1-…` - for providers whose keys share a prefix, name the provider: `/key openai sk-…`.
3. `/key status` shows the stored provider and model (only the last four characters of the key), `/key off` deletes it again.

Supported are OpenRouter, OpenAI, Anthropic, Google Gemini, Groq, Mistral and DeepSeek. The provider's default model is used. A key only applies to your own requests, and it is never shown in full.

## Maps and charts from the chat

Open the Mini App with `/map` or `/chart`, create the map or chart and download the picture. Then send the picture to the chat yourself.

## Tips

- `/synthesize` for raw material, `/compose` for finished drafts.
- Send all snippets before you send `/done`.
- Proofread AI text before publishing: facts, figures, tone.
- Nothing in the suggestion channel? Wait for the next 15-minute slot. The report may also have been discarded as a duplicate.
- If `/synthesize` behaves oddly, an old session is probably still open: send `/cancel` and start again.
