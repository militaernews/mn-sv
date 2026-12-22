/** The converters behind /socmed/converters: what a pasted text is and what it says. */
import { describe, expect, test } from 'bun:test';
import { clockText, parseDuration, spanText } from '#lib/convert/duration.js';
import { CITIES, offsetAt, offsetText } from '#lib/convert/cities.js';
import { cleanLink, readableHost, readUrl } from '#lib/convert/links.js';
import { coordsInLink } from '#lib/convert/mapLinks.js';
import { parseMgrs, toMgrs } from '#lib/convert/mgrs.js';
import { bitsOf, postOf, readPosts, type Platform } from '#lib/convert/postId.js';
import { fromHash, recognise, toHash } from '#lib/convert/recognise.js';
import { lightOf, lightOfDay, shadowLength, sunAt } from '#lib/convert/sun.js';
import { ago, localStamp, readMoment, utcStamp, utcText } from '#lib/convert/time.js';
import { landPath, place, shortestWay, viewOf, WORLD_SIZE } from '#lib/convert/worldMap.js';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const iso = (ms: number | undefined) => (ms === undefined ? null : new Date(ms).toISOString());

describe('reading a moment', () => {
	test('tells seconds, milliseconds and microseconds apart by their size', () => {
		expect(readMoment('1797913931')).toEqual({ ms: 1797913931000, source: 'seconds' });
		expect(readMoment('1797913931123')).toEqual({ ms: 1797913931123, source: 'milliseconds' });
		expect(readMoment('1797913931123456')).toEqual({
			ms: 1797913931123,
			source: 'microseconds'
		});
		expect(readMoment('0')?.ms).toBe(0);
		expect(readMoment('-86400')?.ms).toBe(-86_400_000);
	});

	test('reads written dates with and without a time zone', () => {
		expect(iso(readMoment('2026-12-22T04:32:11Z')?.ms)).toBe('2026-12-22T04:32:11.000Z');
		expect(iso(readMoment('2026-12-22 04:32:11+01:00')?.ms)).toBe('2026-12-22T03:32:11.000Z');
		expect(iso(readMoment('22.12.2026 04:32:11 UTC+01:00')?.ms)).toBe('2026-12-22T03:32:11.000Z');
		expect(iso(readMoment('22 DEC 2026, 04:32')?.ms)).toBe('2026-12-22T04:32:00.000Z');
		expect(iso(readMoment('3. März 2026')?.ms)).toBe('2026-03-03T00:00:00.000Z');
	});

	test('says when the zone was only assumed', () => {
		expect(readMoment('2026-12-22 04:32')?.assumedUtc).toBe(true);
		expect(readMoment('2026-12-22 04:32 UTC')?.assumedUtc).toBeUndefined();
	});

	test('refuses days and times that do not exist, and anything that is no date', () => {
		for (const text of [
			'2026-06-31',
			'31.02.2026',
			'2026-13-01',
			'2026-12-22 25:00',
			'',
			'x',
			'1e9'
		])
			expect(readMoment(text)).toBeNull();
	});

	test('writes the distance to now in the largest unit that fits', () => {
		expect(ago(NOW - 3 * 3_600_000, NOW, 'en')).toBe('3 hours ago');
		expect(ago(NOW + 2 * 86_400_000, NOW, 'en')).toBe('in 2 days');
		expect(ago(NOW - 59.7 * 60_000, NOW, 'en')).toBe('1 hour ago');
		expect(ago(NOW - 3 * 3_600_000, NOW, 'de')).toBe('vor 3 Stunden');
		expect(utcText(NOW)).toBe('2026-12-22 12:00:00 UTC');
		expect(utcStamp(NOW)).toBe('22 DEC 2026, 12:00:00');
		// 1970 is a moment like any other, not "no date".
		expect(utcStamp(0)).toBe('01 JAN 1970, 00:00:00');
		expect(localStamp(NOW)).toMatch(/^2\d DEC 2026, \d\d:\d0:00$/);
	});
});

