import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { CHOICES, formatSize, readKept, RULES, TAB_ONLY } from '#lib/settings/kept.js';

const names = {
	tool: (id: string) => (id === 'viz' ? { text: 'Viz', href: '/viz' } : undefined),
	guide: (slug: string) => ({ text: `Guide ${slug}`, href: `/docs/${slug}` }),
	paper: (slug: string) => ({ text: `Paper ${slug}`, href: `/research/${slug}` }),
	country: (code: string) => ({ text: `Country ${code}`, href: `/intel/${code}` })
};
const read = (stored: Record<string, unknown>) => {
	const raw = Object.fromEntries(
		Object.entries(stored).map(([key, value]) => [
			key,
			typeof value === 'string' ? value : JSON.stringify(value)
		])
	);
	return readKept(Object.keys(raw), (key) => raw[key] ?? null, names);
};

describe('what this browser keeps', () => {
	test('names tools and pages and keeps what has no name any more', () => {
		const [favorites, trail] = read({
			'mn:favorites:v1': ['viz', 'gone'],
			'mn:trail:v1': [
				{ href: '/docs/geo', title: 'Geo' },
				{ href: 'https://example.org', title: 'Elsewhere' }
			]
		});
		expect(favorites.items).toEqual([{ text: 'Viz', href: '/viz' }, { text: 'gone' }]);
		expect(favorites.count).toBe(2);
		expect(trail.items).toEqual([{ text: 'Geo', href: '/docs/geo' }]);
	});

	test('joins the guides that were opened and the ones that were read', () => {
		const [guides] = read({
			'mn:recent-docs:v1': ['geo'],
			'mn:doc-progress:v1': { viz: { far: 96, done: true }, geo: { far: 40 }, chart: { far: 0 } }
		});
		expect(guides.items).toEqual([
			{ text: 'Guide geo', href: '/docs/geo', note: '40 %' },
			{ text: 'Guide viz', href: '/docs/viz', note: '100 %' }
		]);
	});

	test('names the countries somebody follows', () => {
		const [countries] = read({ 'mn:countries:v1': { codes: ['UA', 'PL'], seen: { UA: 1 } } });
		expect(countries.count).toBe(2);
		expect(countries.items[0]).toEqual({ text: 'Country UA', href: '/intel/UA' });
		// Nobody is followed any more, so there is nothing to show.
		expect(read({ 'mn:countries:v1': { codes: [], seen: {} } })).toEqual([]);
	});

	test('adds up the findings that were read in the papers', () => {
		const [papers] = read({
			'mn:paper-progress:v1': { framing: [2, 1, 3], audience: [], retrieval: [4] }
		});
		expect(papers.count).toBe(4);
		expect(papers.items).toEqual([
			{ text: 'Paper framing', href: '/research/framing', note: '3' },
			{ text: 'Paper retrieval', href: '/research/retrieval', note: '1' }
		]);
	});

	test('counts charts, markers and searches of the tools', () => {
		const kept = read({
			'mn:charts:v1': {
				open: 'a',
				list: [
					{ id: 'a', at: 1_797_000_000_000, doc: { title: 'Losses' } },
					{ id: 'b', at: 1_797_000_000_000, doc: { title: '' } },
					{ id: 'c', at: 0, doc: { title: 'Example' }, untouched: true }
				]
			},
			mapCircles: [{}, {}, {}],
			search_history_v3: [
				{ timestamp: 1_797_000_000_000, searchParams: { tags: ['tank', 'field'] } }
			],
			last_uploaded_image: { name: 'photo.jpg', dataUrl: 'data:,' }
		});
		expect(kept.map(({ id, count }) => [id, count])).toEqual([
			['chart', 2],
			['geo', 3],
			['viz', 1]
		]);
		expect(kept[0].items.map((item) => item.text)).toEqual(['Losses']);
		expect(kept[2].items.map((item) => item.text)).toEqual(['photo.jpg', 'tank, field']);
	});

	test('names the searches that can be repeated in Viz', () => {
		const [viz] = read({
			'mn:viz-searches:v1': [
				{ id: 'words:tank', at: 1_797_000_000_000, text: 'tank', within: '', found: 4 },
				{ id: 'b', at: 0, text: 'photo.jpg', within: '', found: 2, picture: 'data:image/webp,' }
			]
		});
		expect([viz.id, viz.count]).toEqual(['viz', 2]);
		expect(viz.items.map((item) => item.text)).toEqual(['tank', 'photo.jpg']);
	});

	test('counts the maps of the rebuilt Geo, not the points they came from', () => {
		const [geo] = read({
			'mn:maps:v1': {
				open: 'a',
				list: [
					{ id: 'a', at: 1_797_000_000_000, doc: { title: 'Front line', items: [{}, {}] } },
					{ id: 'b', at: 0, doc: { title: 'Empty map' }, untouched: true }
				]
			},
			mapCircles: [{}, {}, {}],
			'mn:geo:places': [{ id: 'R1', name: 'Kyiv', area: 'Ukraine' }],
			'mn:geo:links': [{ name: 'My layer', url: 'https://example.org/map' }]
		});
		expect(geo.count).toBe(3);
		expect(geo.items.map((item) => item.text)).toEqual(['Front line', 'Kyiv', 'My layer']);
	});

	test('an emptied list is nothing, a single fact has no number', () => {
		const kept = read({
			'mn:favorites:v1': [],
			'mn:recent-searches:v1': { docs: [] },
			'mn:changelog-seen:v1': '2026-12-21',
			'mn:login:v1': 'google'
		});
		expect(kept.map(({ id }) => id)).toEqual(['changelog', 'login']);
		expect(kept.map(({ count }) => count)).toEqual([0, 0]);
		expect(kept.map(({ items }) => items)).toEqual([
			[{ text: '21 DEC 2026' }],
			[{ text: 'Google' }]
		]);
	});

	test('survives broken entries and shows the ones of earlier versions', () => {
		const kept = read({
			'mn:favorites:v1': '{broken',
			'mn:charts:v1': 'null',
			mapCircles: '7',
			'mn-plan': 'x',
			'mn-sv:theme': 'dark'
		});
		expect(kept.map(({ id, count }) => [id, count])).toEqual([
			['chart', 0],
			['geo', 0],
			['older', 1]
		]);
		expect(kept[2].items).toEqual([{ text: 'mn-plan' }]);
		expect(kept[2].bytes).toBe('mn-planx'.length);
	});

	test('writes sizes in the language of the reader', () => {
		expect(formatSize(12, 'en')).toBe('0.1 kB');
		expect(formatSize(1540, 'de')).toBe('1,5 kB');
		expect(formatSize(2_340_000, 'en')).toBe('2.3 MB');
	});

	test('knows every entry the site writes', async () => {
		const known = new Set([...RULES.flatMap((rule) => rule.keys), ...CHOICES, ...TAB_ONLY]);
		const found = new Set<string>();
		for await (const path of new Glob('**/*.{ts,svelte,html}').scan('frontend/src')) {
			if (/lib\/(paraglide|server|settings)\//.test(path)) continue;
			const source = await Bun.file(`frontend/src/${path}`).text();
			const patterns = [/['"`]((?:mn|mn-sv):[a-z][a-z0-9-]*(?::[a-z0-9-]+)*)['"`]/g];
			// The older tools name their entries without a prefix.
			if (/localStorage|createPersistentState/.test(source)) {
				patterns.push(
					/(?:KEY|DISMISSED) = '([^']+)'/g,
					/createPersistentState(?:<.+?>)?\(\s*'([^']+)'/g,
					/localStorage\.\w+Item\('([^']+)'/g
				);
			}
			for (const pattern of patterns)
				for (const [, key] of source.matchAll(pattern)) found.add(key);
		}
		// Written by nothing any more, see lib/entitlement.ts; settings list it as an old entry.
		found.delete('mn-plan');
		// A new entry? Add it to RULES in lib/settings/kept.ts, so readers can see and clear it.
		expect([...found].filter((key) => !known.has(key))).toEqual([]);
		expect(found.size).toBeGreaterThan(20);
	});
});
