/** Transforms: the gesture that turns one known entity into the next leads.
 *
 * Everything here runs locally and offline. A transform reads the target's own
 * value, proposes entities with a confidence and a provenance note, and never
 * pretends that a proposal is a verified identity. Nothing enters the graph
 * until the analyst adds it.
 *
 * Notes travel as message keys, not as sentences: the UI translates them, and
 * only what the analyst actually adds to the graph is stored as text. */
import type { EntityType, Finding } from './types.js';

export interface TransformTarget {
	id: string;
	label: string;
	type: EntityType;
	fields: Record<string, string>;
}

export interface TransformDefinition {
	id: string;
	/** Message key of the transform's name and one-line description. */
	labelKey: string;
	descriptionKey: string;
	entityTypes: EntityType[];
	run: (target: TransformTarget) => Finding[];
}

const MAX_TEXT = 200_000;
const MAX_FINDINGS = 100;

/** File-like tails that look like a TLD but are not one. */
const FILE_TAILS = new Set([
	'png',
	'jpg',
	'jpeg',
	'gif',
	'svg',
	'webp',
	'avif',
	'ico',
	'bmp',
	'tiff',
	'pdf',
	'txt',
	'md',
	'json',
	'xml',
	'html',
	'htm',
	'css',
	'js',
	'mjs',
	'cjs',
	'ts',
	'tsx',
	'jsx',
	'map',
	'zip',
	'gz',
	'tar',
	'rar',
	'7z',
	'mp3',
	'mp4',
	'mkv',
	'avi',
	'mov',
	'webm',
	'wav',
	'ogg',
	'opus',
	'doc',
	'docx',
	'xls',
	'xlsx',
	'ppt',
	'pptx',
	'csv',
	'exe',
	'apk',
	'dmg',
	'iso',
	'log',
	'yaml',
	'yml',
	'toml',
	'lock',
	'wasm'
]);

/** Public suffixes of two labels, so `mail.example.co.uk` keeps `example.co.uk`. */
const TWO_LABEL_SUFFIXES = new Set([
	'co.uk',
	'org.uk',
	'gov.uk',
	'ac.uk',
	'me.uk',
	'co.jp',
	'ne.jp',
	'or.jp',
	'co.kr',
	'or.kr',
	'com.br',
	'com.au',
	'net.au',
	'org.au',
	'co.nz',
	'co.za',
	'org.za',
	'com.tr',
	'com.mx',
	'co.in',
	'com.cn',
	'com.ru',
	'co.ua',
	'com.ua',
	'org.ua',
	'co.il',
	'com.sg',
	'co.id',
	'com.ar',
	'com.co',
	'com.pe',
	'com.ve',
	'com.ec',
	'com.uy',
	'com.py',
	'com.bo',
	'com.do',
	'com.gt',
	'com.hn',
	'com.ni',
	'com.pa',
	'com.sv',
	'com.cr',
	'co.th',
	'in.th',
	'com.my',
	'com.ph',
	'com.vn',
	'com.pk',
	'com.bd',
	'com.ng',
	'github.io',
	'vercel.app',
	'netlify.app',
	'pages.dev',
	'workers.dev',
	'gitlab.io'
]);

export function hostOf(raw: string): string | null {
	try {
		const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
		if (!['http:', 'https:'].includes(url.protocol)) return null;
		return url.hostname.replace(/^www\./i, '').toLowerCase() || null;
	} catch {
		return null;
	}
}

export function baseDomain(host: string): string {
	const labels = host.toLowerCase().split('.').filter(Boolean);
	if (labels.length <= 2) return labels.join('.');
	const lastTwo = labels.slice(-2).join('.');
	return TWO_LABEL_SUFFIXES.has(lastTwo) ? labels.slice(-3).join('.') : lastTwo;
}