describe('reading a length of time', () => {
	test('reads numbers, units in three languages and clocks', () => {
		expect(parseDuration('5400')).toBe(5400);
		expect(parseDuration('1h 30m')).toBe(5400);
		expect(parseDuration('1,5 h')).toBe(5400);
		expect(parseDuration('01:30:00')).toBe(5400);
		expect(parseDuration('90:00')).toBe(5400);
		expect(parseDuration('2 Tage und 3 Std.')).toBe(183_600);
		expect(parseDuration('2 дні 3 години')).toBe(183_600);
		expect(parseDuration('1 week, 1 day')).toBe(691_200);
	});

	test('refuses a text that is about something else', () => {
		for (const text of ['', 'in 3 cars', '3 cars', 'at 5h sharp', '10:75'])
			expect(parseDuration(text)).toBeNull();
	});

	test('writes it as a clock and in words', () => {
		expect(clockText(5400)).toBe('01:30:00');
		expect(clockText(90_061)).toBe('25:01:01');
		expect(spanText(5400, 'en')).toBe('1 hour, 30 minutes');
		expect(spanText(0, 'en')).toBe('0 seconds');
	});
});

describe('the time inside a post ID', () => {
	const known: [Platform, string, string][] = [
		['x', '1445078208190291973', '2021-10-04T17:27:47.744Z'],
		['x', '1541815603606036480', '2022-06-28T16:07:40.105Z'],
		['discord', '175928847299117063', '2016-04-30T11:18:25.796Z'],
		['instagram', 'BsOGulcndj-', '2019-01-04T17:05:45.106Z'],
		['instagram', '1949525278281554174', '2019-01-04T17:05:45.106Z'],
		['tiktok', '6862153058223197445', '2020-08-18T02:58:33.000Z'],
		['linkedin', '7135634995645149186', '2023-11-29T14:25:56.649Z'],
		['bluesky', '3jzfcijpj2z2a', '2023-06-30T15:03:01.887Z'],
		['truth', '114107380186237041', '2025-03-05T02:07:24.736Z'],
		['threads', 'CuW6-7KyXme', '2023-07-06T13:48:18.158Z']
	];
	test.each(known)('%s %s', (platform, id, date) => {
		expect(iso(postOf(platform, id, NOW)?.ms)).toBe(date);
	});

	test('takes the ID out of the links people share', () => {
		const links: [string, Platform, string][] = [
			['https://x.com/a/status/1445078208190291973?s=20', 'x', '1445078208190291973'],
			['twitter.com/a/statuses/1445078208190291973', 'x', '1445078208190291973'],
			['https://nitter.example/a/status/1445078208190291973#m', 'x', '1445078208190291973'],
			['https://www.instagram.com/reel/BsOGulcndj-/', 'instagram', 'BsOGulcndj-'],
			[
				'https://www.tiktok.com/@a.b/video/6862153058223197445?lang=de',
				'tiktok',
				'6862153058223197445'
			],
			[
				'https://www.linkedin.com/posts/some-text-activity-7135634995645149186-AbCd',
				'linkedin',
				'7135634995645149186'
			],
			[
				'https://www.linkedin.com/feed/update/urn%3Ali%3Aactivity%3A7135634995645149186/',
				'linkedin',
				'7135634995645149186'
			],
			['https://bsky.app/profile/a.bsky.social/post/3jzfcijpj2z2a', 'bluesky', '3jzfcijpj2z2a'],
			['at://did:plc:abc/app.bsky.feed.post/3jzfcijpj2z2a', 'bluesky', '3jzfcijpj2z2a'],
			['https://truthsocial.com/@a/posts/114107380186237041', 'truth', '114107380186237041'],
			['https://mastodon.example/@a/114107380186237041', 'mastodon', '114107380186237041'],
			['https://www.threads.net/@a/post/CuW6-7KyXme', 'threads', 'CuW6-7KyXme'],
			[
				'https://discord.com/channels/81384788765712384/381965515721146390/175928847299117063',
				'discord',
				'175928847299117063'
			]
		];
		for (const [link, platform, id] of links) {
			const [post, ...others] = readPosts(link, NOW);
			expect([link, post?.platform, post?.id, others.length]).toEqual([link, platform, id, 0]);
		}
	});

	test('a bare number names every platform it can be from, never one from the future', () => {
		const platforms = readPosts('1445078208190291973', NOW).map((post) => post.platform);
		expect(platforms[0]).toBe('x');
		expect(platforms).not.toContain('tiktok');
		expect(readPosts('6862153058223197445', NOW).map((post) => post.platform)).toContain('tiktok');
		expect(readPosts('9999999999999999999', NOW)).toEqual([]);
	});

	test('links without a post, and broken ones, give nothing', () => {
		for (const text of [
			'https://x.com/someone',
			'https://example.org/a/b',
			'https://x.com/a/status/%E0%A4%A',
			'https://t.me/channel/123',
			'a/b/c'
		])
			expect(readPosts(text, NOW)).toEqual([]);
	});

	test('cuts the bits where the time ends', () => {
		const { time, rest } = bitsOf(postOf('x', '1445078208190291973', NOW)!);
		expect(rest).toHaveLength(22);
		expect(BigInt(`0b${time}${rest}`)).toBe(1445078208190291973n);
		expect(Number(BigInt(`0b${time}`)) + 1_288_834_974_657).toBe(
			Date.parse('2021-10-04T17:27:47.744Z')
		);
	});
});

