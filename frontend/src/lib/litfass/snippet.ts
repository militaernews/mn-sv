import type { Publisher } from './types.js';

/** The code that shows adverts on a website or in a bot, with the feed of a placement filled in. */
export function snippetOf({ kind, key }: Pick<Publisher, 'kind' | 'key'>, origin: string): string {
	const feed = `${origin}/litfass/v1/feed/${key}`;
	if (kind === 'bot')
		return `from litfass import FrequencyCap, fetch_feed, pick_ad, report_events, send_ad

FEED_URL = "${feed}"
CAP = FrequencyCap(max_views=1, window=6 * 3600)  # one advert per chat every six hours

feed = await fetch_feed(FEED_URL)
ad = pick_ad(feed, "chat")
if ad and CAP.record(chat_id):
    await send_ad(bot, chat_id, ad, lang)
    await report_events(FEED_URL, [(ad.id, "view")])`;
	return `import {
	createReporter,
	eventUrl,
	fetchFeed,
	injectAdStyles,
	pickAd,
	renderAd
} from '@militaernews/litfass';

const FEED_URL = '${feed}';
const feed = await fetchFeed(FEED_URL);
const reporter = createReporter(eventUrl(FEED_URL));
const ad = pickAd(feed, { placement: 'banner' });
if (ad) {
	injectAdStyles();
	slot.append(renderAd(ad, { onClick: (ad) => reporter.report(ad, 'click') }));
	reporter.report(ad, 'view');
}`;
}
