/** What the advert manager works out: states, reasons, notices and figures. */
import { describe, expect, test } from 'bun:test';
import {
	addDays,
	changedFields,
	emptyDraft,
	linkOf,
	READABLE,
	readability,
	readableColours,
	readDraft,
	runtime,
	STYLE_PRESETS,
	today
} from '#lib/litfass/adForm.js';
import {
	adState,
	asCsv,
	boostEnd,
	cardOf,
	change,
	lead,
	matches,
	notices,
	obstacle,
	pictureOf,
	sorted,
	switching,
	titleOf,
	weekRhythm
} from '#lib/litfass/adList.js';
import { snippetOf } from '#lib/litfass/snippet.js';
import type { ManagedAd, Publisher, Result, Stats } from '#lib/litfass/types.js';

const NOW = Date.parse('2026-12-22T15:00:00Z');
const ad = (fields: Partial<ManagedAd> = {}): ManagedAd => ({
	id: 'a',
	url: 'https://t.me/channel',
	text: { en: { title: 'Our channel', body: 'Daily updates.', cta: 'Open' } },
	...fields
});
const place = (fields: Partial<Publisher> = {}): Publisher => ({
	id: 1,
	name: 'Website',
	key: 'k',
	kind: 'web',
	blocked: 0,
	allow_free: 1,
	...fields
});
const result = (views: number, clicks: number): Result => ({
	views,
	clicks,
	rewards: 0,
	ctr: Math.round((clicks / views) * 1000) / 10
});

describe('where an advert stands', () => {
	test('follows the rules of the feed: start included, end not', () => {
		expect(adState(ad(), NOW)).toBe('live');
		expect(adState(ad({ start: '2026-12-22', end: '2026-12-23' }), NOW)).toBe('live');
		expect(adState(ad({ start: '2026-12-23' }), NOW)).toBe('scheduled');
		expect(adState(ad({ end: '2026-12-22' }), NOW)).toBe('ended');
		expect(adState(ad({ end: '2026-12-22', paused: 1 }), NOW)).toBe('ended');
		expect(adState(ad({ paused: 1 }), NOW)).toBe('paused');
		expect(adState(ad({ weight: 0 }), NOW)).toBe('paused');
		expect(adState(ad({ text: {} }), NOW)).toBe('unfinished');
	});

	test('switching it on also takes back a weight of 0, which hides it as well', () => {
		expect(switching(ad({ paused: 1 }), true)).toEqual({ paused: false });
		expect(switching(ad({ weight: 0 }), true)).toEqual({ paused: false, weight: 1 });
		expect(switching(ad({ weight: 0 }), false)).toEqual({ paused: true });
		expect(adState({ ...ad({ weight: 0 }), ...switching(ad({ weight: 0 }), true) }, NOW)).toBe(
			'live'
		);
	});

	test('knows how long a boost lasts', () => {
		expect(boostEnd(ad(), NOW)).toBeNull();
		expect(boostEnd(ad({ boosted_until: NOW / 1000 - 1 }), NOW)).toBeNull();
		expect(boostEnd(ad({ boosted_until: NOW / 1000 + 60 }), NOW)).toBe(NOW + 60_000);
	});

	test('says why a placement does not take it', () => {
		expect(obstacle(ad(), place(), NOW)).toBeNull();
		expect(obstacle(ad(), place({ blocked: 1 }), NOW)).toBe('blocked');
		expect(obstacle(ad(), place({ allow_free: 0 }), NOW)).toBe('paidOnly');
		expect(obstacle(ad({ paid: 1 }), place({ allow_free: 0 }), NOW)).toBeNull();
		expect(obstacle(ad(), place({ boost_only: 1 }), NOW)).toBe('boostOnly');
		const news = ad({ categories: ['news'] });
		expect(obstacle(news, place({ categories: ['gaming'] }), NOW)).toBe('content');
		expect(obstacle(news, place({ categories: ['gaming', 'news'] }), NOW)).toBeNull();
		expect(obstacle(news, place({ categories: [] }), NOW)).toBeNull();
	});
});

