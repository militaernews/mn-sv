/** The litfass advert form: drafts, the payload sent to the server and the step checks. */
import { describe, expect, test } from 'bun:test';
import {
	asAd,
	CATEGORIES,
	CATEGORY_ICONS,
	emptyDraft,
	fromAd,
	PLACEMENT_ICONS,
	PLACEMENTS,
	presetColours,
	presetOf,
	previewDraft,
	stepErrors,
	STYLE_PRESETS,
	toPayload,
	validateDraft
} from '#lib/litfass/adForm.js';
import { parseFeed } from '../../litfass/src/index.js';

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
			video: 'eHttps',
			taskChat: 'eHandle',
			background: 'eColour',
			weight: 'eWeight',
			end: 'eDateOrder'
		});
	});

	test('steps only report their own fields', () => {
		const draft = emptyDraft();
		draft.weight = 0;
		expect(stepErrors(draft, 'settings')).toEqual({ weight: 'eWeight' });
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
		expect(payload.ab).toBeUndefined();
		expect(payload.video).toBeNull();
		expect(payload.start).toBeNull();
	});

	test('a saved advert round-trips through the form', () => {
		const draft = emptyDraft();
		draft.url = 'https://t.me/channel';
		draft.en = { title: 'Our channel', body: 'Daily updates.', cta: 'Open' };
		draft.de = { title: 'Unser Kanal', body: 'Täglich aktuell.', cta: 'Öffnen' };
		draft.categories = ['news'];
		const ad = { ...asAd(draft, 'ad1'), paused: true };
		const again = fromAd(ad);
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

	test('every placement and category has an icon', () => {
		expect(PLACEMENTS.every((key) => PLACEMENT_ICONS[key])).toBe(true);
		expect(CATEGORIES.every((key) => CATEGORY_ICONS[key])).toBe(true);
	});
});
