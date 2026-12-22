/** What this browser keeps for the site, so that the settings can show it and remove it.
 *
 * Pure rules; `BrowserMemory.svelte` reads and writes the storage. Every entry the site
 * writes belongs in RULES, CHOICES or TAB_ONLY: the test compares them with the source,
 * because an entry that is missing here is one that nobody can find or clear. */
import { formatDate } from '../date.js';
import { parseProgress } from '../docReading.js';

export type KeptId =
	| 'favorites'
	| 'tools'
	| 'trail'
	| 'searches'
	| 'guides'
	| 'papers'
	| 'countries'
	| 'changelog'
	| 'login'
	| 'viz'
	| 'geo'
	| 'chart'
	| 'socmed'
	| 'litfass'
	| 'install'
	| 'older';

export interface KeptItem {
	text: string;
	href?: string;
	/** A second fact, for example how far a guide has been read. */
	note?: string;
}

interface Contents {
	items: KeptItem[];
	/** How many things there are, when that is not the number of `items`. */
	count?: number;
}

export interface Kept extends Required<Contents> {
	id: KeptId;
	/** The storage entries behind it. */
	keys: string[];
	/** Size of the entries as text. */
	bytes: number;
}

/** Names for what is stored as an id. */
export interface Names {
	tool: (id: string) => KeptItem | undefined;
	guide: (slug: string) => KeptItem | undefined;
	paper: (slug: string) => KeptItem | undefined;
	country: (code: string) => KeptItem | undefined;
}

interface Rule {
	id: KeptId;
	keys: readonly string[];
	/** Nothing in the list means nothing is remembered, even when the entry exists. */
	list?: boolean;
	read?: (values: unknown[], names: Names) => Contents;
}

/** Chosen on the settings page itself, so they have their own controls there. */
export const CHOICES: readonly string[] = ['mn-sv:theme', 'PARAGLIDE_LOCALE'];
/** Kept in the tab's own storage, which ends with the tab. */
export const TAB_ONLY: readonly string[] = [
	'mn:login-next:v1',
	'mn:socmed-facts:v1',
	'mn:socmed-log:v1',
	'mn:viz-picture:v1'
];

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const texts = (value: unknown): string[] =>
	Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
const fields = (value: unknown): Record<string, unknown> =>
	value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
const rows = (value: unknown): Record<string, unknown>[] =>
	Array.isArray(value) ? value.map(fields) : [];
const day = (value: unknown): string => formatDate(typeof value === 'number' ? value : text(value));

/** What a tool keeps on its shelf (`lib/shelf.svelte.ts`), without the ones nobody touched. */
const shelf = (kept: unknown): Contents => {
	const own = rows(fields(kept).list).filter((entry) => !entry.untouched);
	return {
		items: own
			.map((entry) => ({ text: text(fields(entry.doc).title), note: day(entry.at) }))
			.filter((entry) => entry.text),
		count: own.length
	};
};

const tools: Rule['read'] = ([ids], names) => ({
	items: texts(ids).map((id) => names.tool(id) ?? { text: id })
});

