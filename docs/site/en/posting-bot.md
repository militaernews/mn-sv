---
title: Posting bot
description: Publish posts in eleven languages and on X
section: bots
order: 1
icon: send
bot: MNPostingBot
avatar: /img/bots/ptb-mn.webp
---

The posting bot is the heart of distribution. You post once, in German, in the main channel, and the bot translates the post, adds the footer and hashtags and distributes it to every language channel and to X.

## How a post travels

```mermaid
flowchart LR
    A[Editor posts in @MilitaerNews] --> B[Bot translates];
    B --> C[10 more language channels];
    B --> D[X];
    B --> E[Footer and hashtags in the main channel];
```

The bot works step by step. For X it downloads all media and uploads them again, which can take a while for large files. That is why the footer and hashtags only appear in the German channel once the whole run is finished.

## Terms

- **Post:** anything published in the channel.
- **Content:** the text and media you send yourself.
- **Footer:** the block the bot appends: hashtags from the flag emojis and a call to subscribe.
- **Caption:** the text under a picture or video. Telegram allows **1,024 characters**. Because the footer is added, plan for about **900 characters**.
- **Album:** several media sent together. The bot waits a few seconds until all parts have arrived.

![Anatomy of a post](assets/ptb-mn-post-layout.jpeg 'Anatomy of a post')

> [!IMPORTANT]
> In an album, only the caption of the **first** item is translated and passed on.

## Publishing a post

1. Write the text or select the media.
2. Start with the flag emojis of the countries involved. The bot turns them into hashtags.
3. Send the post to [@MilitaerNews](https://t.me/militaernews).

The bot handles translation, footer, hashtags and distribution. Replies to earlier posts are also set as replies in the other channels.

## Editing a post

1. Edit the post in @MilitaerNews.
2. Remove the **whole footer**: divider, hashtags and subscribe prompt.
3. Save.

The missing footer tells the bot that the post changed. It updates every language channel and adds the footer back.

- In an album, edit only the message with the caption.
- Place names are not corrected automatically when editing.
- Posts on X cannot be edited afterwards.

## Special formats

| Hashtag       | Effect                                                                                |
| ------------- | ------------------------------------------------------------------------------------- |
| `#eilmeldung` | The text appears as the caption under a standard breaking-news image.                 |
| `#mitteilung` | Like breaking news, with a statement image; the post is also pinned in every channel. |
| `#werbung`    | Marks the post as an advert (Anzeige).                                                |

## Commands for editors

Send these commands to the bot in a private chat. They work for editors and admins only.

| Command              | Purpose                                                                    |
| -------------------- | -------------------------------------------------------------------------- |
| `/ai_post`           | Collects texts and media; `/done` has the AI write a post from them.       |
| `/synthesize`        | Combines several snippets into one post; then publish, edit or discard it. |
| `/add_advertisement` | Walks you through an advert: media, text, button text, URL, `/save`.       |
| `/promo`             | Starts an invite campaign.                                                 |
| `/clear_promo`       | Resets all running invite campaigns.                                       |

`/cancel` stops any dialog.

## Tips

- **Flags, not hashtags:** don't add hashtags by hand; they get in the way.
- **Post first, format later:** send the post unformatted, then format it in the German channel. That causes fewer translation errors.
- **Be patient with albums:** large media and albums take time. Wait until the run is finished.
- **Check your content:** avoid anything that breaks [Telegram's terms of service](https://telegram.org/tos). Reports can, at worst, get the channel blocked.

## Troubleshooting

| Problem                                   | Fix                                                                                           |
| ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| An edit does not reach the other channels | Did you remove the whole footer while editing?                                                |
| A post is not forwarded                   | For large files or albums, wait a few minutes.                                                |
| Formatting is wrong in other languages    | A known weakness of machine translation. `║` marks formatting that could not be carried over. |

## All channels

| Language   | Telegram                                         | X                                               |
| ---------- | ------------------------------------------------ | ----------------------------------------------- |
| German     | [@MilitaerNews](https://t.me/MilitaerNews)       | [@MilitaernewsDE](https://x.com/MilitaernewsDE) |
| English    | [@MilitaryNewsEN](https://t.me/MilitaryNewsEN)   | [@MilitaryNewsEN](https://x.com/MilitaryNewsEN) |
| Turkish    | [@MilitaryNewsTR](https://t.me/MilitaryNewsTR)   | –                                               |
| Persian    | [@MilitaryNewsFA](https://t.me/MilitaryNewsFA)   | –                                               |
| Russian    | [@MilitaryNewsRU](https://t.me/MilitaryNewsRU)   | –                                               |
| Portuguese | [@MilitaryNewsBR](https://t.me/MilitaryNewsBR)   | –                                               |
| Spanish    | [@MilitaryNewsES](https://t.me/MilitaryNewsES)   | –                                               |
| French     | [@MilitaryNewsFR](https://t.me/MilitaryNewsFR)   | –                                               |
| Italian    | [@MilitaryNewsITA](https://t.me/MilitaryNewsITA) | –                                               |
| Arabic     | [@MilitaryNewsAR](https://t.me/MilitaryNewsAR)   | –                                               |
| Indonesian | [@MilitaryNewsIDN](https://t.me/MilitaryNewsIDN) | –                                               |
