/** What a search needs, as kinds of facts: an account name typed once fills every search that
 *  asks for one, whatever its field is called. Pure and testable. */
import { recognise, readPlace } from '../convert/recognise.js';
import type { ToolField, ToolkitTool } from './types.js';

/** All kinds, in the order the fields appear. */
export const FACT_KINDS = [
	'account',
	'account2',
	'account3',
	'phrase',
	'phrase2',
	'phrase3',
	'name',
	'first',
	'last',
	'email',
	'website',
	'ip',
	'id',
	'id2',
	'page',
	'post',
	'video',
	'lat',
	'lon',
	'distance',
	'from',
	'to',
	'year',
	'town',
	'town2',
	'company',
	'job',
	'postcode'
] as const;
export type FactKind = (typeof FACT_KINDS)[number];
export type Facts = Partial<Record<FactKind, string>>;

/** The field labels of the toolkit and what they ask for. */
const KIND_BY_LABEL: Record<string, FactKind> = {
	'account name': 'account',
	'twitter account name': 'account',
	username: 'account',
	'username/keyword': 'account',
	'channel name': 'account',
	channel: 'account',
	'1st account': 'account',
	'2nd account': 'account2',
	'3rd account': 'account3',
	'1st channel': 'account',
	'2nd channel': 'account2',
	'3rd channel': 'account3',
	'word or phrase': 'phrase',
	'keyword/phrase': 'phrase',
	phrase: 'phrase',
	topic: 'phrase',
	'name or phrase': 'phrase',
	'name/keyword': 'phrase',
	'company or keyword': 'phrase',
	'website or phrase': 'phrase',
	'1st phrase': 'phrase',
	'2nd phrase': 'phrase2',
	'1st term': 'phrase',
	'2nd term': 'phrase2',
	'3rd term': 'phrase3',
	name: 'name',
	'name or company': 'name',
	'first name': 'first',
	forename: 'first',
	'last name': 'last',
	surname: 'last',
	email: 'email',
	'email address': 'email',
	'email/keyword': 'email',
	website: 'website',
	'ip address': 'ip',
	'account id': 'id',
	'1st account id': 'id',
	'2nd account id': 'id2',
	'id of page': 'page',
	'post id number': 'post',
	'video id': 'video',
	lat: 'lat',
	latitude: 'lat',
	long: 'lon',
	longitude: 'lon',
	'km (minimum 1)': 'distance',
	'start yyyy-mm-dd': 'from',
	'end yyyy-mm-dd': 'to',
	year: 'year',
	location: 'town',
	'current town/city': 'town',
	'previous town/city': 'town',
	'lives in town/city': 'town',
	'visited town/city': 'town2',
	workplace: 'company',
	'past workplace': 'company',
	'company name': 'company',
	'job title': 'job',
	postcode: 'postcode'
};

/** What a field asks for; undefined only for a label nobody has sorted in yet. */
export const fieldKind = (field: ToolField): FactKind | undefined =>
	KIND_BY_LABEL[field.placeholder.trim().toLowerCase().replace(/:$/, '')];

/** Words that belong to the last name: "Vincent van Gogh", "Ursula von der Leyen". */
const PARTICLES = /^(van|von|de|del|della|di|da|dos|du|la|le|al|el|bin|ibn|ter|ten|zu|zur|af|av)$/i;

/** Splits a full name in two; null when there is only one word. */
export function splitName(name: string): { first: string; last: string } | null {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (words.length < 2) return null;
	const particle = words.findIndex((word, index) => index > 0 && PARTICLES.test(word));
	const cut = particle > 0 && particle < words.length - 1 ? particle : words.length - 1;
	return { first: words.slice(0, cut).join(' '), last: words.slice(cut).join(' ') };
}

/** Kilometres around a place when nobody says otherwise. */
const STANDARD_DISTANCE = '5';

/** Takes a value the way it was meant: the link of a profile stands for its account, and an
 *  @, quotation marks or a decimal comma do not belong into an address. */