describe('cleaning links', () => {
	const clean = (text: string) => cleanLink(text)?.url;

	test('takes trackers out and leaves the rest exactly as it was', () => {
		expect(clean('https://example.org/a?utm_source=x&id=5&fbclid=abc#part')).toBe(
			'https://example.org/a?id=5#part'
		);
		expect(clean('https://example.org/s?q=a+b%20c&gclid=1')).toBe(
			'https://example.org/s?q=a+b%20c'
		);
		expect(clean('https://example.org/a?gclid=1')).toBe('https://example.org/a');
		expect(cleanLink('https://example.org/a?utm_source=x&utm_medium=y&id=5')?.removed).toEqual([
			'utm_source',
			'utm_medium'
		]);
	});

	test('takes a parameter out only where it tracks', () => {
		expect(clean('https://x.com/a/status/1?s=20&t=abc')).toBe('https://x.com/a/status/1');
		expect(clean('https://example.org/?s=20&t=abc')).toBe('https://example.org/?s=20&t=abc');
		// The time in a video is content, the source of the click is not.
		expect(clean('https://youtu.be/abc?si=xyz&t=42')).toBe('https://youtu.be/abc?t=42');
		expect(clean('https://www.google.com/search?q=mgrs&ved=1&ei=2')).toBe(
			'https://www.google.com/search?q=mgrs'
		);
	});

	test('takes the real address out of a redirect, also a nested one', () => {
		const inner = 'https://example.org/a?id=5&utm_source=x';
		const once = `https://l.facebook.com/l.php?u=${encodeURIComponent(inner)}&h=AT0`;
		expect(cleanLink(once)).toMatchObject({
			url: 'https://example.org/a?id=5',
			host: 'example.org',
			wrapper: 'l.facebook.com'
		});
		const twice = `https://www.google.com/url?sa=t&url=${encodeURIComponent(once)}`;
		expect(cleanLink(twice)).toMatchObject({
			url: 'https://example.org/a?id=5',
			wrapper: 'www.google.com'
		});
	});

	test('shows what was cut, piece by piece', () => {
		const { parts, url } = cleanLink('https://example.org/a?x=1&fbclid=2&y=3#z')!;
		expect(parts.map((part) => part.text).join('')).toBe(
			'https://example.org/a?x=1&fbclid=2&y=3#z'
		);
		expect(parts.filter((part) => part.cut).map((part) => part.text)).toEqual(['&fbclid=2']);
		expect(url).toBe('https://example.org/a?x=1&y=3#z');
	});

	test('only ever returns web addresses', () => {
		expect(readUrl('example.org/path')?.href).toBe('https://example.org/path');
		expect(readUrl('example.org:8080/path')?.href).toBe('https://example.org:8080/path');
		for (const text of [
			'javascript:alert(1)',
			'data:text/html,x',
			'file:///etc/hosts',
			'mailto:a@example.org',
			'a@example.org',
			'12.5',
			'two words.com x',
			'word',
			''
		])
			expect(readUrl(text)).toBeNull();
	});
});

