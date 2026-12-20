---
title: litfass
description: House adverts for your channels, bots and web apps
section: tools
order: 7
icon: sparkles
app: /litfass
---

litfass shows adverts for your own channels, projects and partners in games, Mini Apps, bots and channels whose content fits. There is no ad network behind it and no tracking: the statistics are daily totals per advert and placement, without cookies, IP addresses or user profiles.

You manage everything on [litfass](/litfass) here on the site or in [@litfass_advertisement_bot](https://t.me/litfass_advertisement_bot).

> [!NOTE]
> litfass needs a [sign-in](account.md) with **Telegram**. Adverts, placements and Stars belong to your Telegram account, so a Google sign-in is not enough.

## Creating an advert

1. Open [litfass](/litfass) and tap **New advert**.
2. **Link**: the page or channel the advert leads to (https only), an emoji, and optionally a join task or a video.
3. **Texts**: title, text and button label in English, and optionally in German and as an A/B variant.
4. **Look**: card, banner or poster, the colours, the placements (rewarded, banner, chat) and the content categories.
5. **Review** the preview and save.

New adverts start paused. Open an advert under **Adverts** to edit it, publish it or delete it. **Boost** puts it in front for a while and costs Stars.

Every advert is labelled **Anzeige** (advert), as German law requires.

## Showing adverts

A **placement** is a spot where adverts appear: a group or channel, a website or Mini App, or your own Telegram bot. Each placement has a feed URL that only carries adverts matching its content. Keep the feed URL to yourself, because it identifies your placement in the statistics.

### In a group or channel

1. [Add the bot](https://t.me/litfass_advertisement_bot?startgroup=new) to your group or channel.
2. Make it an admin with permission to send messages.
3. Send `/post` in the chat. An advert with a button appears. If nothing happens, there is no published advert yet.
4. Send `/register` to the bot in a private chat to name the placement and pick its content.

### On a website or in a Mini App

Send `/register` to the bot and copy the feed URL from its reply. Install the package:

```sh
bun add https://github.com/militaernews/mn-sv/releases/download/litfass-v0.2.1/militaernews-litfass-0.2.1.tgz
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
pip install "litfass[telegram] @ https://github.com/militaernews/mn-sv/releases/download/litfass-v0.2.1/litfass-0.2.1.tar.gz"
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

**Placements** lists your placements with their feed key. There you decide whether free adverts may run, what a click costs and whether only boosted adverts appear.

### Choosing a channel

Before you book a placement, look at the channel. Newsmix channel pages show two scores out of 100:

- **For advertisers** – how far a post reaches and how readers react: reach rate, interaction rate, 24-hour reach and activity.
- **For OSINT** – how much a channel is trusted and cited: reliability, factuality, citations and coverage.

A higher advertiser score means more eyes per post. The scores come from public figures and are a guide, not a promise.

## Statistics

**Statistics** shows views, clicks, rewarded views and the click rate for the last 7, 30 or 90 days, compared with the period before, as well as:

- a daily trend and the funnel from view to reward,
- the top adverts and the numbers per placement,
- the last 14 days as a table.

**Export CSV** downloads the daily numbers.

## Short links (fwd)

fwd shortens links for the team and counts every click, so you see which links in posts actually get opened. fwd is available to Pro, Max, editors and admins. Open [fwd](/fwd), paste the destination URL, give the link an optional title and tap **Shorten**, then use the short link in your post. You can also create short links in Telegram through [@MilitaerBot](https://t.me/MilitaerBot).

**Statistics** shows how many links were created and how often they were clicked in total, clicks per day, the most clicked links and the latest clicks. **Your links** lists all your short links with their click counts - delete one there once you no longer need it.

> [!WARNING]
> A deleted short link stops working, including in posts that are already published.
