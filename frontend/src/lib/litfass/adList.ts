/** What the advert manager works out from its adverts, placements and figures. */
import { asAd, fromAd, READABLE, readability, runtime, STYLE_PRESETS, today } from './adForm.js';
import type { Ad, Events, ManagedAd, Me, Publisher, Result, Stats } from './types.js';

export type AdState = 'live' | 'scheduled' | 'paused' | 'ended' | 'unfinished';
export const STATES: readonly AdState[] = ['live', 'scheduled', 'paused', 'ended', 'unfinished'];

/** Where an advert stands right now, by the rules the server builds its feeds with. */
export function adState(ad: ManagedAd, now = Date.now()): AdState {
	const day = today(now);
	if (!ad.text.en) return 'unfinished';
	if (ad.end && ad.end <= day) return 'ended';
	if (ad.paused || ad.weight === 0) return 'paused';
	return ad.start && ad.start > day ? 'scheduled' : 'live';
}

/** The moment a boost ends, or null when it is over. */
export const boostEnd = (ad: ManagedAd, now = Date.now()): number | null => {
	const end = (ad.boosted_until ?? 0) * 1000;
	return end > now ? end : null;
};

export const titleOf = (ad: ManagedAd, locale: string): string =>
	(ad.text[locale] ?? ad.text.en)?.title ?? '';

/** What has to change to switch an advert on or off. A weight of 0 also hides it, so switching it
 *  on gives it the normal one. */
export const switching = (ad: ManagedAd, on: boolean): Pick<ManagedAd, 'paused' | 'weight'> => ({
	paused: !on,
	...(on && ad.weight === 0 && { weight: 1 })
});

/** The picture that was sent to the bot for an advert. */
export const pictureOf = (ad: ManagedAd): string | undefined =>
	ad.image_file_id ? `/litfass/v1/media/${ad.id}?v=${ad.image_rev ?? 0}` : undefined;

/** An advert as placements get it. Its clip is left out: only the advert server can read it. */
export const cardOf = (ad: ManagedAd): Ad => ({
	...asAd(fromAd(ad), ad.id),
	video: undefined,
	image: pictureOf(ad)
});

/** Why a placement does not take an advert that is live, or null when it does: the same rules as
 *  the server's feed. */
export function obstacle(
	ad: Pick<ManagedAd, 'paid' | 'boosted_until' | 'categories'>,
	place: Publisher,
	now = Date.now()
): 'blocked' | 'paidOnly' | 'boostOnly' | 'content' | null {
	if (place.blocked) return 'blocked';
	if (!ad.paid && !place.allow_free) return 'paidOnly';
	if (place.boost_only && (ad.boosted_until ?? 0) * 1000 <= now) return 'boostOnly';
	const [fits, wants] = [ad.categories ?? [], place.categories ?? []];
	return fits.length && wants.length && !fits.some((one) => wants.includes(one)) ? 'content' : null;
}

export const SORTS = ['views', 'clicks', 'ctr', 'name'] as const;
export type SortBy = (typeof SORTS)[number];

export function sorted(
	ads: readonly ManagedAd[],
	results: ReadonlyMap<string, Result>,
	by: SortBy,
	locale: string
): ManagedAd[] {
	const name = (ad: ManagedAd) => titleOf(ad, locale) || ad.url;
	return ads.toSorted((a, b) =>
		by === 'name'
			? name(a).localeCompare(name(b), locale)
			: (results.get(b.id)?.[by] ?? -1) - (results.get(a.id)?.[by] ?? -1)
	);
}

/** Every word has to appear somewhere in the advert. */
export function matches(ad: ManagedAd, query: string): boolean {
	const text = [ad.id, ad.url, ...Object.values(ad.text).flatMap(Object.values)]
		.concat(ad.categories ?? [])
		.join(' ')
		.toLowerCase();
	return query
		.toLowerCase()
		.split(/\s+/)
		.every((word) => text.includes(word));
}

/** Fewer views than this say little about a click rate. */
export const ENOUGH_VIEWS = 200;

