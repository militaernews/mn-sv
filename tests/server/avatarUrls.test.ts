import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { avatarUrls } from '#lib/server/newsmix/channels.js';

const originalFetch = globalThis.fetch;
let calls = 0;

function mockFiles(reply: () => Promise<Response> | Response) {
	calls = 0;
	globalThis.fetch = (async () => {
		calls += 1;
		return reply();
	}) as typeof fetch;
}

describe('newsmix avatar lookups', () => {
	beforeEach(() => {
		process.env.API_BASE_URL = 'http://data.test';
		process.env.BACKEND_API_KEY = 'key';
	});
	afterAll(() => {
		globalThis.fetch = originalFetch;
	});

	test('shares one file lookup between concurrent callers', async () => {
		mockFiles(async () => {
			await Bun.sleep(10);
			return Response.json({ files: [{ id: 'shared.a', key: '/avatars/shared.a.jpg' }] });
		});
		const [first, second] = await Promise.all([avatarUrls(['shared.a']), avatarUrls(['shared.a'])]);
		expect(calls).toBe(1);
		expect(first.get('shared.a')).toBe('/newsmix/api/avatar/%2Favatars%2Fshared.a.jpg');
		expect(second.get('shared.a')).toBe(first.get('shared.a'));
		// Once known, later requests do not call the backend again.
		await avatarUrls(['shared.a']);
		expect(calls).toBe(1);
	});

	test('does not retry a failed lookup on every request', async () => {
		mockFiles(() => new Response('boom', { status: 500 }));
		expect((await avatarUrls(['broken.a'])).size).toBe(0);
		expect(calls).toBe(1);
		expect((await avatarUrls(['broken.a'])).size).toBe(0);
		expect(calls).toBe(1);
	});
});
