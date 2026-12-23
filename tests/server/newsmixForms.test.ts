import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test';

// The form library loads its browser half as well, which needs these to exist.
const nothing = () => {};
mock.module('$app/state', () => ({ page: {}, navigating: {}, updated: {} }));
mock.module('$app/stores', () => ({ page: {}, navigating: {}, updated: {} }));
mock.module('$app/forms', () => ({ applyAction: nothing, deserialize: nothing, enhance: nothing }));
mock.module('$app/navigation', () => ({
	beforeNavigate: nothing,
	goto: nothing,
	invalidateAll: nothing,
	refreshAll: nothing
}));

const channel = '../../frontend/src/routes/newsmix/(authorized)/channel';
const { actions: edit, load } = await import(`${channel}/[id]/edit/+page.server.js`);
const { actions: add } = await import(`${channel}/new/+page.server.js`);

const originalFetch = globalThis.fetch;
afterAll(() => void (globalThis.fetch = originalFetch));

/** The writes the data API got, and the channel it knows. */
let writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
let stored: Record<string, unknown> | null = null;
let feeds: { channelId: number; name: string }[] | null = null;

beforeEach(() => {
	process.env.API_BASE_URL = 'http://data.test';
	process.env.TELEGRAM_BOT_TOKEN = 'bot-token';
	writes = [];
	stored = null;
	feeds = [];
	globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
		const { pathname: path } = new URL(String(input));
		const method = init?.method ?? 'GET';
		if (method !== 'GET') writes.push({ method, path, body: JSON.parse(String(init?.body)) });
		if (path === '/newsmix/destinations' && !feeds) return new Response('down', { status: 503 });
		return Response.json({
			sources: stored ? [stored] : [],
			destinations: feeds,
			patterns: [],
			edits: [],
			files: [],
			channels: [],
			edges: [],
			stats: [],
			ok: true
		});
	}) as typeof fetch;
});

const eventFor = (rights: string[]) => ({
	params: { id: '42' },
	setHeaders: nothing,
	locals: { viewer: { signedIn: true, id: 'someone', role: 'pro', rights: new Set(rights) } }
});

/** Sends a form the way the browser does; answers with what the action returned or threw. */
async function send(action: unknown, rights: string[], fields: Record<string, string>) {
	const body = new FormData();
	for (const [name, value] of Object.entries(fields)) body.set(name, value);
	const request = new Request('http://site.test/form', { method: 'POST', body });
	try {
		return await (action as (event: unknown) => Promise<unknown>)({ ...eventFor(rights), request });
	} catch (thrown) {
		return thrown;
	}
}

const MODERATOR = ['apps', 'moderate'];
const NEWS = { channelName: 'News', username: '@news', bias: '🇺🇦' };

describe('editing a channel', () => {
	const rated = { ...NEWS, reliability: '4', reliabilityNote: 'Names its sources' };
	beforeEach(() => {
		stored = {
			channelid: 42,
			channelname: 'News',
			avatarfileid: 'f1',
			reliability: 4,
			reliabilityNote: 'Names its sources'
		};
	});
	const written = () => writes.find((write) => write.path === '/newsmix/source')!.body;

	test('leaves the picture and the date of the rating alone when other things change', async () => {
		const answer = await send(edit.default, MODERATOR, { ...rated, description: 'New' });
		expect(answer).toMatchObject({ status: 303, location: '/newsmix/channel/42' });
		expect(written()).toMatchObject({ id: 42, username: 'news', description: 'New' });
		expect(written()).not.toHaveProperty('avatar');
		expect(written()).not.toHaveProperty('reliabilityAt');
	});

	test('dates a rating that changed and takes the date away with it', async () => {
		await send(edit.default, MODERATOR, { ...rated, reliability: '2' });
		expect(written()).toMatchObject({ reliability: 2, reliabilityAt: expect.any(String) });
		writes = [];
		await send(edit.default, MODERATOR, { ...rated, reliability: '', reliabilityNote: '' });
		expect(written()).toMatchObject({ reliability: null, reliabilityAt: null });
	});

	test('knows the feed of a channel by its name and keeps it when it is not clear', async () => {
		stored = { ...stored, destinationName: 'Front', accountName: 'Collector' };
		feeds = [
			{ channelId: 900, name: 'Rear' },
			{ channelId: 901, name: 'Front' }
		];
		const clear = await load(eventFor(MODERATOR));
		expect(clear.form.data.destination).toBe('901');
		expect(clear.account).toBe('Collector');
		// Not one feed of that name, or no list at all: the page leaves the field out.
		for (const list of [[feeds[0]], [feeds[1], feeds[1]], null]) {
			feeds = list;
			expect((await load(eventFor(MODERATOR))).destinations).toBeNull();
		}
		await send(edit.default, MODERATOR, rated);
		expect(written()).not.toHaveProperty('destination');
		writes = [];
		await send(edit.default, MODERATOR, { ...rated, destination: '' });
		expect(written()).toMatchObject({ destination: null });
	});

	test('tells members nothing of what only editors decide', async () => {
		stored = { ...stored, destinationName: 'Front', accountName: 'Collector' };
		const page = JSON.stringify(await load(eventFor(['apps'])));
		for (const inside of ['Front', 'Collector', 'Names its sources']) {
			expect(page).not.toContain(inside);
		}
	});

	test('a private channel can lose its picture', async () => {
		await send(edit.default, MODERATOR, { ...NEWS, username: '', invite: '+AbCdEf', avatar: '' });
		expect(written()).toMatchObject({ avatar: null, invite: 'AbCdEf', username: null });
	});

	test('a member only suggests, and says which fields are to be emptied', async () => {
		const answer = await send(edit.default, ['apps'], {
			...rated,
			username: '',
			invite: 'https://t.me/+AbCdEf'
		});
		expect(answer).toMatchObject({ location: '/newsmix/channel/42?suggested' });
		expect(writes.map((write) => write.path)).toEqual(['/newsmix/pending-edit']);
		expect(writes[0].body).toMatchObject({ username: '', invite: 'AbCdEf', status: 'pending' });
		expect(writes[0].body).not.toHaveProperty('reliability');
	});
});

describe('adding a channel', () => {
	const fresh = { ...NEWS, channelId: '-1001240262412' };
	const kind = (answer: unknown) =>
		(answer as { form?: { message?: { kind: string } } }).form?.message?.kind ??
		(answer as { data: { form: { message: { kind: string } } } }).data.form.message.kind;

	test('a moderator adds it, a member sends it in', async () => {
		expect(kind(await send(add.create, MODERATOR, fresh))).toBe('created');
		expect(writes[0]).toMatchObject({
			path: '/newsmix/source',
			body: { channelId: -1001240262412, username: 'news' }
		});
		writes = [];
		expect(kind(await send(add.create, ['apps'], fresh))).toBe('submitted');
		expect(writes.map((write) => write.path)).toEqual(['/newsmix/pending-creation']);
	});

	test('one that is listed is not added again', async () => {
		stored = { channelid: -1001240262412, channelname: 'News' };
		const answer = await send(add.create, MODERATOR, fresh);
		expect(answer).toMatchObject({ status: 409 });
		expect(kind(answer)).toBe('exists');
		expect(writes).toEqual([]);
	});
});
