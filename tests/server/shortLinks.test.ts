import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import {
	createFwdLink,
	deleteFwdLink,
	getFwdStats,
	listFwdLinks
} from '#lib/server/data/dataApi.js';
import { startFakeDataApi, type FakeDataApi } from '../support/fakeDataApi.js';

const saved = { base: process.env.API_BASE_URL, key: process.env.BACKEND_API_KEY };
let api: FakeDataApi;

beforeAll(() => {
	api = startFakeDataApi(0);
	process.env.API_BASE_URL = api.url;
	process.env.BACKEND_API_KEY = 'shared-key';
});
beforeEach(() => api.reset());
afterAll(() => {
	api.stop(true);
	for (const [name, value] of [
		['API_BASE_URL', saved.base],
		['BACKEND_API_KEY', saved.key]
	] as const)
		if (value === undefined) delete process.env[name];
		else process.env[name] = value;
});

describe('short links', () => {
	test('are listed for their author, newest first, and leave the list when deleted', async () => {
		const made = await createFwdLink('tg:42', 'https://example.com/c', 'Third');
		expect(made).toMatchObject({ author: 'tg:42', target: 'https://example.com/c' });
		expect((await listFwdLinks('tg:42')).map(({ title }) => title)).toEqual([
			'Third',
			'Frontline map',
			'Ukraine briefing'
		]);
		expect(api.requests.at(-1)?.query).toEqual({ author: 'tg:42' });
		await deleteFwdLink(made.id);
		expect(await listFwdLinks('tg:42')).toHaveLength(2);
	});

	test('a data API that fails is not an empty list or a team without clicks', async () => {
		api.fail('/fwd/links');
		api.fail('/fwd/stats');
		await expect(listFwdLinks('tg:42')).rejects.toThrow();
		await expect(getFwdStats()).rejects.toThrow();
	});
});
