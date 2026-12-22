/** The words for facts, search words and the state of a service, in the chosen language. */
import { m } from '#lib/paraglide/messages.js';
import type { FactKind } from './facts.js';
import type { OperatorId } from './operators.js';
import { CHECKED, type ToolState } from './state.js';

export const FACT_LABEL: Record<FactKind, () => string> = {
	account: m.socmedFactAccount,
	account2: m.socmedFactAccount2,
	account3: m.socmedFactAccount3,
	phrase: m.socmedFactPhrase,
	phrase2: m.socmedFactPhrase2,
	phrase3: m.socmedFactPhrase3,
	name: m.socmedFactName,
	first: m.socmedFactFirst,
	last: m.socmedFactLast,
	email: m.socmedFactEmail,
	website: m.socmedFactWebsite,
	ip: m.socmedFactIp,
	id: m.socmedFactId,
	id2: m.socmedFactId2,
	page: m.socmedFactPage,
	post: m.socmedFactPost,
	video: m.socmedFactVideo,
	lat: m.socmedFactLat,
	lon: m.socmedFactLon,
	distance: m.socmedFactDistance,
	from: m.socmedFactFrom,
	to: m.socmedFactTo,
	year: m.socmedFactYear,
	town: m.socmedFactTown,
	town2: m.socmedFactTown2,
	company: m.socmedFactCompany,
	job: m.socmedFactJob,
	postcode: m.socmedFactPostcode
};

/** What an empty place in an address is called. It holds the bare number of the radius; the
 *  address itself says "km". */
export const gapName = (kind: FactKind) =>
	kind === 'distance' ? m.socmedGapRadius() : FACT_LABEL[kind]();

export const FACT_HINT: Partial<Record<FactKind, () => string>> = {
	id: m.socmedHintId,
	page: m.socmedHintId,
	post: m.socmedHintId,
	video: m.socmedHintVideo
};

/** How a search word looks and what it does. */
export const OPERATOR: Record<OperatorId, { form: string; says: () => string }> = {
	exact: { form: '"…"', says: m.socmedOpExact },
	or: { form: 'OR', says: m.socmedOpOr },
	without: { form: '-…', says: m.socmedOpWithout },
	from: { form: 'from:', says: m.socmedOpFrom },
	to: { form: 'to:', says: m.socmedOpTo },
	since: { form: 'since:', says: m.socmedOpSince },
	until: { form: 'until:', says: m.socmedOpUntil },
	geocode: { form: 'geocode:', says: m.socmedOpGeocode },
	site: { form: 'site:', says: m.socmedOpSite },
	inurl: { form: 'inurl:', says: m.socmedOpInurl },
	intitle: { form: 'intitle:', says: m.socmedOpIntitle },
	allintext: { form: 'allintext:', says: m.socmedOpAllintext },
	related: { form: 'related:', says: m.socmedOpRelated },
	link: { form: 'link:', says: m.socmedOpLink },
	after: { form: 'after:', says: m.socmedOpAfter },
	before: { form: 'before:', says: m.socmedOpBefore },
	filetype: { form: 'filetype:', says: m.socmedOpFiletype },
	ip: { form: 'ip:', says: m.socmedOpIp },
	feed: { form: 'feed:', says: m.socmedOpFeed }
};

/** What a page is for, by page id in lower case. */
const PAGE_INTRO: Record<string, () => string> = {
	twitter: m.socmedIntroTwitter,
	twittermonitor: m.socmedIntroMonitor,
	facebook: m.socmedIntroFacebook,
	instagram: m.socmedIntroInstagram,
	googlebing: m.socmedIntroGoogle,
	youtube: m.socmedIntroYoutube,
	'g+link': m.socmedIntroLinkedin,
	documentsearch: m.socmedIntroDocuments,
	emailusername: m.socmedIntroAccounts,
	bookmarks: m.socmedIntroBookmarks
};
export const pageIntro = (id: string) => PAGE_INTRO[id.toLowerCase()]?.() ?? '';

/** " (April 2019)" or " (2017)", ready to stand behind a sentence. */
function when(since: string | undefined, locale: string): string {
	if (!since) return '';
	const [year, month] = since.split('-').map(Number);
	const text = month
		? new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString(locale, {
				month: 'long',
				year: 'numeric',
				timeZone: 'UTC'
			})
		: String(year);
	return ` (${text})`;
}

/** Why a search is gone, or what it needs; empty when it simply works. */
export function stateText({ state, reason, service = '', since }: ToolState, locale: string) {
	if (state === 'account') return m.socmedNeedsAccount({ service });
	if (state === 'open') return '';
	if (reason === 'closed') return m.socmedGoneClosed({ service, when: when(since, locale) });
	if (reason === 'removed') return m.socmedGoneRemoved({ service, when: when(since, locale) });
	if (reason === 'start') return m.socmedGoneStart({ service });
	if (reason === 'taken') return m.socmedGoneTaken({ service });
	if (reason === 'rebuilt') return m.socmedGoneRebuilt({ service, when: when(since, locale) });
	return m.socmedGoneSilent({ service, when: when(CHECKED, locale) });
}
