/** The litfass advert form: drafts, the payload sent to the server and the step checks. */
import { describe, expect, test } from 'bun:test';
import { asAd, draftProblem, emptyDraft, fromAd, toPayload } from '#lib/litfass/adForm.js';
import { parseFeed } from '../../litfass/src/index.js';

describe('litfass advert form', () => {
	test('the link step needs an https URL', () => {
		const draft = emptyDraft();
		expect(draftProblem(draft, 'link')).toBe('eHttps');
		draft.url = 'http://t.me/channel';
		expect(draftProblem(draft, 'link')).toBe('eHttps');
		draft.url = 'https://t.me/channel';
		expect(draftProblem(draft, 'link')).toBeNull();
	});

	test('the text step needs an English title, text and button', () => {
		const draft = emptyDraft();
		draft.en = { title: 'Our channel', body: '', cta: 'Open' };
		expect(draftProblem(draft, 'texts')).toBe('needText');
		draft.en.body = 'Daily updates.';
		expect(draftProblem(draft, 'texts')).toBeNull();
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
