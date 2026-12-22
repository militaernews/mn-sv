import { describe, expect, test } from 'bun:test';
import { addressParts } from '../../frontend/src/lib/socmed/address.js';
import {
	factValue,
	fieldKind,
	kindsOf,
	missingKinds,
	readFacts,
	splitName,
	toolValues
} from '../../frontend/src/lib/socmed/facts.js';
import { operatorsIn } from '../../frontend/src/lib/socmed/operators.js';
import {
	allTools,
	buildToolUrl,
	ownSearchUrl,
	quickSearchUrl,
	quickTokens,
	searchToolkit
} from '../../frontend/src/lib/socmed/search.js';
import { STATE_RULES, isGone, toolState } from '../../frontend/src/lib/socmed/state.js';
import { TOOLKIT } from '../../frontend/src/lib/socmed/toolkit.js';

const tools = allTools(TOOLKIT);
const tool = (label: string) => {
	const hit = tools.find((item) => item.tool.label === label);
	if (!hit) throw new Error(`no tool "${label}"`);
	return hit.tool;
};

describe('the toolkit list', () => {
	test('every field asks for a known kind of fact', () => {
		const unsorted = tools.flatMap(({ tool }) =>
			(tool.fields ?? []).filter((field) => !fieldKind(field)).map((field) => field.placeholder)
		);
		expect(unsorted).toEqual([]);
	});

	test('every search has an id of its own, so it can be starred', () => {
		expect(new Set(tools.map((hit) => hit.id)).size).toBe(tools.length);
	});

	test('working searches are encrypted, except for one site that offers nothing else', () => {
		const plain = tools.filter(({ tool }) => tool.url?.startsWith('http:') && !isGone(tool));
		expect(plain.map((hit) => hit.id)).toEqual(['emailusername/username/general-search-via-uvrx']);
	});

	test('addresses carry no leftovers of somebody else’s session', () => {
		for (const { tool } of tools) {
			if (!tool.url) continue;
			const { searchParams, hash } = new URL(tool.url.replaceAll(/[{}]/g, ''));
			expect(hash.startsWith('#q=')).toBe(false);
			for (const key of ['gs_l', 'ei', 'sxsrf', 'ved', 'gfe_rd', 'gws_rd', 'gclid'])
				expect(searchParams.has(key)).toBe(false);
			expect(tool.url).not.toMatch(/theFrame|fb100window/);
		}
	});

	test('every rule about a closed or restricted service still concerns a search', () => {
		for (const rule of STATE_RULES)
			expect({
				rule,
				hits: tools.some(({ tool }) => rule.test(tool.url ?? tool.bookmarklet ?? ''))
			}).toEqual({ rule, hits: true });
	});

	test('scripts look up the selected text and survive every alphabet', () => {
		const visited: string[] = [];
		const run = (label: string, selected: string, answer: string | null) => {
			const code = tool(label).bookmarklet?.replace(/^javascript:/, '') ?? '';
			const place = {
				set href(address: string) {
					visited.push(address);
				}
			};
			new Function('getSelection', 'prompt', 'location', code)(
				() => ({ toString: () => selected }),
				() => answer,
				place
			);
		};
		run('Search X (Twitter)', ' Київ ', null);
		run('Search Internet Archive', '', 'example.com/a b');
		run('Facebook (FB) Search', '', null);
		expect(visited).toEqual([
			'https://x.com/search?q=%D0%9A%D0%B8%D1%97%D0%B2',
			'https://web.archive.org/web/*/example.com%2Fa%20b'
		]);
	});

	test('a search that is gone says why', () => {
		for (const { tool } of tools) {
			const { state, reason, service } = toolState(tool);
			if (state === 'gone') expect(reason).toBeTruthy();
			if (state !== 'open') expect(service).toBeTruthy();
		}
		expect(toolState({ label: 'x', url: 'https://example.com/{a}' })).toEqual({ state: 'open' });
	});
});

