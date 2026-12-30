---
title: litfass
description: House adverts for your channels, bots and web apps
section: tools
order: 7
icon: sparkles
app: /litfass
---

litfass shows adverts for your own channels, projects and partners in games, Mini Apps, bots and channels whose content fits. There is no ad network behind it and no tracking: the statistics are daily totals per advert, placement and A/B variant, without cookies, IP addresses or user profiles.

You manage everything on [litfass](/litfass) here on the site or in [@litfass_advertisement_bot](https://t.me/litfass_advertisement_bot).

> [!NOTE]
> litfass needs a [sign-in](account.md), with Telegram or with Google. Stars and the placements you register in the bot belong to your **Telegram** account, so you only see them when you sign in with Telegram.

## Creating an advert

1. Open [litfass](/litfass) and tap **New advert**. You can write it before you sign in: the draft stays in your browser until you save it.
2. **Link**: the page or channel the advert leads to (https only), an emoji, and optionally a video from a Telegram post or a channel people have to join.
3. **Texts**: title, text and button label in English, and optionally in German and Ukrainian. A second English text can be added as an A/B test: placements show A and B on alternate UTC days.
4. **Look**: card, banner or poster, and the colours. The form warns you when a text is hard to read on its background.
5. **Where and when**: the positions (rewarded, banner, chat), the topics, the first and the last day, how often the advert shows, and whether it is free or paid.
6. **Review**: check everything once more and save it, switched on or switched off.

The preview shows every format while you type. A free advert only runs on placements that allow free adverts. A paid one costs 10 Stars once and then 1 Star per click, and also runs where free adverts are not allowed.

Under **Adverts** you switch an advert on or off, edit, duplicate or delete it. **Boost** costs 20 Stars: for 7 days the advert also appears on placements that only take boosted adverts.

Every advert is labelled **Anzeige** (advert), as German law requires.

## Showing adverts

A **placement** is a spot where adverts appear: a group or channel, a website or Mini App, or your own Telegram bot. Each placement has a feed URL that only carries adverts matching its content. Keep the feed URL to yourself, because it identifies your placement in the statistics.

### In a group or channel

1. [Add the bot](https://t.me/litfass_advertisement_bot?startgroup=new) to your group or channel.
2. Make it an admin with permission to send messages.
3. Send `/post` in the chat. An advert with a button appears. If nothing happens, no advert is switched on yet.
4. Send `/register` to the bot in a private chat to name the placement and pick its content.

### On a website or in a Mini App

Send `/register` to the bot and copy the feed URL from its reply. Install the package:

```sh
bun add https://github.com/militaernews/litfass/releases/download/v0.3.2/militaernews-litfass-0.3.2.tgz
```

Then pick an advert and render it. Views and clicks are reported automatically:

```ts
import {
	createReporter,
	eventUrl,
	fetchFeed,
	injectAdStyles,
	pickAd,
	renderAd
} from '@militaernews/litfass';

const feed = await fetchFeed(FEED_URL);
const reporter = createReporter(eventUrl(FEED_URL));
const ad = pickAd(feed, { placement: 'banner' });
if (ad) {
	injectAdStyles();
	slot.append(renderAd(ad, { onClick: (ad) => reporter.report(ad, 'click') }));
	reporter.report(ad, 'view');
}
```

### In your own Telegram bot

```sh
pip install "litfass[telegram] @ https://github.com/militaernews/litfass/releases/download/v0.3.2/litfass-0.3.2.tar.gz"
```

```python
from litfass import FrequencyCap, fetch_feed, pick_ad, report_events, send_ad

CAP = FrequencyCap(max_views=1, window=6 * 3600)  # one advert per chat every six hours

feed = await fetch_feed(FEED_URL)
ad = pick_ad(feed, "chat")
if ad and CAP.record(chat_id):
    await send_ad(bot, chat_id, ad, lang)
    await report_events(FEED_URL, [(ad.id, "view")])
```

## Placements

**Placements** lists your placements. There you decide whether free adverts may run and whether only boosted ones appear. Below that you see which adverts fit right now and how often each one comes up, and you get the code for your website or bot with the feed URL filled in. A price per click is stored with the placement and charged for clicks on paid adverts.

### Choosing a channel

Before you book a placement, look at the channel. Newsmix channel pages show two scores out of 100:

- **For advertisers** – how far a post reaches and how readers react: reach rate, interaction rate, 24-hour reach and activity.
- **For OSINT** – how much a channel is trusted and cited: reliability, factuality, citations and coverage.

A higher advertiser score means more eyes per post. The scores come from public figures and are a guide, not a promise.

## Statistics

**Statistics** shows views, clicks, rewarded views and the click rate for the last 7, 30 or 90 days, compared with the period before, as well as:

- one chart each for views, clicks and rewards, in which you can read off every single day,
- the weekdays with the most and the fewest views,
- your adverts and placements compared by views, clicks or click rate,
- the A/B comparison of both texts for each advert that has a second one,
- the daily numbers as a table.

**Export CSV** downloads the daily numbers.

## Short links (fwd)

fwd shortens links for the team and counts every click, so you see which links in posts actually get opened. fwd is available to Pro, Max, editors and admins. Open [Short links](/litfass#links), paste the destination URL, give the link an optional title and tap **Shorten**, then use the short link in your post. You can also create short links in Telegram through [@MilitaerBot](https://t.me/MilitaerBot).

**Statistics** shows how many links were created and how often they were clicked in total, clicks per day, the most clicked links and the latest clicks. **Your links** lists all your short links with their click counts - delete one there once you no longer need it.

> [!WARNING]
> A deleted short link stops working, including in posts that are already published.