/** In the order the settings show them. */
export const RULES: readonly Rule[] = [
	{ id: 'favorites', keys: ['mn:favorites:v1'], list: true, read: tools },
	{ id: 'tools', keys: ['mn:recent-tools:v1'], list: true, read: tools },
	{
		id: 'trail',
		keys: ['mn:trail:v1'],
		list: true,
		read: ([pages]) => ({
			items: rows(pages)
				.map(({ title, href }) => ({ text: text(title), href: text(href) }))
				.filter((page) => page.text && page.href.startsWith('/'))
		})
	},
	{
		id: 'searches',
		keys: ['mn:recent-searches:v1'],
		list: true,
		read: ([pages]) => ({
			items: Object.values(fields(pages))
				.flatMap(texts)
				.map((term) => ({ text: term }))
		})
	},
	{
		id: 'guides',
		keys: ['mn:recent-docs:v1', 'mn:doc-progress:v1'],
		list: true,
		read: ([recent, progress], names) => {
			const read = parseProgress(JSON.stringify(progress ?? {}));
			const begun = Object.keys(read).filter((slug) => read[slug].far > 0);
			return {
				items: [...new Set([...texts(recent), ...begun])].map((slug) => ({
					...(names.guide(slug) ?? { text: slug }),
					...(read[slug]?.far ? { note: `${read[slug].done ? 100 : read[slug].far} %` } : {})
				}))
			};
		}
	},
	{
		id: 'papers',
		keys: ['mn:paper-progress:v1'],
		list: true,
		read: ([progress], names) => {
			const read = Object.entries(fields(progress)).flatMap(([slug, numbers]) =>
				Array.isArray(numbers) && numbers.length ? [{ slug, many: numbers.length }] : []
			);
			return {
				items: read.map(({ slug, many }) => ({
					...(names.paper(slug) ?? { text: slug }),
					note: String(many)
				})),
				count: read.reduce((sum, { many }) => sum + many, 0)
			};
		}
	},
	{
		id: 'countries',
		keys: ['mn:countries:v1'],
		list: true,
		read: ([kept], names) => ({
			items: texts(fields(kept).codes).map((code) => names.country(code) ?? { text: code })
		})
	},
	{ id: 'chart', keys: ['mn:charts:v1', 'chartDataV4'], read: ([charts]) => shelf(charts) },
	{
		id: 'geo',
		keys: [
			'mn:maps:v1',
			'mapCircles',
			'mn:geo:places',
			'mn:geo:links',
			'mn:geo:v1',
			'mapLegendTexts',
			'nextCircleId',
			'displayLegend',
			'customMapSources',
			'selectedMapIndex'
		],
		read: ([maps, points, places, links]) => {
			// The points of the tool before the rebuild count until they are part of a map.
			const own = maps ? shelf(maps) : { items: [], count: rows(points).length };
			const more = [...rows(places), ...rows(links)]
				.map((entry) => ({ text: text(entry.name) }))
				.filter((entry) => entry.text);
			return { items: [...own.items, ...more], count: (own.count ?? 0) + more.length };
		}
	},
	{
		id: 'viz',
		keys: [
			'mn:viz-searches:v1',
			'search_history_v3',
			'last_uploaded_image',
			'search_inputs_v1',
			'last_search_results_v2',
			'welcome_tutorial_seen_v1'
		],
		read: ([searches, history, image]) => {
			// Searches kept since past ones can be repeated, and those of earlier versions.
			const past = rows(searches).map(({ text: words, at }) => ({
				text: text(words),
				note: day(at)
			}));
			const old = rows(history).map(({ searchParams, timestamp }) => {
				const { tags, imageFileName } = fields(searchParams);
				return { text: texts(tags).join(', ') || text(imageFileName), note: day(timestamp) };
			});
			return {
				items: [{ text: text(fields(image).name) }, ...past, ...old].filter((entry) => entry.text),
				count: past.length + old.length
			};
		}
	},
	{
		id: 'socmed',
		keys: [
			'mn:socmed-tools:v1',
			'mn-sv:socmed:pinned',
			'mn-sv:socmed:platform',
			'mn-sv:socmed:last-page'
		],
		read: ([used, pinned]) => {
			const { starred, recent } = fields(used);
			return {
				items: [],
				count: new Set([...texts(starred), ...texts(recent), ...texts(pinned)]).size
			};
		}
	},
	{
		id: 'litfass',
		keys: ['mn:litfass-draft:v1'],
		// The one advert that is still being written.
		read: ([draft]) => {
			const title = text(fields(fields(draft).en).title);
			return { items: [{ text: title || text(fields(draft).url) }], count: 1 };
		}
	},
	{
		id: 'changelog',
		keys: ['mn:changelog-seen:v1'],
		// One date, not a number of things.
		read: ([seen]) => ({ items: [{ text: day(seen) }].filter((entry) => entry.text), count: 0 })
	},
	{
		id: 'login',
		keys: ['mn:login:v1'],
		read: ([way]) => ({ items: [{ text: way === 'google' ? 'Google' : 'Telegram' }], count: 0 })
	},
	{ id: 'install', keys: ['mn-sv:install-dismissed'] }
];

const KNOWN = new Set([...RULES.flatMap((rule) => rule.keys), ...CHOICES]);

export type Reader = (key: string) => string | null;

function parse(raw: string | null): unknown {
	try {
		return JSON.parse(raw ?? 'null');
	} catch {
		return raw;
	}
}

const sizeOf = (keys: readonly string[], get: Reader) =>
	new TextEncoder().encode(keys.map((key) => key + (get(key) ?? '')).join('')).length;

/** What is stored right now, in the order of RULES. `keys` are all entries of the storage;
 *  what no rule knows was written by an earlier version of the site. */
export function readKept(keys: readonly string[], get: Reader, names: Names): Kept[] {
	const found: Kept[] = RULES.flatMap((rule) => {
		const present = rule.keys.filter((key) => keys.includes(key));
		if (!present.length) return [];
		const { items, count = items.length } = rule.read?.(
			rule.keys.map((key) => parse(get(key))),
			names
		) ?? { items: [], count: 0 };
		if (rule.list && !count) return [];
		return [{ id: rule.id, keys: present, bytes: sizeOf(present, get), items, count }];
	});
	const older = keys.filter((key) => !KNOWN.has(key)).toSorted();
	if (older.length) {
		found.push({
			id: 'older',
			keys: older,
			bytes: sizeOf(older, get),
			items: older.map((key) => ({ text: key })),
			count: older.length
		});
	}
	return found;
}

/** `0.4 kB`, `1.2 MB` in the reader's language. */
export function formatSize(bytes: number, locale: string): string {
	const large = bytes >= 1_000_000;
	return new Intl.NumberFormat(locale, {
		style: 'unit',
		unit: large ? 'megabyte' : 'kilobyte',
		maximumFractionDigits: 1
	}).format(Math.max(0.1, bytes / (large ? 1_000_000 : 1000)));
}