describe('the list', () => {
	const list = [
		ad({ id: 'one' }),
		ad({ id: 'two', text: { en: { title: 'Zebra', body: 'b', cta: 'c' } } }),
		ad({ id: 'three', url: 'https://example.org/quiz', text: {} })
	];
	const results = new Map([
		['one', result(100, 2)],
		['two', result(900, 9)]
	]);
	const ids = (ads: ManagedAd[]) => ads.map(({ id }) => id);

	test('sorts by figures, those without any last, or by name', () => {
		expect(ids(sorted(list, results, 'views', 'en'))).toEqual(['two', 'one', 'three']);
		expect(ids(sorted(list, results, 'ctr', 'en'))).toEqual(['one', 'two', 'three']);
		expect(ids(sorted(list, results, 'name', 'en'))).toEqual(['three', 'one', 'two']);
	});

	test('finds every word anywhere in the advert', () => {
		const found = (query: string) => ids(list.filter((item) => matches(item, query)));
		expect(found('')).toEqual(['one', 'two', 'three']);
		expect(found('quiz')).toEqual(['three']);
		expect(found('daily CHANNEL')).toEqual(['one']);
	});

	test('uses the title in the language of the reader', () => {
		const text = { ...ad().text, uk: { title: 'Канал', body: 'b', cta: 'c' } };
		expect(titleOf(ad({ text }), 'uk')).toBe('Канал');
		expect(titleOf(ad({ text }), 'de')).toBe('Our channel');
		expect(titleOf(ad({ text: {} }), 'de')).toBe('');
	});
});

describe('what is worth doing next', () => {
	const kinds = (input: Parameters<typeof notices>[0]) => notices(input, NOW).map((n) => n.kind);

	test('says nothing about what is not known', () => {
		expect(kinds({})).toEqual([]);
		expect(kinds({ ads: [], places: [] })).toEqual(['noAds', 'noPlacements']);
		expect(kinds({ ads: [ad()], places: [place()] })).toEqual([]);
	});

	test('names what keeps adverts from being seen', () => {
		expect(kinds({ ads: [ad({ paused: 1 })] })).toEqual(['nothingLive']);
		expect(kinds({ ads: [ad({ text: {} })] })).toEqual(['unfinished']);
		expect(kinds({ ads: [ad({ paid: 1 })], me: { user: { id: 1 }, admin: false } })).toEqual([
			'noStars'
		]);
		expect(kinds({ places: [place({ blocked: 1 })] })).toEqual(['blocked']);
		expect(notices({ ads: [ad({ end: '2026-12-25' })] }, NOW)).toMatchObject([
			{ kind: 'ending', last: '2026-12-24' }
		]);
		expect(kinds({ ads: [ad({ end: '2026-12-26' })] })).toEqual([]);
		const style = { background: '#ffffff', color: '#dddddd', accent: '#0974ad' };
		expect(kinds({ ads: [ad({ style })] })).toEqual(['unreadable']);
	});

	test('compares click rates only with enough views', () => {
		const rows = (views: number) => [{ id: 'a', title: 'A', ...result(views, views / 100) }];
		const stats = (views: number) => ({ ctr: 4, ads: rows(views) }) as Stats;
		expect(kinds({ ads: [ad()], stats: stats(1000) })).toEqual(['weak']);
		expect(kinds({ ads: [ad()], stats: stats(100) })).toEqual([]);
		expect(lead(result(1000, 52), 4)).toBe(1.2);
		expect(lead(result(100, 9), 4)).toBeNull();
	});
});

describe('figures', () => {
	const series = (views: (weekday: number) => number, days = 14) =>
		Array.from({ length: days }, (_, i) => {
			const day = addDays('2026-12-01', i);
			const view = views(new Date(`${day}T00:00:00Z`).getUTCDay());
			return { day, view, click: 1, reward: 0 };
		});

	test('finds the rhythm of the week, not from a single week', () => {
		expect(weekRhythm(series((day) => (day === 0 ? 70 : day === 2 ? 10 : 30)))).toEqual({
			best: 0,
			worst: 2,
			high: 70,
			low: 10
		});
		expect(weekRhythm(series((day) => day, 7))).toBeNull();
		expect(weekRhythm(series(() => 5))).toBeNull();
	});

	test('shows no percentage without anything to compare with', () => {
		expect(change(15, 10)).toBe(50);
		expect(change(5, 0)).toBeNull();
	});

	test('writes the days as a table for a spreadsheet', () => {
		expect(asCsv(series(() => 3, 1))).toBe('day,views,clicks,rewards\n2026-12-01,3,1,0');
	});
});

