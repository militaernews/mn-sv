/** The litfass advert form: drafts, the payload sent to the server and the step checks. */
import { describe, expect, test } from 'bun:test';
import {
	asAd,
	CATEGORIES,
	chatOf,
	emptyDraft,
	fromAd,
	hasAb,
	isPost,
	LIMITS,
	PLACEMENTS,
	presetColours,
	presetOf,
	previewDraft,
	stepErrors,
	STYLE_PRESETS,
	taskOf,
	toPayload,
	validateDraft
} from '#lib/litfass/adForm.js';
import { AD_CSS, parseFeed } from '../../litfass/src/index.js';

describe('litfass advert form', () => {
	test('the link field needs a real https destination', () => {
		const draft = emptyDraft();
		expect(validateDraft(draft).url).toBe('eHttps');
		draft.url = 'http://t.me/channel';
		expect(validateDraft(draft).url).toBe('eHttps');
		draft.url = 'https://t.me/channel';
		expect(validateDraft(draft).url).toBeUndefined();
	});

	test('the text fields are required in English', () => {
		const draft = emptyDraft();
		draft.url = 'https://t.me/channel';
		expect(validateDraft(draft)).toMatchObject({
			'en.title': 'eRequired',
			'en.body': 'eRequired',
			'en.cta': 'eRequired'
		});
		draft.en = { title: 'Our channel', body: 'Daily updates.', cta: 'Open' };
		expect(validateDraft(draft)).toEqual({});
	});

	test('a half-filled German text is an error, an empty one is fine', () => {
		const draft = emptyDraft();
		draft.de = { title: '', body: 'Nur der Text', cta: '' };
		expect(validateDraft(draft)['de.title']).toBe('eRequired');
		draft.de = { title: 'Unser Kanal', body: 'Täglich.', cta: 'Öffnen' };
		expect(validateDraft(draft)['de.title']).toBeUndefined();
		draft.de = { title: '', body: '', cta: '' };
		expect(validateDraft(draft)['de.title']).toBeUndefined();
	});

	test('checks the video link, task chat, colours, weight and dates', () => {
		const draft = emptyDraft();
		draft.video = 'ftp://clip.mp4';
		draft.taskChat = 'no space allowed';
		draft.background = 'navy';
		draft.weight = 0;
		draft.start = '2026-12-10T10:00';
		draft.end = '2026-12-09T10:00';
		expect(validateDraft(draft)).toMatchObject({
			video: 'eVideo',
			taskChat: 'eHandle',
			background: 'eColour',
			weight: 'eWeight',
			end: 'eDateOrder'
		});
	});

	test('steps only report their own fields', () => {
		const draft = emptyDraft();
		draft.weight = 0;
		expect(stepErrors(draft, 'plan')).toEqual({ weight: 'eWeight' });
		expect(stepErrors(draft, 'link')).toEqual({ url: 'eHttps' });
	});

	test('a partial or identical A/B variant is an error', () => {
		const draft = emptyDraft();
		draft.url = 'https://t.me/channel';
		draft.en = { title: 'A', body: 'B', cta: 'C' };
		draft.ab = { title: 'A', body: '', cta: '' };
		expect(validateDraft(draft)).toMatchObject({ 'ab.body': 'eRequired', 'ab.cta': 'eRequired' });
		// Complete but the same as the main text: no test at all.
		draft.ab = { title: 'A', body: 'B', cta: 'C' };
		expect(validateDraft(draft)['ab.title']).toBe('eSameVariant');
		draft.ab = { title: 'X', body: 'Y', cta: 'Z' };
		expect(validateDraft(draft)['ab.title']).toBeUndefined();
		// An empty variant is simply no test.
		draft.ab = { title: '', body: '', cta: '' };
		expect(validateDraft(draft)).toEqual({});
	});

	test('the preview can show either A/B side without touching the draft', () => {
		const draft = emptyDraft();
		draft.en = { title: 'A', body: 'B', cta: 'C' };
		draft.ab = { title: 'X', body: 'Y', cta: 'Z' };
		expect(previewDraft(draft, 'a').en.title).toBe('A');
		expect(previewDraft(draft, 'b').en).toEqual({ title: 'X', body: 'Y', cta: 'Z' });
		expect(draft.en.title).toBe('A');
	});

	test('payload leaves out empty German and A/B texts and nulls empty fields', () => {
		const draft = emptyDraft();
		draft.url = ' https://t.me/channel ';
		draft.en = { title: 'Our channel', body: 'Daily updates.', cta: 'Open' };
		const payload = toPayload(draft, 'ad1');
		expect(payload.id).toBe('ad1');
		expect(payload.url).toBe('https://t.me/channel');
		expect(payload.text).toEqual({ en: draft.en });
		// Left out, the server would keep a variant that was just removed.
		expect(payload.ab).toEqual({});
		expect(payload.video).toBeNull();
		expect(payload.start).toBeNull();
	});

	test('a saved advert round-trips through the form', () => {
		const draft = emptyDraft();
		draft.url = 'https://t.me/channel';
		draft.en = { title: 'Our channel', body: 'Daily updates.', cta: 'Open' };
		draft.de = { title: 'Unser Kanal', body: 'Täglich aktuell.', cta: 'Öffnen' };
		draft.categories = ['news'];
		const { task: _, ...feedEntry } = asAd(draft, 'ad1');
		const again = fromAd({ ...feedEntry, paused: true });
		expect(again.de).toEqual(draft.de);
		expect(again.categories).toEqual(['news']);
		expect(again.paused).toBe(true);
	});

	test('the preview advert is a valid feed entry', () => {
		const draft = emptyDraft();
		draft.url = 'https://t.me/channel';
		draft.en = { title: 'Our channel', body: 'Daily updates.', cta: 'Open' };
		const feed = parseFeed({ version: 1, ads: [asAd(draft, 'preview')] });
		expect(feed.ads.map((ad) => ad.id)).toEqual(['preview']);
	});
});

