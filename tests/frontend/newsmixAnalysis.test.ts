import { describe, expect, test } from 'bun:test';
import {
	channelProfile,
	effectiveCategory,
	hasNonLatin,
	isOfficial,
	postLanguages,
	topicsOf
} from '#lib/newsmix/analysis.js';
import { channelLanguage } from '#lib/newsmix/languages.js';

describe('channel analysis', () => {
	test('editors win over suggestions', () => {
		expect(effectiveCategory({ category: 'milblog', suggestedCategory: 'news' })).toEqual({
			value: 'milblog',
			automated: false
		});
		expect(effectiveCategory({ category: null, suggestedCategory: 'news' })).toEqual({
			value: 'news',
			automated: true
		});
		expect(effectiveCategory({ category: 'bogus' })).toBeNull();
		expect(isOfficial({ official: false, suggestedOfficial: true })).toBe(false);
		expect(isOfficial({ official: null, suggestedOfficial: true })).toBe(true);
		expect(isOfficial({})).toBe(false);
	});

	test('reads languages and topics defensively', () => {
		expect(
			postLanguages([
				{ code: 'uk', share: 0.8 },
				{ code: 'bad code', share: 1 }
			])
		).toEqual([{ code: 'uk', share: 0.8 }]);
		expect(postLanguages('[{"code":"ru","share":0.5}]')).toEqual([{ code: 'ru', share: 0.5 }]);
		expect(postLanguages('nope')).toEqual([]);
		expect(topicsOf(['front line', ' ', 3, 'drones'])).toEqual(['front line', 'drones']);
	});

	test('detects names that are not in Latin letters', () => {
		expect(hasNonLatin('Киберпартизаны BY')).toBe(true);
		expect(hasNonLatin('صابرين نيوز')).toBe(true);
		expect(hasNonLatin('Militärnews 🇩🇪')).toBe(false);
		expect(hasNonLatin('𝐖𝐚𝐫 𝐍𝐞𝐰𝐬')).toBe(false);
		expect(hasNonLatin('')).toBe(false);
	});

	test('the profile shows the original title only when it differs', () => {
		const profile = channelProfile(
			{
				channelName: 'Киберпартизаны BY',
				displayName: 'Cyberpartisans BY',
				suggestedOfficial: true,
				factuality: 4,
				factualityNote: ' Mostly sourced. '
			},
			'Cyberpartisans BY'
		);
		expect(profile.originalTitle).toBe('Киберпартизаны BY');
		expect(profile.official).toBe(true);
		expect(profile.officialAutomated).toBe(true);
		expect(profile.factuality?.score).toBe(4);
		expect(profile.factuality?.note).toBe('Mostly sourced.');
		expect(channelProfile({ channelName: 'Rybar', factuality: 9 }, 'Rybar')).toMatchObject({
			originalTitle: null,
			factuality: null
		});
	});

	test('detected languages fill in a missing channel language', () => {
		expect(channelLanguage(null, 'German', ['ru'])).toBe('German');
		expect(channelLanguage(null, null, ['uk', 'ru'])).toBe('Ukrainian/Russian');
		expect(channelLanguage(null, null, [])).toBeNull();
	});
});
