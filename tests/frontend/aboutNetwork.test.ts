import { describe, expect, test } from 'bun:test';
import {
	channelOf,
	EDITIONS,
	editionFor,
	NAMES_UK,
	nameOf,
	placeOf,
	stopsTo
} from '#lib/about/network.js';
import { CHANNELS } from '#lib/projects.js';

const channel = (username: string) => channelOf(username)!;

describe('the way of a post', () => {
	test('the German channel comes first, translations take the way through it', () => {
		expect(stopsTo(channel('MilitaerNews'))).toEqual(['collect', 'check']);
		for (const entry of CHANNELS.filter((one) => one.kind === 'language').slice(1))
			expect(stopsTo(entry)).toEqual(['collect', 'check', 'german', 'translate']);
	});

	test('a regional feed comes from the sources, not from the German channel', () => {
		for (const entry of CHANNELS.filter((one) => one.kind === 'feed'))
			expect(stopsTo(entry)).toEqual(['follow', 'into', 'sort']);
	});

	test('special channels take no part in the distribution', () => {
		for (const entry of CHANNELS.filter((one) => one.kind === 'special'))
			expect(stopsTo(entry)).toEqual([]);
	});
});

describe('names of the channels', () => {
	test('every channel has a Ukrainian name and no name is left over', () => {
		expect(Object.keys(NAMES_UK).sort()).toEqual(CHANNELS.map((one) => one.username).sort());
		expect(nameOf(channel('MilitaryNewsTR'), 'uk')).toBe('Турецька');
		expect(nameOf(channel('MilitaryNewsTR'), 'de')).toBe('Türkisch');
		expect(nameOf(channel('MilitaryNewsTR'), 'en')).toBe('Turkish');
	});

	test('every language edition knows its language and none is left over', () => {
		const editions = CHANNELS.filter((one) => one.kind === 'language').map((one) => one.username);
		expect(Object.keys(EDITIONS).sort()).toEqual(editions.sort());
		expect(new Set(Object.values(EDITIONS).map((one) => one.code)).size).toBe(editions.length);
	});
});

describe('finding a channel', () => {
	test('a shared address finds its channel, anything else finds none', () => {
		expect(channelOf('@militarynewstr')?.username).toBe('MilitaryNewsTR');
		expect(channelOf('newsmix_israel')?.kind).toBe('feed');
		for (const nothing of ['', null, undefined, 'nobody', '__proto__'])
			expect(channelOf(nothing)).toBeUndefined();
	});

	test('begins with the language of the reader', () => {
		expect(editionFor('de', 'en-US')).toBe('MilitaerNews');
		expect(editionFor('en', 'en-US')).toBe('MilitaryNewsEN');
		expect(editionFor('en', 'tr-TR')).toBe('MilitaryNewsTR');
		expect(editionFor('en', 'pt')).toBe('MilitaryNewsBR');
		expect(editionFor('en', 'de-AT')).toBe('MilitaerNews');
	});

	test('falls back to English where a language has no edition', () => {
		expect(editionFor('uk', 'ru')).toBe('MilitaryNewsEN');
		expect(editionFor('en', 'uk-UA')).toBe('MilitaryNewsEN');
		expect(editionFor('en', undefined)).toBe('MilitaryNewsEN');
	});

	test('leads to Telegram, or to the place a channel names', () => {
		expect(placeOf(channel('MilitaerMemes'))).toEqual({
			href: 'https://t.me/MilitaerMemes',
			handle: '@MilitaerMemes',
			instagram: false
		});
		expect(placeOf(channel('lage.bericht'))).toEqual({
			href: 'https://www.instagram.com/lage.bericht/',
			handle: '@lage.bericht',
			instagram: true
		});
	});
});