/** Percentage points between a click rate and the average; null for too few views. */
export const lead = (result: Result, average: number): number | null =>
	result.views < ENOUGH_VIEWS ? null : Math.round((result.ctr - average) * 10) / 10;

export type Notice =
	| { kind: 'noAds' | 'noPlacements' | 'nothingLive' | 'noStars' }
	| { kind: 'unfinished' | 'blocked'; count: number }
	| { kind: 'ending'; ad: ManagedAd; last: string }
	| { kind: 'unreadable' | 'weak'; ad: ManagedAd; value: number };

/** What is worth doing next, the most urgent first. Parts that are not known are left out. */
export function notices(
	{
		me,
		ads,
		places,
		stats
	}: { me?: Me; ads?: readonly ManagedAd[]; places?: readonly Publisher[]; stats?: Stats },
	now = Date.now()
): Notice[] {
	const list: Notice[] = [];
	if (ads && !ads.length) list.push({ kind: 'noAds' });
	const live = (ads ?? []).filter((ad) => adState(ad, now) === 'live');
	const unfinished = (ads ?? []).filter((ad) => adState(ad, now) === 'unfinished').length;
	if (unfinished) list.push({ kind: 'unfinished', count: unfinished });
	if (ads?.length && ads.length > unfinished && !live.length) list.push({ kind: 'nothingLive' });
	// Without Stars the server neither counts nor passes on a click on a paid advert.
	if (me && !me.stars && live.some((ad) => ad.paid)) list.push({ kind: 'noStars' });
	const blocked = (places ?? []).filter((place) => place.blocked).length;
	if (blocked) list.push({ kind: 'blocked', count: blocked });
	for (const ad of live) {
		const run = runtime(ad, now);
		if (run && run.last <= today(now + 2 * 86_400_000))
			list.push({ kind: 'ending', ad, last: run.last });
	}
	for (const ad of live) {
		const [standard] = STYLE_PRESETS;
		const { text, button } = readability({ ...standard, ...ad.style });
		if (Math.min(text, button) < READABLE)
			list.push({ kind: 'unreadable', ad, value: Math.min(text, button) });
	}
	const weakest = (stats?.ads ?? [])
		.filter((row) => row.views >= ENOUGH_VIEWS && row.ctr < (stats?.ctr ?? 0) / 2)
		.toSorted((a, b) => a.ctr - b.ctr)
		.map((row) => ({ row, ad: live.find((ad) => ad.id === row.id) }))
		.find(({ ad }) => ad);
	if (weakest?.ad) list.push({ kind: 'weak', ad: weakest.ad, value: weakest.row.ctr });
	if (places && !places.length) list.push({ kind: 'noPlacements' });
	return list;
}

/** Change against the period before in percent; null when there was nothing to compare with. */
export const change = (current: number, previous: number): number | null =>
	previous ? Math.round(((current - previous) / previous) * 100) : null;

/** The strongest and the weakest day of the week by views (0 is Sunday). It takes two of each to
 *  say something, so null for less than two weeks or without a difference. */
export function weekRhythm(
	series: readonly ({ day: string } & Events)[]
): { best: number; worst: number; high: number; low: number } | null {
	if (series.length < 14) return null;
	const days = Array.from({ length: 7 }, () => [] as number[]);
	for (const { day, view } of series) days[new Date(`${day}T00:00:00Z`).getUTCDay()].push(view);
	const means = days.map((views) => views.reduce((sum, view) => sum + view, 0) / views.length);
	const [high, low] = [Math.max(...means), Math.min(...means)];
	if (Math.round(high) === Math.round(low)) return null;
	return { best: means.indexOf(high), worst: means.indexOf(low), high, low };
}

/** The daily figures as a file for a spreadsheet. */
export const asCsv = (series: readonly ({ day: string } & Events)[]) =>
	[
		['day', 'views', 'clicks', 'rewards'],
		...series.map(({ day, view, click, reward }) => [day, view, click, reward])
	]
		.map((row) => row.join(','))
		.join('\n');
