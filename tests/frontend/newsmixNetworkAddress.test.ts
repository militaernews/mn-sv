import { describe, expect, test } from 'bun:test';
import { START, readPlace, writePlace, type NetworkPlace } from '#lib/newsmix/networkAddress.js';
import { NO_FILTERS } from '#lib/newsmix/networkFilter.js';
import { EMPTY_MAP, type NetworkMap } from '#lib/newsmix/networkMap.js';
import type { NetworkNode } from '#lib/newsmix/types.js';

const node = (id: number, username: string | null, community: number) =>
	({
		id,
		username,
		community,
		regions: ['UA'],
		language: 'German/English',
		category: 'osint'
	}) as NetworkNode;
const map: NetworkMap = {
	...EMPTY_MAP,
	nodes: [node(1, 'Alpha', 0), node(2, null, 0), node(3, 'gamma', 1), node(4, 'delta', 1)],
	communities: [
		{ id: 0, lead: 1, size: 2, internal: 0, path: '', labelX: 0, labelY: 0 },
		{ id: 1, lead: 4, size: 2, internal: 0, path: '', labelX: 0, labelY: 0 }
	]
};
const read = (query: string) => readPlace(new URLSearchParams(query), map);
/** The query a place is written to, without everything that is standard. */
const write = (place: Partial<NetworkPlace>) =>
	new URLSearchParams(
		Object.entries(writePlace({ ...START, ...place }, map)).flatMap(([key, [value, standard]]) =>
			value === standard ? [] : [[key, value]]
		)
	).toString();

describe('the address of the network page', () => {
	test('a bare address is the start, and the start needs no address', () => {
		expect(read('')).toEqual(START);
		expect(write({})).toBe('');
	});

	test('legacy flag countries in an address become ISO codes', () => {
		expect(read('region=🇺🇦').filters.regions).toEqual(['UA']);
		expect(write({ filters: { ...NO_FILTERS, regions: ['UA'] } })).toBe('region=UA');
	});

	test('channels without a language, country or kind set no filter', () => {
		const bare = { ...node(9, 'outsider', 0), language: null, regions: [], category: '' };
		const wider = { ...map, nodes: [...map.nodes, bare] };
		expect(readPlace(new URLSearchParams(), wider)).toEqual(START);
		expect(readPlace(new URLSearchParams('lang=&region=,&kind='), wider)).toEqual(START);
	});

	test('everything comes back as it was written', () => {
		const places: Partial<NetworkPlace>[] = [
			{ ask: 'bridges' },
			{ channel: 1 },
			{ ask: 'small', channel: 2 },
			{ group: 1 },
			{ from: 1, to: 3 },
			{ from: 3 },
			{ view: 'table', least: 5, size: 'influence', color: 'region' },
			{ at: { x: 120, y: -4, span: 300 } },
			{
				filters: {
					...NO_FILTERS,
					regions: ['UA'],
					languages: ['German', 'English'],
					categories: ['osint'],
					official: true,
					inFeeds: true,
					minReliability: 3,
					minSubscribers: 10_000
				}
			}
		];
		for (const place of places) expect(read(write(place))).toEqual({ ...START, ...place });
	});

	test('channels go in by handle, communities by their lead', () => {
		expect(decodeURIComponent(write({ channel: 1 }))).toBe('channel=@Alpha');
		expect(decodeURIComponent(write({ group: 1 }))).toBe('group=@delta');
		expect(read('channel=@ALPHA').channel).toBe(1);
		// Any member finds its community, so a link survives a new lead.
		expect(read('group=@gamma').group).toBe(1);
	});

	test('what is not on the map is left out', () => {
		expect(read('channel=@nobody&group=99&from=7&ask=who')).toEqual(START);
		expect(read('region=🇫🇷&lang=Klingon&kind=nothing&rel=9&subs=17&min=-3&at=1,2')).toEqual(START);
		expect(read('from=@Alpha&to=@Alpha')).toMatchObject({ from: 1, to: null });
		expect(read('at=1,2,0').at).toBeNull();
	});
});