describe('letters hidden in a web address', () => {
	test('writes an encoded host with the letters it stands for', () => {
		expect(readableHost('xn--mnchen-3ya.de')).toBe('münchen.de');
		// The well-known fake of apple.com, written with Cyrillic letters only.
		expect(readableHost('www.xn--80ak6aa92e.com')).toBe('www.аррӏе.com');
		expect(readableHost('xn--fiqs8s.example')).toBe('中国.example');
		expect(readableHost('example.org')).toBe('example.org');
		expect(readableHost('xn--!!.org')).toBe('xn--!!.org');
	});

	test('gives back what the browser encodes', () => {
		for (const host of ['bücher.example', 'приклад.укр', 'ελλάδα.example', '例え.jp']) {
			expect(readableHost(new URL(`https://${host}`).hostname)).toBe(host);
		}
	});
});

describe('sun and time zones', () => {
	const berlin = { lat: 52.52, lon: 13.405 };

	test('stands as high at noon as the season says', () => {
		const heights = Array.from(
			{ length: 1440 },
			(_, minute) => sunAt(Date.parse('2026-06-21T00:00:00Z') + minute * 60_000, berlin).height
		);
		expect(Math.max(...heights)).toBeCloseTo(90 - 52.52 + 23.44, 1);
	});

	test('rises and sets when the tables say', () => {
		// Berlin: 04:43 to 21:33 summer time on 21 June, 08:15 to 15:54 on 22 December.
		for (const time of [
			'2026-06-21T02:43:00Z',
			'2026-06-21T19:33:00Z',
			'2026-12-22T07:15:00Z',
			'2026-12-22T14:54:00Z'
		]) {
			expect(Math.abs(sunAt(Date.parse(time), berlin).height + 0.833)).toBeLessThan(0.25);
		}
		expect(sunAt(Date.parse('2026-06-21T02:43:00Z'), berlin).azimuth).toBeCloseTo(48, -1);
	});

	test('stands in the south at noon in the north and the other way round', () => {
		const noon = Date.parse('2026-12-22T12:00:00Z');
		expect(sunAt(noon, { lat: 50, lon: 0 }).azimuth).toBeCloseTo(180, -1);
		const south = sunAt(noon, { lat: -50, lon: 0 }).azimuth;
		expect(Math.min(south, 360 - south)).toBeLessThan(5);
	});

	test('splits a day into light and dark', () => {
		const spans = lightOfDay(Date.parse('2026-12-21T23:00:00Z'), berlin);
		expect(spans.map((span) => span.light)).toEqual(['night', 'dusk', 'day', 'dusk', 'night']);
		expect(spans[2].from * 24).toBeCloseTo(8.25, 0);
		expect(spans[2].to * 24).toBeCloseTo(15.9, 0);
		expect(spans.at(-1)?.to).toBe(1);
		// No day at all in the far north at that time of the year.
		expect(
			lightOfDay(Date.parse('2026-12-22T00:00:00Z'), { lat: 80, lon: 0 }).map((span) => span.light)
		).toEqual(['night']);
		expect(lightOf(0)).toBe('day');
	});

	test('gives the length of a shadow while there is one', () => {
		expect(shadowLength(45)).toBeCloseTo(1, 6);
		expect(shadowLength(30)).toBeCloseTo(1.732, 3);
		expect(shadowLength(-3)).toBeNull();
	});

	test('knows the offset of a city, also with half hours and summer time', () => {
		const offset = (id: string, time: string) =>
			offsetAt(Date.parse(time), CITIES.find((city) => city.id === id)?.zones);
		expect(offset('berlin', '2026-12-22T12:00:00Z')).toBe(60);
		expect(offset('berlin', '2026-06-21T12:00:00Z')).toBe(120);
		expect(offset('kyiv', '2026-12-22T12:00:00Z')).toBe(120);
		expect(offset('washington', '2026-12-22T01:00:00Z')).toBe(-300);
		expect(offset('tehran', '2026-12-22T12:00:30Z')).toBe(210);
		expect(offsetText(210)).toBe('UTC+3:30');
		expect(offsetText(-300)).toBe('UTC−5');
		expect(offsetText(0)).toBe('UTC+0');
	});
});

