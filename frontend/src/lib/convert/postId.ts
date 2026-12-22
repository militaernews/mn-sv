/** Reads the moment a post was created out of its ID. Many platforms put the time into the
 *  first bits of an ID, so a link is enough: nothing has to be loaded, and it also works for
 *  posts that are gone. Pure and testable.
 *
 *  Sources: the X, Discord and Mastodon ID documentation, Instagram's "Sharding & IDs", the
 *  AT Protocol TID specification; TikTok and LinkedIn are documented by researchers only. */

export type Platform =
	| 'x'
	| 'instagram'
	| 'threads'
	| 'tiktok'
	| 'linkedin'
	| 'bluesky'
	| 'mastodon'
	| 'truth'
	| 'discord';

interface Scheme {
	label: string;
	/** Bits after the time: server, counter and the like. */
	tail: bigint;
	/** Milliseconds since 1970 from the time bits. */
	ms: (time: bigint) => bigint;
	/** Before this day the platform had no such IDs. */
	since: string;
}

export const PLATFORMS: Record<Platform, Scheme> = {
	x: { label: 'X', tail: 22n, ms: (time) => time + 1_288_834_974_657n, since: '2010-11-04' },
	instagram: {
		label: 'Instagram',
		tail: 23n,
		ms: (time) => time + 1_314_220_021_721n,
		since: '2011-08-24'
	},
	threads: {
		label: 'Threads',
		tail: 23n,
		ms: (time) => time + 1_314_220_021_721n,
		since: '2023-07-01'
	},
	tiktok: { label: 'TikTok', tail: 32n, ms: (time) => time * 1000n, since: '2014-08-01' },
	linkedin: { label: 'LinkedIn', tail: 22n, ms: (time) => time, since: '2012-01-01' },
	bluesky: { label: 'Bluesky', tail: 10n, ms: (time) => time / 1000n, since: '2022-11-01' },
	mastodon: { label: 'Mastodon', tail: 16n, ms: (time) => time, since: '2017-10-01' },
	truth: { label: 'Truth Social', tail: 16n, ms: (time) => time, since: '2022-02-01' },
	discord: {
		label: 'Discord',
		tail: 22n,
		ms: (time) => time + 1_420_070_400_000n,
		since: '2015-01-01'
	}
};

export interface Post {
	platform: Platform;
	/** The ID as the platform writes it. */
	id: string;
	/** The same ID as a number. */
	value: bigint;
	/** Milliseconds since 1970. */
	ms: number;
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BASE32 = '234567abcdefghijklmnopqrstuvwxyz';

function decode(text: string, alphabet: string): bigint | null {
	let value = 0n;
	for (const char of text) {
		const digit = alphabet.indexOf(char);
		if (digit < 0) return null;
		value = value * BigInt(alphabet.length) + BigInt(digit);
	}
	return value;
}

function valueOf(platform: Platform, id: string): bigint | null {
	if (/^\d+$/.test(id) && platform !== 'bluesky') return BigInt(id);
	if (platform === 'instagram' || platform === 'threads') {
		// Private posts carry a longer code; the first eleven signs are the ID.
		return decode(id.slice(0, 11), BASE64);
	}
	return platform === 'bluesky' && /^[2-7a-j][2-7a-z]{12}$/.test(id) ? decode(id, BASE32) : null;
}

/** The post behind an ID, or null when the ID cannot be from that platform. */
export function postOf(platform: Platform, id: string, now = Date.now()): Post | null {
	const value = valueOf(platform, id);
	if (value === null) return null;
	const { tail, ms, since } = PLATFORMS[platform];
	const time = Number(ms(value >> tail));
	// A day of slack for clocks that run ahead.
	if (time < Date.parse(since) || time > now + 86_400_000) return null;
	return { platform, id, value, ms: time };
}

const HOSTS: [RegExp, Platform, RegExp][] = [
	[/(^|\.)(x|twitter)\.com$/, 'x', /\/status(?:es)?\/(\d+)/],
	[/(^|\.)tiktok\.com$/, 'tiktok', /\/(?:video|photo|v|embed(?:\/v2)?)\/(\d{15,})/],
	[/(^|\.)threads\.(net|com)$/, 'threads', /\/(?:post|t)\/([\w-]{10,})/],
	[/(^|\.)instagram\.com$/, 'instagram', /\/(?:p|reels?|tv)\/([\w-]{10,})/],
	[/(^|\.)instagram\.com$/, 'instagram', /\/stories\/[^/]+\/(\d{15,})/],
	[/(^|\.)linkedin\.com$/, 'linkedin', /(?:activity|share|ugcPost)[-:](\d{18,20})/i],
	[/(^|\.)bsky\.app$/, 'bluesky', /\/post\/([2-7a-z]{13})/],
	[/(^|\.)truthsocial\.com$/, 'truth', /\/@[^/]+\/(?:posts\/)?(\d{15,})/],
	[/(^|\.)discord(app)?\.com$/, 'discord', /\/channels\/(?:@me|\d+)\/(?:\d+\/)?(\d{15,})/],
	// Readers for X such as Nitter keep its addresses.
	[/./, 'x', /\/status\/(\d{15,})/],
	// Every other server with this pattern runs Mastodon or a relative of it.
	[/./, 'mastodon', /\/(?:@[^/]+|users\/[^/]+\/statuses)\/(\d{15,})/]
];

function postInLink(text: string, now: number): Post | null {
	const at = text.match(/^at:\/\/[^/]+\/app\.bsky\.feed\.post\/([2-7a-z]{13})/);
	if (at) return postOf('bluesky', at[1], now);
	let url: URL;
	let path: string;
	try {
		url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
		path = decodeURIComponent(url.pathname);
	} catch {
		return null;
	}
	for (const [host, platform, pattern] of HOSTS) {
		if (!host.test(url.hostname)) continue;
		const id = path.match(pattern)?.[1];
		const post = id ? postOf(platform, id, now) : null;
		if (post) return post;
	}
	return null;
}

/** Platforms whose bare number can turn up on its own, most likely first. */
const BY_NUMBER: Platform[] = ['x', 'tiktok', 'linkedin', 'mastodon', 'discord', 'instagram'];

/** The post behind a link or an ID. A bare number does not say where it is from, so it can
 *  fit several platforms; a link names exactly one. */
export function readPosts(text: string, now = Date.now()): Post[] {
	const raw = text.trim();
	const media = raw.match(/^(\d{15,20})_\d+$/);
	if (media) return [postOf('instagram', media[1], now)].filter((post) => post !== null);
	if (/^\d{15,20}$/.test(raw)) {
		return BY_NUMBER.map((platform) => postOf(platform, raw, now)).filter((post) => post !== null);
	}
	const post = /^[2-7a-j][2-7a-z]{12}$/.test(raw)
		? postOf('bluesky', raw, now)
		: raw.includes('/')
			? postInLink(raw, now)
			: null;
	return post ? [post] : [];
}

/** The ID in bits, cut where the time ends. */
export function bitsOf({ platform, value }: Pick<Post, 'platform' | 'value'>): {
	time: string;
	rest: string;
} {
	const bits = value.toString(2);
	const cut = bits.length - Number(PLATFORMS[platform].tail);
	return { time: bits.slice(0, cut), rest: bits.slice(cut) };
}
