/** The live aircraft of the geo map: one question to the source for all visitors. */
import { afterEach, describe, expect, test } from 'bun:test';
import { ANONYMOUS, rightsFor, type Viewer } from '#lib/rights.js';
import { invalidate } from '#lib/server/core/cache.js';
import { GET } from '../../frontend/src/routes/api/geo/aircraft/+server.js';

const realFetch = globalThis.fetch;
let asked = 0;
function answer(response: () => Response) {
	asked = 0;
	globalThis.fetch = (async () => {
		asked += 1;
		return response();
	}) as unknown as typeof fetch;
}

const event = (viewer: Viewer) => ({ locals: { viewer } }) as unknown as Parameters<typeof GET>[0];
const pro: Viewer = {
	...ANONYMOUS,
	signedIn: true,
	id: '1',
	role: 'pro',
	rights: rightsFor('pro')
};

afterEach(() => {
	globalThis.fetch = realFetch;
	invalidate('geo:aircraft');
});

describe('live aircraft', () => {
	test('several maps share one answer, reduced to what they show', async () => {
		answer(() =>
			Response.json({
				ac: [
					{
						hex: 'ae1234',
						flight: 'JAKE11 ',
						t: 'R135',
						lat: 44,
						lon: 34,
						alt_baro: 30000,
						gs: 400
					},
					{ hex: 'ae5678', flight: 'NOPLACE' }
				]
			})
		);
		const [one, two] = await Promise.all([GET(event(pro)), GET(event(pro))]);
		expect(asked).toBe(1);
		expect(one.status).toBe(200);
		expect(one.headers.get('cache-control')).toStartWith('private');
		const { at, list } = await one.json();
		expect(Date.now() - at).toBeLessThan(5_000);
		expect(list).toEqual([expect.objectContaining({ hex: 'ae1234', callsign: 'JAKE11' })]);
		expect((await two.json()).list).toHaveLength(1);
	});

	test('a source that is down is said, not hidden', async () => {
		answer(() => new Response('', { status: 503 }));
		const response = await GET(event(pro));
		expect(response.status).toBe(502);
		expect(await response.json()).toEqual({ error: 'unavailable' });
	});

	test('without a pass there is no answer', async () => {
		answer(() => Response.json({ ac: [] }));
		await expect((async () => GET(event(ANONYMOUS)))()).rejects.toMatchObject({ status: 401 });
		expect(asked).toBe(0);
	});
});
