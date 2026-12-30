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

const removedAvatars: string[] = [];
mock.module('#lib/server/newsmix/backblaze', () => ({
	deleteFileFromStorage: async (fileId: string) => {
		removedAvatars.push(fileId);
	},
	uploadImageWithPreset: async (file: File) => ({ success: true, key: `key-${file.name}` })
}));

const channel = '../../frontend/src/routes/newsmix/(authorized)/channel';
const { actions: edit, load } = await import(`${channel}/[id]/edit/+page.server.js`);
const { actions: add } = await import(`${channel}/new/+page.server.js`);
const { actions: pending, load: pendingLoad } =
	await import('../../frontend/src/routes/newsmix/(admin)/pending/+page.server.js');

const originalFetch = globalThis.fetch;
afterAll(() => void (globalThis.fetch = originalFetch));

/** The writes the data API got, and the channel it knows. */
let writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
let stored: Record<string, unknown> | null = null;
let feeds: { channelId: number; name: string }[] | null = null;
let files: Record<string, unknown>[] = [];
let pendingEdits: Record<string, unknown>[] = [];
let creations: Record<string, unknown>[] = [];

beforeEach(() => {
	process.env.API_BASE_URL = 'http://data.test';
	process.env.TELEGRAM_BOT_TOKEN = 'bot-token';
	writes = [];
	removedAvatars.length = 0;
	stored = null;
	feeds = [];
	files = [];
	pendingEdits = [];
	creations = [];
	globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
		const { pathname: path } = new URL(String(input));
		const method = init?.method ?? 'GET';
		if (method !== 'GET' && init?.body)
			writes.push({ method, path, body: JSON.parse(String(init.body)) });
		if (path === '/newsmix/destinations' && !feeds) return new Response('down', { status: 503 });
		return Response.json({
			sources: stored ? [stored] : [],
			destinations: feeds,
			patterns: [],
			edits: pendingEdits,
			creations,
			files,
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
async function send(action: unknown, rights: string[], fields: Record<string, string | File>) {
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

	test('a private channel can lose its picture and the old file is removed', async () => {
		await send(edit.default, MODERATOR, { ...NEWS, username: '', invite: '+AbCdEf', avatar: '' });
		expect(written()).toMatchObject({ avatar: null, invite: 'AbCdEf', username: null });
		expect(removedAvatars).toEqual(['f1']);
	});

	test('an unchanged stored picture is left alone', async () => {
		await send(edit.default, MODERATOR, { ...NEWS, avatar: 'f1' });
		expect(written()).not.toHaveProperty('avatar');
		expect(removedAvatars).toEqual([]);
	});

	test('stores edited countries as canonical ISO codes, keeping free text', async () => {
		await send(edit.default, MODERATOR, { ...NEWS, bias: '🇸🇩🇷🇺' });
		expect(written()).toMatchObject({ bias: 'SD RU' });
		writes = [];
		await send(edit.default, MODERATOR, { ...NEWS, bias: 'pro-Kremlin' });
		expect(written()).toMatchObject({ bias: 'pro-Kremlin' });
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

	test('a member can remove, replace or leave the picture, as three pending states', async () => {
		pendingEdits = [];
		await send(edit.default, ['apps'], { ...NEWS, avatar: '' });
		expect(writes[0].body).toHaveProperty('avatar', '');
		expect(writes[0].body).toHaveProperty('bias', 'UA');
		writes = [];
		await send(edit.default, ['apps'], { ...NEWS, avatar: 'f1' });
		expect(writes[0].body).toHaveProperty('avatar', null);
		writes = [];
		const picture = new File(['x'], 'new.png', { type: 'image/png' });
		await send(edit.default, ['apps'], { ...NEWS, avatar: 'f1', avatarFile: picture });
		expect(writes.map((write) => write.path)).toEqual(['/newsmix/file', '/newsmix/pending-edit']);
		const pendingWrite = writes.find((write) => write.path === '/newsmix/pending-edit')!;
		expect(typeof pendingWrite.body.avatar).toBe('string');
		expect(pendingWrite.body.avatar).not.toBe('');
		expect(pendingWrite.body.avatar).not.toBe('f1');
	});

	test('editing a pending suggestion keeps its picture state and clears replaced uploads', async () => {
		pendingEdits = [
			{
				id: 9,
				channelid: 42,
				userid: 'someone',
				status: 'pending',
				avatar: 'g2',
				username: null,
				invite: null,
				channelname: null,
				bias: null,
				bloats: null
			}
		];
		await send(edit.default, ['apps'], { ...NEWS, avatar: '' });
		expect(writes.find((write) => write.path === '/newsmix/pending-edit')!.body).toMatchObject({
			id: 9,
			avatar: ''
		});
		expect(removedAvatars).toEqual(['g2']);
	});
});

describe('adding a channel', () => {
	const fresh = { ...NEWS, channelId: '-1001240262412' };
	const kind = (answer: unknown) =>
		(answer as { form?: { message?: { kind: string } } }).form?.message?.kind ??
		(answer as { data: { form: { message: { kind: string } } } }).data.form.message.kind;

	test('a moderator adds it, a member sends it in, in canonical country codes', async () => {
		expect(kind(await send(add.create, MODERATOR, { ...fresh, bias: '🇸🇩🇷🇺' }))).toBe('created');
		expect(writes[0]).toMatchObject({
			path: '/newsmix/source',
			body: { channelId: -1001240262412, username: 'news', bias: 'SD RU' }
		});
		writes = [];
		expect(kind(await send(add.create, ['apps'], { ...fresh, bias: 'pro-Kremlin' }))).toBe(
			'submitted'
		);
		expect(writes.map((write) => write.path)).toEqual(['/newsmix/pending-creation']);
		expect(writes[0].body).toMatchObject({ bias: 'pro-Kremlin' });
	});

	test('one that is listed is not added again', async () => {
		stored = { channelid: -1001240262412, channelname: 'News' };
		const answer = await send(add.create, MODERATOR, fresh);
		expect(answer).toMatchObject({ status: 409 });
		expect(kind(answer)).toBe('exists');
		expect(writes).toEqual([]);
	});
});

const pendingRow = (avatar: string | null, extra: Record<string, unknown> = {}) => ({
	id: 5,
	channelid: 42,
	userid: 'someone',
	channelname: null,
	username: null,
	bias: null,
	invite: null,
	avatar,
	bloats: null,
	status: 'pending',
	createdat: '2026-12-20T10:00:00.000Z',
	reviewedat: null,
	reviewedby: null,
	sourcechannelname: 'News',
	sourceavatar: 'f1',
	userusername: 'member',
	...extra
});

describe('reviewing pending edits', () => {
	beforeEach(() => {
		stored = { channelid: 42, channelname: 'News', avatarfileid: 'f1', bias: 'UA' };
	});

	const sourceWrites = () => writes.filter((write) => write.path === '/newsmix/source');
	const pendingWrites = () => writes.filter((write) => write.path === '/newsmix/pending-edit');

	test('shows unchanged, removed and replaced pictures as three states', async () => {
		stored = { ...stored, avatarfileid: 'pf1' };
		files = [
			{ id: 'pf1', key: 'k1' },
			{ id: 'g2', key: 'k2' }
		];
		pendingEdits = [
			pendingRow(null),
			pendingRow('', { id: 6 }),
			pendingRow('g2', { id: 7, avatarfileid: 'g2', avatarfilekey: 'k2' })
		];
		const page = await pendingLoad(eventFor(MODERATOR));
		const edits = page.edits as {
			proposed: { avatar: string | null; avatarChanged: boolean };
			current: { avatar: string | null };
		}[];
		expect(edits[0].current.avatar).toBe('/newsmix/api/avatar/k1');
		expect(edits[0].proposed).toMatchObject({ avatar: null, avatarChanged: false });
		expect(edits[1].proposed).toMatchObject({ avatar: null, avatarChanged: true });
		expect(edits[2].proposed).toMatchObject({
			avatar: '/newsmix/api/avatar/k2',
			avatarChanged: true
		});
	});

	test('approving a removal clears the avatar and deletes the old file', async () => {
		pendingEdits = [pendingRow('', { bias: '🇺🇦' })];
		const answer = await send(pending.approve, MODERATOR, { editId: '5' });
		expect(answer).toEqual({ done: 'approved' });
		expect(sourceWrites()).toHaveLength(1);
		expect(sourceWrites()[0].body).toMatchObject({ id: 42, avatar: null, bias: 'UA' });
		expect(removedAvatars).toEqual(['f1']);
		expect(pendingWrites()[0].body).toMatchObject({ id: 5, status: 'approved' });
	});

	test('approving a replacement swaps the avatar and deletes the old file', async () => {
		stored = { ...stored, bias: '🇸🇩🇷🇺' };
		pendingEdits = [pendingRow('g2', { bias: 'UA RU' })];
		await send(pending.approve, MODERATOR, { editId: '5' });
		expect(sourceWrites()[0].body).toMatchObject({ id: 42, avatar: 'g2', bias: 'UA RU' });
		expect(removedAvatars).toEqual(['f1']);
	});

	test('approving an unchanged picture leaves avatar out and deletes nothing', async () => {
		pendingEdits = [pendingRow(null)];
		await send(pending.approve, MODERATOR, { editId: '5' });
		expect(sourceWrites()[0].body).not.toHaveProperty('avatar');
		expect(removedAvatars).toEqual([]);
	});

	test('rejecting a removal keeps the channel picture and deletes nothing', async () => {
		pendingEdits = [pendingRow('')];
		const answer = await send(pending.reject, MODERATOR, { editId: '5' });
		expect(answer).toEqual({ done: 'rejected' });
		expect(sourceWrites()).toHaveLength(0);
		expect(removedAvatars).toEqual([]);
		expect(pendingWrites()[0].body).toMatchObject({ id: 5, status: 'rejected' });
	});

	test('rejecting or withdrawing a replacement deletes only the uploaded file', async () => {
		pendingEdits = [pendingRow('g2')];
		await send(pending.reject, MODERATOR, { editId: '5' });
		expect(removedAvatars).toEqual(['g2']);
		expect(sourceWrites()).toHaveLength(0);

		writes = [];
		removedAvatars.length = 0;
		pendingEdits = [pendingRow('', { id: 6 })];
		const withdrawn = await send(pending.remove, ['apps'], { editId: '6' });
		expect(withdrawn).toEqual({ done: 'withdrawn' });
		expect(removedAvatars).toEqual([]);
	});

	test('approving a creation stores canonical country codes', async () => {
		creations = [
			{
				id: 8,
				channelid: 77,
				channelname: 'Created',
				username: 'created',
				bias: '🇺🇦🇷🇺',
				invite: null,
				avatar: null,
				bloats: null,
				status: 'pending',
				createdat: '2026-12-20T10:00:00.000Z',
				userid: 'someone',
				userusername: 'member'
			}
		];
		const answer = await send(pending.approveCreation, MODERATOR, { creationId: '8' });
		expect(answer).toEqual({ done: 'approved' });
		expect(writes.find((write) => write.path === '/newsmix/source')!.body).toMatchObject({
			channelId: 77,
			bias: 'UA RU'
		});
	});
});