describe('places in links and grid references', () => {
	test('finds the place in links to the usual maps', () => {
		const berlin = { lat: 52.52, lon: 13.405 };
		for (const link of [
			'https://www.google.com/maps/@52.52,13.405,14z',
			'https://www.google.com/maps?q=52.52,13.405',
			'https://www.google.com/maps/place/X/@50.1,8.6,17z/data=!3m1!4b1!8m2!3d52.52!4d13.405',
			'https://www.openstreetmap.org/#map=16/52.52/13.405',
			'https://www.openstreetmap.org/?mlat=52.52&mlon=13.405#map=6/50.1/8.6',
			'https://maps.apple.com/?ll=52.52,13.405&z=12',
			'https://yandex.com/maps/?ll=13.405%2C52.52&z=12',
			'https://www.bing.com/maps?cp=52.52~13.405&lvl=11',
			'https://deepstatemap.live/en#11/52.52/13.405',
			'geo:52.52,13.405?z=10'
		])
			expect([link, coordsInLink(link)]).toEqual([link, berlin]);
		expect(coordsInLink('https://example.org/?q=hello')).toBeNull();
		expect(coordsInLink('https://www.google.com/maps/@152.52,13.405,14z')).toBeNull();
	});

	test('writes grid references that match the reference values', () => {
		const flat = (lat: number, lon: number) => toMgrs({ lat, lon })?.replaceAll(' ', '');
		expect(flat(0, 0)).toBe('31NAA6602100000');
		expect(flat(36.2361322, -115.0820944)).toBe('11SPA7234911844');
		expect(toMgrs({ lat: 85, lon: 0 })).toBeNull();
	});

	test('reads grid references with and without spaces', () => {
		// A square of ten kilometres: the reference averages its corners, which is metres off.
		const vienna = parseMgrs('33U XP 04');
		expect(vienna?.lat).toBeCloseTo(48.24949, 3);
		expect(vienna?.lon).toBeCloseTo(16.4145, 3);
		const north = parseMgrs('24XWT783908');
		expect(north?.lat).toBeCloseTo(83.62778, 3);
		expect(north?.lon).toBeCloseTo(-32.66433, 3);
		for (const text of ['61UXP04', '33IXP04', '33UXP045', '33UJP04', 'XP04', '']) {
			expect(parseMgrs(text)).toBeNull();
		}
	});

	test('a place comes back from its own grid reference to within a metre', () => {
		for (const [lat, lon] of [
			[52.52, 13.405],
			[50.4501, 30.5234],
			[-33.8568, 151.2153],
			[-54.8, -68.3],
			[60.39, 5.32],
			[78.22, 15.65],
			[0.5, -78.5],
			[8.98, -79.52],
			[-0.2, 36.1],
			[35.68, 139.76]
		]) {
			const back = parseMgrs(toMgrs({ lat, lon })!);
			expect(back?.lat).toBeCloseTo(lat, 4);
			expect(back?.lon).toBeCloseTo(lon, 4);
		}
	});
});