function tidy(kind: FactKind, text: string): string {
	const value = text.trim();
	if (!value) return '';
	if (kind === 'website') return value.replace(/^https?:\/\//i, '').replace(/\/$/, '');
	const linked = value.includes('/') ? readLink(value)?.[kind.replace(/\d$/, '') as FactKind] : '';
	if (linked) return linked;
	if (kind.startsWith('account')) return value.replace(/^@/, '');
	if (kind.startsWith('phrase')) return /^["“„«](.+?)["”“»]$/.exec(value)?.[1] ?? value;
	if (kind === 'lat' || kind === 'lon') return value.replace(',', '.');
	return value;
}

/** The value for a kind: what was typed for it, or what follows from another fact. */
export function factValue(facts: Facts, kind: FactKind): string {
	const own = tidy(kind, facts[kind] ?? '');
	if (own) return own;
	if (kind === 'first' || kind === 'last') return splitName(facts.name ?? '')?.[kind] ?? '';
	if (kind === 'name') return [facts.first, facts.last].filter(Boolean).join(' ').trim();
	if (kind === 'distance' && facts.lat && facts.lon) return STANDARD_DISTANCE;
	return '';
}

const asTag = (text: string) => text.replace(/[#\s]+/g, '');

/** The values of a search by field name, ready for `buildToolUrl`. */
export function toolValues(tool: ToolkitTool, facts: Facts): Record<string, string> {
	return Object.fromEntries(
		(tool.fields ?? []).map((field) => {
			const kind = fieldKind(field);
			const value = kind ? factValue(facts, kind) : '';
			return [field.name, field.as === 'tag' ? asTag(value) : value];
		})
	);
}

/** The kinds a search still waits for, each once. Empty means it can be opened. */
export function missingKinds(tool: ToolkitTool, facts: Facts): FactKind[] {
	const kinds = (tool.fields ?? []).flatMap((field) => fieldKind(field) ?? []);
	return [...new Set(kinds)].filter((kind) => !factValue(facts, kind));
}

/** The kinds a list of searches asks for and how many of them each one serves. */
export function kindsOf(tools: ToolkitTool[]): { kind: FactKind; count: number }[] {
	const counts = new Map<FactKind, number>();
	for (const tool of tools) {
		const kinds = new Set((tool.fields ?? []).flatMap((field) => fieldKind(field) ?? []));
		for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
	}
	return FACT_KINDS.filter((kind) => counts.has(kind)).map((kind) => ({
		kind,
		count: counts.get(kind) ?? 0
	}));
}

/** Where the account name stands in the address of a profile. */
const PROFILE: [RegExp, RegExp][] = [
	[/^(x|twitter)\.com$/, /^\/@?(\w{1,15})(\/|$)/],
	[/^t(elegram)?\.me$/, /^\/(?:s\/)?(\w{4,32})(\/|$)/],
	[/^instagram\.com$/, /^\/([\w.]{1,30})\/?$/],
	[/^threads\.(net|com)$/, /^\/@([\w.]{1,30})/],
	[/^tiktok\.com$/, /^\/@([\w.]{2,24})/],
	[/^youtube\.com$/, /^\/(?:@|c\/|user\/)([\w.·-]{2,60})/],
	[
		/^facebook\.com$/,
		/^\/(?!profile\.php|groups|watch|events|pages|photo|reel|share)([\w.]{3,60})\/?$/
	],
	[/^reddit\.com$/, /^\/u(?:ser)?\/([\w-]{3,20})/],
	[/^twitch\.tv$/, /^\/(?!videos|directory)(\w{3,25})\/?$/],
	[/^snapchat\.com$/, /^\/(?:add\/|@)([\w.-]{3,15})/],
	[/^bsky\.app$/, /^\/profile\/([\w.-]+)/]
];

/** Addresses on those sites that are pages of the site, not people. */
const NOT_A_PROFILE =
	/^(home|explore|search|i|p|reel|reels|stories|hashtag|settings|login|joinchat)$/i;

const VIDEO: [RegExp, RegExp][] = [
	[/^twitch\.tv$/, /^\/videos\/(\d+)/],
	[/^dailymotion\.com$/, /^\/video\/(\w+)/],
	[/^youtu\.be$/, /^\/([\w-]{11})/],
	[/^youtube\.com$/, /^\/(?:shorts|live|embed)\/([\w-]{11})/]
];

function readLink(text: string): Facts | null {
	let url: URL;
	try {
		url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
	} catch {
		return null;
	}
	const host = url.hostname.replace(/^(www|m|mobile|web|old)\./, '');
	const facts: Facts = {};
	for (const [site, path] of VIDEO) {
		const found = site.test(host) && path.exec(url.pathname);
		if (found) facts.video = found[1];
	}
	const watched = host === 'youtube.com' && url.searchParams.get('v');
	if (watched) facts.video = watched;
	const number = host === 'facebook.com' && url.searchParams.get('id');
	if (number && /^\d+$/.test(number)) facts.id = number;
	for (const [site, path] of PROFILE) {
		const found = site.test(host) && path.exec(url.pathname);
		if (!found || NOT_A_PROFILE.test(found[1])) continue;
		if (/^\d{5,}$/.test(found[1])) facts.id = found[1];
		else facts.account = found[1];
	}
	return Object.keys(facts).length ? facts : { website: host };
}

/** Reads what somebody typed as every kind of fact it can stand for. A plain word is a
 *  search word, an account name and a name at once: the searches decide which one they use. */
export function readFacts(text: string): Facts {
	const raw = text.trim().replace(/\s+/g, ' ');
	if (!raw) return {};
	const quoted = /^["“„«](.+?)["”“»]$/.exec(raw);
	if (quoted) return { phrase: quoted[1] };
	if (/^[^\s@/]+@[^\s@/]+\.[^\s@./]{2,}$/.test(raw)) return { email: raw, phrase: raw };
	if (/^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(raw))
		return { ip: raw, phrase: raw };
	const place = recognise(raw).includes('coords') ? readPlace(raw) : null;
	if (place) return { lat: String(+place.lat.toFixed(6)), lon: String(+place.lon.toFixed(6)) };
	if (/^[a-z][a-z\d+.-]*:\/\//i.test(raw) || /^(?:[\p{L}\d-]+\.)+\p{L}{2,}\/\S*$/u.test(raw))
		return readLink(raw) ?? { phrase: raw };
	if (/^(?:[\p{L}\d-]+\.)+\p{L}{2,}$/u.test(raw))
		return { website: raw.replace(/^www\./, ''), phrase: raw };
	if (/^@[\w.-]{2,}$/.test(raw)) return { account: raw.slice(1), phrase: raw.slice(1) };
	if (raw.startsWith('#')) return { phrase: raw };
	if (/^\d{4,20}$/.test(raw)) return { id: raw, page: raw, post: raw, video: raw, phrase: raw };
	const facts: Facts = { phrase: raw };
	const words = raw.split(' ');
	if (/^[\w.-]{2,40}$/.test(raw) && /[a-z]/i.test(raw)) facts.account = raw;
	// "jane doe" can be a name, "fog of war" is a phrase.
	const nameLength = /\p{Lu}/u.test(raw) ? 5 : 2;
	if (words.length <= nameLength && words.every((word) => /^\p{L}[\p{L}.'’-]*$/u.test(word)))
		facts.name = raw;
	return facts;
}