/** Trim the punctuation that a sentence puts around a URL but the URL does not own. */
function trimUrl(value: string): string {
	return value.replace(/[.,;:!?'")\]}]+$/g, '');
}

/** IBAN mod-97 (ISO 7064), after moving the first four characters to the end. */
export function validIban(raw: string): boolean {
	const iban = raw.replace(/\s+/g, '').toUpperCase();
	if (iban.length < 15 || iban.length > 34) return false;
	if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return false;
	const rearranged = iban.slice(4) + iban.slice(0, 4);
	let remainder = 0;
	for (const char of rearranged) {
		const chunk = /\d/.test(char) ? char : String(char.charCodeAt(0) - 55);
		for (const digit of chunk) remainder = (remainder * 10 + Number(digit)) % 97;
	}
	return remainder === 1;
}

function isIpv4(value: string): boolean {
	const parts = value.split('.');
	return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function hexAlgorithm(value: string): string | null {
	if (!/[a-f]/i.test(value)) return null;
	return { 32: 'MD5', 40: 'SHA-1', 64: 'SHA-256', 128: 'SHA-512' }[value.length] ?? null;
}

interface ExtractOptions {
	/** Where the text came from, kept in the finding's fields. */
	origin?: string;
	/** Confidence multiplier for everything found, e.g. lower for a captured page. */
	factor?: number;
}

/**
 * Every entity-like value in a block of text: e-mails, links, hosts, IPs,
 * phones, hashes, crypto addresses, IBANs, coordinates and Telegram handles.
 * Spans already claimed by a stronger pattern are blanked out first, so
 * `mail@example.com` does not also become the domain `example.com`.
 */
export function extractFindings(text: string, options: ExtractOptions = {}): Finding[] {
	const source = text.slice(0, MAX_TEXT);
	const factor = options.factor ?? 1;
	const origin = options.origin ?? 'text';
	const findings: Finding[] = [];
	const push = (
		type: EntityType,
		label: string,
		confidence: number,
		noteKey: string,
		fields: Record<string, string> = {},
		noteParams?: Record<string, string>
	) => {
		findings.push({
			key: `${type}:${label.toLowerCase()}`,
			type,
			label,
			confidence: Math.min(1, Math.max(0, confidence * factor)),
			noteKey,
			noteParams,
			fields: { origin, ...fields },
			transformId: 'text-extract'
		});
	};

	// Work on a copy where claimed spans are replaced by spaces, keeping offsets.
	let rest = source;

	const claim = (pattern: RegExp, onMatch: (match: RegExpExecArray) => void) => {
		rest = rest.replace(pattern, (...args) => {
			const match = args as unknown as RegExpExecArray;
			onMatch(match);
			return ' '.repeat(String(args[0]).length);
		});
	};

	claim(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, (match) => {
		const email = match[0].toLowerCase();
		const domain = email.split('@')[1] ?? '';
		if (!domain.includes('.') || FILE_TAILS.has(domain.split('.').pop() ?? '')) return;
		push('email', email, 0.8, 'osintNoteFoundEmail');
	});

	claim(/\bhttps?:\/\/[^\s<>"'`]+/gi, (match) => {
		const url = trimUrl(match[0]);
		if (url.length < 10) return;
		push('url', url, 0.8, 'osintNoteFoundUrl');
	});

	claim(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, (match) => {
		if (!isIpv4(match[0])) return;
		push('ip', match[0], 0.8, 'osintNoteFoundIp');
	});

	claim(/\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}\b/gi, (match) => {
		const domain = match[0].toLowerCase().replace(/\.$/, '');
		const tail = domain.split('.').pop() ?? '';
		if (FILE_TAILS.has(tail) || !domain.includes('.')) return;
		push('domain', domain, 0.6, 'osintNoteFoundDomain');
	});

	claim(/\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/g, (match) => {
		const iban = match[0].replace(/\s+/g, '');
		if (!validIban(iban)) return;
		push('iban', iban, 0.7, 'osintNoteFoundIban');
	});

	claim(/(?:\+|00)\d[\d\s().-]{6,18}\d/g, (match) => {
		const raw = match[0].replace(/\s+/g, ' ').trim();
		const digits = raw.replace(/[^\d]/g, '');
		if (digits.length < 8 || digits.length > 16) return;
		const normalized = `+${digits.replace(/^00/, '')}`;
		push('phone', normalized, 0.5, 'osintNoteFoundPhone', { original: raw });
	});

	claim(/\b0x[a-fA-F0-9]{40}\b/g, (match) =>
		push('crypto', match[0], 0.5, 'osintNoteFoundCrypto', { blockchain: 'Ethereum' })
	);
	claim(/\b(?:bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/g, (match) =>
		push('crypto', match[0], 0.5, 'osintNoteFoundCrypto', { blockchain: 'Bitcoin' })
	);

	claim(/\b[0-9a-f]{32}\b|\b[0-9a-f]{40}\b|\b[0-9a-f]{64}\b|\b[0-9a-f]{128}\b/gi, (match) => {
		const algorithm = hexAlgorithm(match[0]);
		if (!algorithm) return;
		push('hash', match[0].toLowerCase(), 0.6, 'osintNoteFoundHash', { algorithm });
	});

	claim(/(-?\d{1,2}\.\d{3,})\s*[,;]\s*(-?\d{1,3}\.\d{3,})/g, (match) => {
		const lat = Number(match[1]);
		const lng = Number(match[2]);
		if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
		push('coordinates', `${lat},${lng}`, 0.3, 'osintNoteFoundCoordinates', {
			lat: String(lat),
			lng: String(lng)
		});
	});

	const seen = new Set<string>();
	return findings
		.filter((finding) => {
			if (seen.has(finding.key)) return false;
			seen.add(finding.key);
			return true;
		})
		.slice(0, MAX_FINDINGS);
}

/** One proposal list, stamped with the transform that produced it. */
function stamped(transformId: string, findings: Omit<Finding, 'transformId'>[]): Finding[] {
	return findings.map((finding) => ({ ...finding, transformId }));
}

function finding(
	type: EntityType,
	label: string,
	confidence: number,
	noteKey: string,
	fields: Record<string, string> = {},
	url?: string
): Omit<Finding, 'transformId'> {
	return {
		key: `${type}:${label.toLowerCase()}`,
		type,
		label,
		confidence,
		noteKey,
		fields,
		...(url ? { url } : {})
	};
}

function emailToDomain(target: TransformTarget): Finding[] {
	const at = target.label.lastIndexOf('@');
	const domain =
		at > 0
			? target.label
					.slice(at + 1)
					.trim()
					.toLowerCase()
			: '';
	if (!domain.includes('.')) return [];
	return stamped('email-domain', [
		finding('domain', domain, 0.9, 'osintNoteEmailDomain', { email: target.label })
	]);
}

function urlToHost(target: TransformTarget): Finding[] {
	const host = hostOf(target.label);
	if (!host) return [];
	const base = baseDomain(host);
	const findings = [finding('domain', host, 0.9, 'osintNoteUrlHost', { url: target.label })];
	if (base !== host)
		findings.push(finding('domain', base, 0.7, 'osintNoteUrlBase', { url: target.label }));
	return stamped('url-host', findings);
}

function usernameProfiles(target: TransformTarget): Finding[] {
	const handle = target.label.trim().replace(/^@/, '').replace(/\s+/g, '');
	if (!/^[A-Za-z0-9_.-]{2,32}$/.test(handle)) return [];
	const platforms: { name: string; url: string }[] = [
		{ name: 'GitHub', url: `https://github.com/${handle}` },
		{ name: 'X', url: `https://x.com/${handle}` },
		{ name: 'Telegram', url: `https://t.me/${handle}` },
		{ name: 'Instagram', url: `https://www.instagram.com/${handle}/` },
		{ name: 'TikTok', url: `https://www.tiktok.com/@${handle}` },
		{ name: 'Reddit', url: `https://www.reddit.com/user/${handle}` },
		{ name: 'YouTube', url: `https://www.youtube.com/@${handle}` },
		{ name: 'Facebook', url: `https://www.facebook.com/${handle}` },
		{ name: 'LinkedIn', url: `https://www.linkedin.com/in/${handle}` }
	];
	return stamped(
		'username-profiles',
		platforms.map((platform) =>
			finding(
				'url',
				platform.url,
				0.2,
				'osintNoteProfileCandidate',
				{ platform: platform.name, handle },
				platform.url
			)
		)
	);
}

function phoneLinks(target: TransformTarget): Finding[] {
	const digits = target.label.replace(/[^\d]/g, '');
	if (digits.length < 8) return [];
	const findings: Omit<Finding, 'transformId'>[] = [];
	const normalized = `+${digits}`;
	if (normalized !== target.label.trim()) {
		findings.push(finding('phone', normalized, 0.7, 'osintNotePhoneNormalized', {}));
	}
	findings.push(
		finding(
			'url',
			`https://wa.me/${digits}`,
			0.5,
			'osintNoteWhatsapp',
			{},
			`https://wa.me/${digits}`
		)
	);
	return stamped('phone-links', findings);
}

function coordinateLinks(target: TransformTarget): Finding[] {
	const lat = target.fields.lat ?? target.label.split(',')[0]?.trim();
	const lng = target.fields.lng ?? target.label.split(',')[1]?.trim();
	if (!lat || !lng || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return [];
	const pair = `${Number(lat)},${Number(lng)}`;
	const [latNum, lngNum] = pair.split(',');
	const osm = `https://www.openstreetmap.org/?mlat=${latNum}&mlon=${lngNum}#map=15/${pair}`;
	const google = `https://www.google.com/maps?q=${pair}`;
	return stamped('coordinates-links', [
		finding('url', osm, 0.8, 'osintNoteOsmLink', {}, osm),
		finding('url', google, 0.8, 'osintNoteGoogleMapsLink', {}, google)
	]);
}

function hashLookups(target: TransformTarget): Finding[] {
	const value = target.label.trim();
	if (!hexAlgorithm(value)) return [];
	return stamped('hash-lookups', [
		finding(
			'url',
			`https://www.virustotal.com/gui/search/${encodeURIComponent(value)}`,
			0.6,
			'osintNoteVirusTotal',
			{},
			`https://www.virustotal.com/gui/search/${encodeURIComponent(value)}`
		),
		finding(
			'url',
			`https://bazaar.abuse.ch/sample/${encodeURIComponent(value)}/`,
			0.5,
			'osintNoteMalwareBazaar',
			{},
			`https://bazaar.abuse.ch/sample/${encodeURIComponent(value)}/`
		)
	]);
}

function cryptoExplorer(target: TransformTarget): Finding[] {
	const value = target.label.trim();
	const ethereum = /^0x[a-fA-F0-9]{40}$/.test(value);
	const url = ethereum
		? `https://etherscan.io/address/${value}`
		: `https://blockchain.com/btc/address/${value}`;
	return stamped('crypto-explorer', [
		finding(
			'url',
			url,
			0.7,
			ethereum ? 'osintNoteEtherscan' : 'osintNoteBlockchainExplorer',
			{},
			url
		)
	]);
}

function ipLookups(target: TransformTarget): Finding[] {
	const value = target.label.trim();
	if (!isIpv4(value) && !value.includes(':')) return [];
	const encoded = encodeURIComponent(value);
	return stamped('ip-lookups', [
		finding(
			'url',
			`https://ipinfo.io/${value}`,
			0.7,
			'osintNoteIpInfo',
			{},
			`https://ipinfo.io/${value}`
		),
		finding(
			'url',
			`https://rdap.org/ip/${encoded}`,
			0.7,
			'osintNoteRdap',
			{},
			`https://rdap.org/ip/${encoded}`
		),
		finding(
			'url',
			`https://www.virustotal.com/gui/ip-address/${encoded}`,
			0.5,
			'osintNoteVirusTotal',
			{},
			`https://www.virustotal.com/gui/ip-address/${encoded}`
		)
	]);
}

export const TRANSFORMS: TransformDefinition[] = [
	{
		id: 'email-domain',
		labelKey: 'osintTransformEmailDomain',
		descriptionKey: 'osintTransformEmailDomainDesc',
		entityTypes: ['email'],
		run: emailToDomain
	},
	{
		id: 'url-host',
		labelKey: 'osintTransformUrlHost',
		descriptionKey: 'osintTransformUrlHostDesc',
		entityTypes: ['url'],
		run: urlToHost
	},
	{
		id: 'username-profiles',
		labelKey: 'osintTransformUsername',
		descriptionKey: 'osintTransformUsernameDesc',
		entityTypes: ['username'],
		run: usernameProfiles
	},
	{
		id: 'phone-links',
		labelKey: 'osintTransformPhone',
		descriptionKey: 'osintTransformPhoneDesc',
		entityTypes: ['phone'],
		run: phoneLinks
	},
	{
		id: 'coordinates-links',
		labelKey: 'osintTransformCoordinates',
		descriptionKey: 'osintTransformCoordinatesDesc',
		entityTypes: ['coordinates', 'location'],
		run: coordinateLinks
	},
	{
		id: 'hash-lookups',
		labelKey: 'osintTransformHash',
		descriptionKey: 'osintTransformHashDesc',
		entityTypes: ['hash'],
		run: hashLookups
	},
	{
		id: 'crypto-explorer',
		labelKey: 'osintTransformCrypto',
		descriptionKey: 'osintTransformCryptoDesc',
		entityTypes: ['crypto'],
		run: cryptoExplorer
	},
	{
		id: 'ip-lookups',
		labelKey: 'osintTransformIp',
		descriptionKey: 'osintTransformIpDesc',
		entityTypes: ['ip'],
		run: ipLookups
	}
];

export function transformsFor(type: EntityType): TransformDefinition[] {
	return TRANSFORMS.filter((definition) => definition.entityTypes.includes(type));
}

export function getTransform(id: string): TransformDefinition | undefined {
	return TRANSFORMS.find((definition) => definition.id === id);
}

/** Run one transform and keep only well-formed proposals. */
export function runTransform(definition: TransformDefinition, target: TransformTarget): Finding[] {
	return definition
		.run(target)
		.filter((item) => item.label.trim().length > 0)
		.map((item) => ({ ...item, transformId: definition.id }));
}