describe('the form', () => {
	test('turns what people paste into a link', () => {
		for (const [typed, link] of [
			['@channel', 'https://t.me/channel'],
			['https://t.me/@channel', 'https://t.me/channel'],
			['t.me/channel', 'https://t.me/channel'],
			[' example.org/a?b=c ', 'https://example.org/a?b=c'],
			['https://t.me/https://example.org/a', 'https://example.org/a'],
			['http://example.org', 'http://example.org'],
			['just words', 'just words'],
			['https://t.me/', 'https://t.me/']
		])
			expect(linkOf(typed)).toBe(link);
	});

	test('says how long an advert runs', () => {
		expect(runtime({ start: '2026-12-24', end: '2027-01-07' }, NOW)).toEqual({
			first: '2026-12-24',
			last: '2027-01-06',
			days: 14
		});
		expect(runtime({ end: '2026-12-23' }, NOW)).toEqual({
			first: '2026-12-22',
			last: '2026-12-22',
			days: 1
		});
		expect(runtime({ start: '2026-12-24' }, NOW)).toBeNull();
		expect(runtime({ start: '2026-12-24', end: '2026-12-24' }, NOW)).toBeNull();
		expect(today(NOW)).toBe('2026-12-22');
	});

	test('every style can be read, and a weak one gets the nearest colours that can', () => {
		for (const preset of STYLE_PRESETS) {
			const { text, button } = readability(preset);
			expect([preset.key, Math.min(text, button) >= READABLE]).toEqual([preset.key, true]);
			expect(readableColours(preset)).toEqual({ color: null, accent: null });
		}
		const weak = { background: '#ffffff', color: '#dddddd', accent: '#eeeeee' };
		const { color, accent } = readableColours(weak);
		const fixed = readability({ ...weak, color: color!, accent: accent! });
		expect(Math.min(fixed.text, fixed.button)).toBeGreaterThanOrEqual(READABLE);
	});

	test('names what was changed', () => {
		const draft = emptyDraft();
		expect(changedFields(draft, emptyDraft())).toEqual([]);
		draft.url += ' ';
		expect(changedFields(draft, emptyDraft())).toEqual([]);
		draft.weight = 3;
		draft.de.title = 'Titel';
		expect(changedFields(draft, emptyDraft())).toEqual(['de', 'weight']);
	});

	test('goes on with a kept draft and drops what is damaged', () => {
		const draft = emptyDraft();
		draft.en.title = 'Our channel';
		draft.categories = ['news'];
		expect(readDraft(JSON.stringify(draft))).toEqual(draft);
		for (const raw of [null, '', '{', 'null', '7', '{}', JSON.stringify(emptyDraft())])
			expect(readDraft(raw)).toBeNull();
		const damaged = {
			en: { title: 5, body: 'Text' },
			weight: '3',
			categories: ['x'],
			variant: 'y'
		};
		expect(readDraft(JSON.stringify(damaged))).toEqual({
			...emptyDraft(),
			en: { title: '', body: 'Text', cta: '' }
		});
	});
});

describe('what the manager shows of an advert and a placement', () => {
	test('the picture sent to the bot, and no clip that only the server can read', () => {
		expect(pictureOf(ad())).toBeUndefined();
		const sent = ad({ image_file_id: 'x', image_rev: 3, video: 'https://t.me/channel/1' });
		expect(pictureOf(sent)).toBe('/litfass/v1/media/a?v=3');
		expect(cardOf(sent)).toMatchObject({ id: 'a', image: '/litfass/v1/media/a?v=3' });
		expect(cardOf(sent).video).toBeUndefined();
	});

	test('the code to build in carries the feed of the placement', () => {
		const site = snippetOf({ kind: 'web', key: 'k1' }, 'https://example.com');
		expect(site).toContain("'https://example.com/litfass/v1/feed/k1'");
		expect(site).toContain('@militaernews/litfass');
		const bot = snippetOf({ kind: 'bot', key: 'k2' }, 'https://example.com');
		expect(bot).toContain('FEED_URL = "https://example.com/litfass/v1/feed/k2"');
		expect(bot).toContain('from litfass import');
	});
});