describe('what somebody typed', () => {
	const cases: [string, ReturnType<typeof readFacts>][] = [
		['  ', {}],
		['nasa', { phrase: 'nasa', account: 'nasa', name: 'nasa' }],
		['@nasa', { account: 'nasa', phrase: 'nasa' }],
		['"fog of war"', { phrase: 'fog of war' }],
		['„Nebel des Krieges“', { phrase: 'Nebel des Krieges' }],
		['fog of war', { phrase: 'fog of war' }],
		['Vincent van Gogh', { phrase: 'Vincent van Gogh', name: 'Vincent van Gogh' }],
		['jane doe', { phrase: 'jane doe', name: 'jane doe' }],
		['Київ', { phrase: 'Київ', name: 'Київ' }],
		['#osint', { phrase: '#osint' }],
		['22 December 2026', { phrase: '22 December 2026' }],
		['jane@example.org', { email: 'jane@example.org', phrase: 'jane@example.org' }],
		['192.0.2.7', { ip: '192.0.2.7', phrase: '192.0.2.7' }],
		['nasa.gov', { website: 'nasa.gov', phrase: 'nasa.gov' }],
		['48.8584, 2.2945', { lat: '48.8584', lon: '2.2945' }]
	];
	for (const [text, facts] of cases)
		test(`"${text}"`, () => {
			expect(readFacts(text)).toEqual(facts);
		});

	test('a number can be an account, a page or a post', () => {
		expect(readFacts('123456789')).toEqual({
			id: '123456789',
			page: '123456789',
			post: '123456789',
			video: '123456789',
			phrase: '123456789'
		});
	});

	test('links give the account, the number or the video in them', () => {
		expect(readFacts('https://x.com/nasa/status/1')).toEqual({ account: 'nasa' });
		expect(readFacts('t.me/s/durov')).toEqual({ account: 'durov' });
		expect(readFacts('https://www.instagram.com/nasa/')).toEqual({ account: 'nasa' });
		expect(readFacts('https://www.tiktok.com/@nasa')).toEqual({ account: 'nasa' });
		expect(readFacts('https://www.facebook.com/profile.php?id=100064')).toEqual({ id: '100064' });
		expect(readFacts('https://youtu.be/dQw4w9WgXcQ')).toEqual({ video: 'dQw4w9WgXcQ' });
		expect(readFacts('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
			video: 'dQw4w9WgXcQ'
		});
		expect(readFacts('https://x.com/search?q=nasa')).toEqual({ website: 'x.com' });
		expect(readFacts('https://www.example.com/about')).toEqual({ website: 'example.com' });
	});

	test('a map link is a place, although it holds an @', () => {
		expect(readFacts('https://www.google.com/maps/@48.8584,2.2945,15z')).toEqual({
			lat: '48.8584',
			lon: '2.2945'
		});
	});
});

describe('facts fill the fields', () => {
	test('names are split and joined', () => {
		expect(splitName('Vincent van Gogh')).toEqual({ first: 'Vincent', last: 'van Gogh' });
		expect(splitName('Jane Mary Doe')).toEqual({ first: 'Jane Mary', last: 'Doe' });
		expect(splitName('Jane')).toBeNull();
		expect(factValue({ name: 'Jane Doe' }, 'last')).toBe('Doe');
		expect(factValue({ first: 'Jane', last: 'Doe' }, 'name')).toBe('Jane Doe');
	});

	test('a pasted link, an @, quotation marks and a decimal comma are understood', () => {
		expect(factValue({ account: ' @nasa ' }, 'account')).toBe('nasa');
		expect(factValue({ account: 'https://x.com/nasa' }, 'account')).toBe('nasa');
		expect(factValue({ account2: 'https://x.com/esa' }, 'account2')).toBe('esa');
		expect(factValue({ video: 'https://youtu.be/dQw4w9WgXcQ' }, 'video')).toBe('dQw4w9WgXcQ');
		expect(factValue({ phrase: '"fog of war"' }, 'phrase')).toBe('fog of war');
		expect(factValue({ lat: '48,8584' }, 'lat')).toBe('48.8584');
		expect(factValue({ website: 'https://example.com/a/' }, 'website')).toBe('example.com/a');
		expect(factValue({ phrase: 'either/or' }, 'phrase')).toBe('either/or');
	});

	test('a place brings a radius along', () => {
		const search = tool('Posts based on location');
		expect(missingKinds(search, {})).toEqual(['lat', 'lon', 'distance']);
		const facts = { lat: '48.8584', lon: '2.2945' };
		expect(missingKinds(search, facts)).toEqual([]);
		const url = new URL(buildToolUrl(search, toolValues(search, facts)));
		expect(url.searchParams.get('q')).toBe('geocode:48.8584,2.2945,5km');
		expect(factValue({ ...facts, distance: '20' }, 'distance')).toBe('20');
	});

	test('a hashtag loses its # and its spaces', () => {
		const hashtag = { label: 'x', url: 'https://example.com/{t}', fields: [] as never[] };
		const search = {
			...hashtag,
			fields: [{ name: 't', placeholder: 'Keyword/Phrase', as: 'tag' as const }]
		};
		expect(toolValues(search, { phrase: '#fog of war' })).toEqual({ t: 'fogofwar' });
	});

	test('kinds are counted once per search', () => {
		const twitter = TOOLKIT[0].sections[0].tools;
		const account = kindsOf(twitter).find((item) => item.kind === 'account');
		expect(account?.count).toBeGreaterThan(1);
		expect(account?.count).toBeLessThanOrEqual(twitter.length);
	});
});

