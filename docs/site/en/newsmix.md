---
title: Newsmix
description: Find, rate and submit Telegram channels
section: tools
order: 1
icon: newspaper
app: /newsmix
---

Newsmix has two sides: the **feeds** in Telegram follow news channels from all over the world around the clock, translate every report into German and sort them by region. The **Newsmix app** on this site is the directory behind them: find the source channels, see their figures and suggest new ones.

## The feeds

Each region has its own Telegram channel, such as [@newsmix_ukraine](https://t.me/newsmix_ukraine), [@newsmix_israel](https://t.me/newsmix_israel) or [@newsmix_asien](https://t.me/newsmix_asien). Promo lines and filler from the sources are already removed. You can subscribe to the feeds without an account.

## Searching channels

1. Open [Newsmix](/newsmix).
2. Type a name, username or keyword into the search.
3. Tap a result to open its channel page.

Each result shows the channel's language, region and, where known, its political leaning.

## The channel page

The channel page shows:

- **Statistics:** subscribers, posts tracked, rating and spread,
- **Network:** which channels it cites and which channels cite it,
- **Similar channels** from the same region,
- links to the channel in Telegram.

Tap the heart to keep a channel. Your [favourites](/newsmix/favorites) are saved to your account and follow you to every device.

## Submitting a channel

1. In the search, tap **New channel**.
2. Enter the name, the username (public channels) or invite link (private channels) and the region.
3. The site reads the channel ID from a message link such as `https://t.me/c/1234567890/123`.
4. Optional: add patterns that strip adverts or repeated footers from the reports.
5. Send the submission.

> [!NOTE]
> An admin reviews every submission before the channel appears in the list. You find your submissions under **My submissions**.

## Network and statistics

- The [citation network](/newsmix/network) shows which channels link to each other. It is built from the links inside collected posts.
- The [statistics](/newsmix/stats) show how the German main channel develops. They are available without signing in.

## How the figures are measured

### Reliability

The reliability score is an opinion of the Newsmix editors, not a measurement. The signals next to it are measured automatically:

- **Corroborated:** a post counts as corroborated when another tracked channel posts a story with largely the same wording within 12 hours. This only finds matches in the same language.
- **Own posts:** the share of the channel’s latest posts that are not forwards.
- Edited or deleted posts are not measured.

### Automated profile

Categories, the official mark, topics and post languages can be derived automatically from a channel’s recent posts. They are marked as automated until an editor sets them.

### Factuality rating

The factuality rating is an automated assessment of how trustworthy a channel’s reporting is. A language model reads a sample of the channel’s recent posts and gives a score from 1 to 5:

| Score | Meaning              |
| ----- | -------------------- |
| 1     | Often false          |
| 2     | Often misleading     |
| 3     | Mixed                |
| 4     | Mostly factual       |
| 5     | Consistently factual |

The score comes with a short note explaining it, the date it was rated and the model that gave it. A channel is rated again when new posts arrive, so the score can change.

Keep in mind what the rating is not:

- It is **not the editors’ assessment**. The editorial reliability score is separate and stays an opinion of the Newsmix editors.
- It is a judgement of a **sample**, not of every post, and a language model can be wrong, especially with satire, opinion pieces or quotes that it reads as claims.
- It says nothing about whether a channel is official or who runs it - the official mark is a separate, verified field.

### Engagement

| Figure                    | Meaning                                                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **ERR** (reach rate)      | Average views per post as a share of the channel’s subscribers.                                                   |
| **ERR24**                 | The same, counting only the views of a post’s first 24 hours.                                                     |
| **ER** (interaction rate) | Reactions and forwards as a share of views: how many readers did something with a post. Comments are not counted. |

Views, reactions and forwards are read from the channel’s posts once a day for 30 days after publication. Subscribers are the channel’s count on the day a post appeared. The current day is left out because its posts are still collecting views. Rankings only include channels with at least 1,000 subscribers and 5 posts in the period.

The small badges next to a figure say where the channel stands: **Top X%** ranks it among all channels, and the badge with the speech-bubble icon ranks it among channels in the same language. Tap the language badge at the top of a channel to list every channel in that language, sorted by subscribers or citations.

The **collected history** chart counts the posts Newsmix has stored per month for the channel, from its first tracked post to the last.

### Network

A link counts forwards and t.me mentions from one channel to another. Influence weighs a link by how often the linking channel is linked itself and by its audience: a mention from a large channel counts more than the same mention from a small one. Communities group channels that link to each other much more than to the rest.