/** An advert exactly as the manager answers it: 0 and 1 for yes and no, `{}` for no variant. */
const stored = {
	id: '1deb34f8',
	url: 'https://t.me/channel',
	emoji: null,
	image_file_id: null,
	image_rev: 0,
	video: null,
	task_chat: '@join_me',
	track_id: 'x1y2z3',
	boosted_until: 0,
	ab: {},
	weight: 3,
	start: null,
	end: '2027-01-07',
	paused: 0,
	paid: 1,
	placements: [],
	categories: [],
	style: {},
	created_by: 7,
	created_at: 1_797_000_000,
	updated_at: 1_797_000_000,
	text: {
		en: { title: 'Our channel', body: 'Daily updates.', cta: 'Open' },
		uk: { title: 'Наш канал', body: 'Щодня нове.', cta: 'Відкрити' },
		pl: { title: 'Nasz kanał', body: 'Codziennie.', cta: 'Otwórz' }
	}
};

describe('what the server really answers', () => {
	test('an advert without a variant opens and keeps every language', () => {
		const draft = fromAd(stored);
		expect(hasAb(draft)).toBe(false);
		expect(validateDraft(draft)).toEqual({});
		expect(taskOf(draft)).toBe('@join_me');
		expect(draft.uk.title).toBe('Наш канал');
		expect(toPayload(draft, stored.id).text).toEqual(stored.text);
	});

	test('only sends what the server can store, within its limits', async () => {
		const [api, store, feed] = await Promise.all(
			['api', 'store', 'feed'].map((name) =>
				Bun.file(`litfass/server/litfass_server/${name}.py`).text()
			)
		);
		const listed = (source: string, name: string) =>
			[
				...(source.match(new RegExp(`^${name} = \\((.+)\\)$`, 'm'))?.[1] ?? '').matchAll(/"(\w+)"/g)
			].map(([, field]) => field);
		const columns = [...listed(store, 'AD_FIELDS'), ...listed(store, 'JSON_FIELDS')];
		const { id, text, ...fields } = toPayload(fromAd(stored), stored.id);
		expect(id).toBe(stored.id);
		expect(text).toBeDefined();
		for (const field of Object.keys(fields)) {
			expect(listed(api, 'EDITABLE')).toContain(field);
			expect(columns).toContain(field);
		}
		expect(JSON.parse(api.match(/^MAX_TEXT = (.+)$/m)![1])).toEqual(LIMITS);
		const keys = (name: string) =>
			[
				...feed.match(new RegExp(`^${name}: .+ = \\{([^}]+)\\}`, 'm'))![1].matchAll(/"(\w+)":/g)
			].map(([, key]) => key);
		expect(keys('CATEGORIES')).toEqual([...CATEGORIES]);
		expect(keys('PLACEMENTS')).toEqual([...PLACEMENTS]);
	});

	test('counts characters the way the server does', () => {
		const draft = emptyDraft();
		draft.url = 'https://t.me/channel';
		draft.en = { title: '🎖'.repeat(LIMITS.title), body: 'B', cta: 'C' };
		expect(validateDraft(draft)).toEqual({});
		draft.en.title += '!';
		expect(validateDraft(draft)).toEqual({ 'en.title': 'eTooLong' });
	});

	test('writes a channel the way the server wants it', () => {
		for (const text of ['@channel', 'channel', ' t.me/channel', 'https://t.me/channel/'])
			expect(chatOf(text)).toBe('@channel');
		expect(chatOf('-1001234567890')).toBe('-1001234567890');
		for (const text of ['', '@abc', 'no spaces allowed', 'https://example.org/channel'])
			expect(chatOf(text)).toBeNull();
	});

	test('takes a clip from one post', () => {
		for (const link of ['https://t.me/channel/123', ' https://t.me/s/channel/123/ '])
			expect(isPost(link)).toBe(true);
		for (const link of ['https://t.me/channel', 'https://example.org/clip.mp4', 't.me/channel/1'])
			expect(isPost(link)).toBe(false);
	});
});

describe('style presets', () => {
	test('a new draft uses the first preset', () => {
		expect(presetOf(emptyDraft())).toBe(STYLE_PRESETS[0].key);
	});

	test('picking a preset sets its colours, changing one makes them custom', () => {
		const draft = emptyDraft();
		Object.assign(draft, presetColours('paper'));
		expect(presetOf(draft)).toBe('paper');
		expect(presetOf({ ...draft, background: draft.background.toUpperCase() })).toBe('paper');
		draft.accent = '#123456';
		expect(presetOf(draft)).toBe('');
		expect(presetColours('nope')).toBeNull();
	});
});

describe('the preview', () => {
	test('is drawn with the stylesheet of the package', async () => {
		const source = await Bun.file('frontend/src/lib/litfass/AdCard.svelte').text();
		for (const part of ['label', 'media', 'body', 'title', 'text', 'cta'])
			expect(AD_CSS).toContain(`.litfass-ad__${part}{`);
		for (const part of source.match(/litfass-ad__[a-z]+/g) ?? []) expect(AD_CSS).toContain(part);
		for (const shape of ['banner', 'poster']) expect(AD_CSS).toContain(`.litfass-ad--${shape}{`);
		expect(source).toContain('lang="de">Anzeige</span>');
	});
});