describe('what an address says', () => {
	const search = {
		label: 'x',
		url: 'https://www.example.com/search?q=%22{a}%22+site%3Aexample.org',
		fields: [{ name: 'a', placeholder: 'Phrase' }]
	};

	test('typed values stand out and gaps have a name', () => {
		expect(addressParts(search, { a: ' fog of war ' })).toEqual([
			{ text: 'example.com', kind: 'host' },
			{ text: '/search?q="', kind: 'plain' },
			{ text: 'fog of war', kind: 'value' },
			{ text: '" site:example.org', kind: 'plain' }
		]);
		expect(addressParts(search, {}, { a: 'Word' })[2]).toEqual({ text: 'Word', kind: 'gap' });
	});

	test('the slash behind a bare host goes, the one before a value stays', () => {
		expect(addressParts({ label: 'x', url: 'https://example.com/' }, {})).toEqual([
			{ text: 'example.com', kind: 'host' }
		]);
		expect(addressParts({ label: 'x', url: 'http://www.example.com/a' }, {})).toEqual([
			{ text: 'http://www.example.com', kind: 'host' },
			{ text: '/a', kind: 'plain' }
		]);
		expect(
			addressParts({ ...search, url: 'https://example.com/{a}' }, { a: 'nasa' }).map(
				(part) => part.text
			)
		).toEqual(['example.com', '/', 'nasa']);
	});

	test('search words are found in the query, not in ordinary words', () => {
		expect(operatorsIn('https://x.com/search?q=from%3A{a}+since%3A{b}')).toEqual(['from', 'since']);
		expect(operatorsIn('https://www.google.com/search?q=site:a.com+OR+site:b.com')).toEqual([
			'or',
			'site'
		]);
		expect(operatorsIn('https://example.com/?q=%22{a}%22+-inurl:status')).toEqual([
			'exact',
			'without',
			'inurl'
		]);
		expect(operatorsIn('https://example.com/well-known/{a}?from=1')).toEqual([]);
	});
});

describe('quick search', () => {
	test('each refinement is one piece of the query', () => {
		const refine = {
			exact: true,
			without: 'game, -film',
			after: '2026-01-01',
			before: '2026-02-01',
			filetype: 'pdf'
		};
		expect(quickTokens('fog of war', 'telegram', refine).map((token) => token.text)).toEqual([
			'"fog of war"',
			'-game',
			'-film',
			'after:2026-01-01',
			'before:2026-02-01',
			'filetype:pdf',
			'site:t.me'
		]);
		expect(quickTokens('  ', 'telegram', refine)).toEqual([]);
		expect(quickTokens('"a b"', 'web', { exact: true })).toEqual([
			{ text: '"a b"', operator: 'exact' }
		]);
	});

	test('the platform’s own search leaves out what it does not know', () => {
		const refine = { after: '2026-01-01', filetype: 'pdf' };
		const query = (address: string, name: string) => new URL(address).searchParams.get(name);
		expect(query(ownSearchUrl('nasa', 'x', refine), 'q')).toBe('nasa since:2026-01-01');
		expect(query(ownSearchUrl('nasa', 'youtube', refine), 'search_query')).toBe('nasa');
		expect(ownSearchUrl('nasa', 'telegram')).toBe('');
		expect(ownSearchUrl('', 'x')).toBe('');
		expect(quickSearchUrl('nasa', 'web')).toBe('https://www.google.com/search?q=nasa');
	});

	test('the tool finder understands words of another language from their start', () => {
		const german = () => 'Ort Wort oder Ausdruck';
		expect(searchToolkit(TOOLKIT, 'Ausdr', german)).toHaveLength(tools.length);
		expect(searchToolkit(TOOLKIT, 'druck', german)).toHaveLength(0);
		expect(searchToolkit(TOOLKIT, 'Ausdr location', german).length).toBeGreaterThan(0);
	});
});