describe('the map', () => {
	test('puts the middle of the world in the middle', () => {
		expect(place({ lat: 0, lon: 0 })).toEqual([WORLD_SIZE / 2, WORLD_SIZE / 2]);
		expect(place({ lat: 85.0511, lon: -180 })[0]).toBe(0);
		expect(place({ lat: 85.0511, lon: -180 })[1]).toBeCloseTo(0, 2);
	});

	test('draws land without the borders between countries', () => {
		const ring = (x: number): [number, number][] => [
			[x, 0],
			[x + 10, 0],
			[x + 10, 10],
			[x, 0]
		];
		const path = landPath([{ rings: [ring(0)] }, { rings: [ring(20), ring(40)] }]);
		expect(path.match(/M/g)).toHaveLength(3);
		expect(path.match(/Z/g)).toHaveLength(3);
		expect(path.startsWith('M500.00 500.00L')).toBe(true);
	});

	test('the shortest way crosses the date line instead of going round the world', () => {
		const way = shortestWay({ lat: 35, lon: 140 }, { lat: 37, lon: -122 }, 20);
		expect(way).toHaveLength(21);
		const jumps = way.slice(1).map((point, i) => Math.abs(point.lon - way[i].lon));
		expect(Math.max(...jumps)).toBeLessThan(15);
		expect(way.at(-1)?.lon).toBeCloseTo(238, 3);
		// Between two places on the same latitude it bends towards the pole.
		expect(Math.max(...way.map((point) => point.lat))).toBeGreaterThan(45);
	});

	test('shows two places with air around them and never less than the world is wide', () => {
		const view = viewOf(
			[
				{ lat: 52.52, lon: 13.405 },
				{ lat: 48.8566, lon: 2.3522 }
			],
			600,
			300
		);
		const [x1] = place({ lat: 48.8566, lon: 2.3522 });
		const [x2] = place({ lat: 52.52, lon: 13.405 });
		expect((x2 - x1) * view.scale).toBeLessThan(600);
		const wide = viewOf(
			[
				{ lat: 0, lon: -179 },
				{ lat: 0, lon: 179 }
			],
			600,
			300
		);
		expect(wide.scale).toBeGreaterThanOrEqual(0.6);
	});
});

describe('recognising what was pasted', () => {
	const cases: [string, string[]][] = [
		['1797913931', ['time']],
		['1797913931123', ['time']],
		// Microseconds have as many digits as the first posts with a time in their ID.
		['1797913931123456', ['time', 'post']],
		['1445078208190291973', ['post']],
		['5400', ['duration', 'time']],
		['1h 30m', ['duration']],
		['01:30:00', ['duration']],
		['2026-12-22 04:32:11', ['time']],
		['22.12.2026 04:32', ['time']],
		['52.5200, 13.4050', ['coords']],
		['52,5200 13,4050', ['coords']],
		['52°31′12″ N 13°24′18″ E', ['coords']],
		['33U XP 05004 44997', ['coords']],
		['https://x.com/a/status/1445078208190291973?s=20', ['post', 'link']],
		['https://www.openstreetmap.org/#map=16/52.52/13.405', ['coords', 'link']],
		['https://example.org/?utm_source=x', ['link']],
		['example.org/path', ['link']],
		['3jzfcijpj2z2a', ['post']],
		['at://did:plc:abc/app.bsky.feed.post/3jzfcijpj2z2a', ['post']],
		['МilitärNews', ['name']],
		['@some_channel', ['name']],
		['', []],
		['?', []]
	];
	test.each(cases)('%s', (text, tools) => {
		expect(recognise(text, NOW)).toEqual(tools as never[]);
	});

	test('a conversion survives the trip through the address', () => {
		for (const conversion of [
			{ tool: 'time', text: '2026-12-22 04:32:11+01:00', other: '', at: '' },
			{ tool: 'coords', text: '52.52, 13.405', other: '48.8566, 2.3522', at: '' },
			{ tool: 'coords', text: '52.52, 13.405', other: '', at: '2026-12-22T12:30' },
			{ tool: 'post', text: '1445078208190291973', other: '', at: 'x' },
			{ tool: 'link', text: 'https://example.org/?a=1&b=2#c', other: '', at: '' },
			{ tool: 'name', text: 'Аlpha & Co', other: 'Alpha & Co', at: '' },
			{ tool: 'name', text: '', other: '', at: '' }
		] as const) {
			expect(fromHash(`#${toHash(conversion)}`)).toEqual(conversion);
		}
		expect(toHash({ tool: 'time', text: ' ', other: '', at: '' })).toBe('');
		expect(fromHash('')).toBeNull();
		expect(fromHash('#main')).toBeNull();
	});
});
