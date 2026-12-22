/** Fetching a page for the osint2 capture panel, on the server.
 *
 * This endpoint is a small, deliberate proxy, so it is written defensively:
 * only http(s), no credentials in the URL, no internal names, and every
 * resolved address (and every redirect hop) is checked against the private,
 * loopback, link-local and metadata ranges before a request goes out. Bodies
 * are capped and time-bounded. The parsing below is pure, so it is tested
 * without a network.
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { CapturePage } from '#lib/osint2/types.js';

export class CaptureError extends Error {
	constructor(
		readonly code: string,
		readonly status: number,
		message = code
	) {
		super(message);
	}
}

const DEFAULT_TIMEOUT = 12_000;
const DEFAULT_MAX_BYTES = 2_000_000;
const DEFAULT_MAX_REDIRECTS = 5;
const USER_AGENT = 'MilitarNews-OSINT/1.0 (+https://militaernews.de)';

/* ------------------------------------------------------------------ *
 * Address checks
 * ------------------------------------------------------------------ */

function privateIpv4(address: string): boolean {
	const parts = address.split('.').map(Number);
	if (
		parts.length !== 4 ||
		parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
	) {
		return true; // malformed: treat as unsafe
	}
	const [a, b] = parts;
	return (
		a === 0 ||
		a === 10 ||
		a === 127 ||
		(a === 100 && b >= 64 && b <= 127) ||
		(a === 169 && b === 254) ||
		(a === 172 && b >= 16 && b <= 31) ||
		(a === 192 && b === 0) ||
		(a === 192 && b === 168) ||
		(a === 198 && (b === 18 || b === 19)) ||
		(a === 198 && b === 51) ||
		(a === 203 && b === 0) ||
		a >= 224
	);
}

function privateIpv6(address: string): boolean {
	const value = address.toLowerCase().split('%')[0];
	if (value === '::' || value === '::1') return true;
	const mapped =
		value.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/) ?? value.match(/^64:ff9b::(\d+\.\d+\.\d+\.\d+)$/);
	if (mapped) return privateIpv4(mapped[1]);
	if (/^f[cd]/.test(value)) return true; // unique local
	if (/^fe[89ab]/.test(value)) return true; // link local
	if (/^ff/.test(value)) return true; // multicast
	if (value.startsWith('2001:db8:')) return true; // documentation
	return false;
}

/** True for addresses that must never be reached from this server. */
export function isPrivateAddress(address: string): boolean {
	const family = isIP(address);
	if (family === 4) return privateIpv4(address);
	if (family === 6) return privateIpv6(address);
	return true;
}

const INTERNAL_NAMES = ['localhost', 'local', 'internal', 'intranet', 'lan', 'home.arpa'];

/** Why a host may not be fetched, or null when it is fine. Pure. */
export function checkHost(host: string, addresses: string[]): string | null {
	const name = host.toLowerCase().replace(/\.$/, '');
	if (INTERNAL_NAMES.some((suffix) => name === suffix || name.endsWith(`.${suffix}`))) {
		return 'internal-name';
	}
	if (addresses.length === 0) return 'unresolved';
	if (addresses.some((address) => isPrivateAddress(address))) return 'private-address';
	return null;
}

/* ------------------------------------------------------------------ *
 * HTML parsing (pure)
 * ------------------------------------------------------------------ */

const NAMED_ENTITIES: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	ndash: '–',
	mdash: '—',
	hellip: '…',
	laquo: '«',
	raquo: '»',
	copy: '©',
	reg: '®',
	trade: '™',
	euro: '€'
};

export function decodeEntities(value: string): string {
	return value.replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/gi, (whole, code: string) => {
		if (code.startsWith('#x') || code.startsWith('#X')) {
			const point = Number.parseInt(code.slice(2), 16);
			return Number.isFinite(point) && point > 0
				? String.fromCodePoint(Math.min(point, 0x10ffff))
				: whole;
		}
		if (code.startsWith('#')) {
			const point = Number.parseInt(code.slice(1), 10);
			return Number.isFinite(point) && point > 0
				? String.fromCodePoint(Math.min(point, 0x10ffff))
				: whole;
		}
		return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
	});
}

/** Attributes of one tag, handling double, single and unquoted values. */
export function tagAttributes(tag: string): Record<string, string> {
	const attributes: Record<string, string> = {};
	const body = tag.replace(/^<\s*[a-z0-9-]+/i, '').replace(/\/?>$/, '');
	for (const [, name, double, single, bare] of body.matchAll(
		/([a-z_:][-a-z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/gi
	)) {
		attributes[name.toLowerCase()] = decodeEntities(double ?? single ?? bare ?? '');
	}
	return attributes;
}

function resolve(raw: string, base: string): string | null {
	try {
		const url = new URL(raw.trim(), base);
		return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null;
	} catch {
		return null;
	}
}

/** Every meta tag, the canonical link, the charset and the page language. */
export function readMeta(html: string): Record<string, string> {
	const meta: Record<string, string> = {};
	for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
		const attributes = tagAttributes(tag);
		if (attributes.charset && !meta.charset) meta.charset = attributes.charset;
		if (attributes['http-equiv'] && attributes.content) {
			const key = attributes['http-equiv'].toLowerCase();
			if (!(key in meta)) meta[key] = attributes.content;
		}
		const key = (attributes.property ?? attributes.name ?? '').toLowerCase().trim();
		if (key && attributes.content !== undefined && !(key in meta)) meta[key] = attributes.content;
	}
	for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
		const attributes = tagAttributes(tag);
		if (
			(attributes.rel ?? '').toLowerCase().includes('canonical') &&
			attributes.href &&
			!meta.canonical
		) {
			meta.canonical = attributes.href;
		}
	}
	const lang = html.match(/<html\b[^>]*\blang\s*=\s*["']?([^"'\s>]+)/i);
	if (lang) meta.lang = lang[1];
	return meta;
}

export function readTitle(html: string): string {
	const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
	return match ? decodeEntities(match[1]).replace(/\s+/g, ' ').trim() : '';
}

/** Visible text, line by line, in reading order. Scripts, styles and embedded
 *  documents are dropped before the tags so their contents never leak in. */
export function readText(html: string): string[] {
	const cleaned = html
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(
			/<(script|style|noscript|template|svg|iframe|object|canvas)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
			' '
		)
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(
			/<\/(p|div|li|ul|ol|h[1-6]|tr|td|th|section|article|header|footer|blockquote|pre|table)\s*>/gi,
			'\n'
		)
		.replace(/<[^>]+>/g, ' ');
	const text = decodeEntities(cleaned)
		.split(/\r?\n/)
		.map((line) => line.replace(/[ \t\f\v\u00a0]+/g, ' ').trim())
		.filter(Boolean);
	const lines: string[] = [];
	for (const line of text) {
		if (lines.length >= 2000) break;
		lines.push(line.slice(0, 500));
	}
	return lines;
}

export function readLinks(html: string, baseUrl: string): string[] {
	const found = new Set<string>();
	for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
		const href = tagAttributes(tag).href;
		const url = href ? resolve(href, baseUrl) : null;
		if (url) found.add(url);
		if (found.size >= 500) break;
	}
	return [...found];
}

export function readImages(html: string, baseUrl: string): string[] {
	const found = new Set<string>();
	for (const [tag] of html.matchAll(/<(?:img|source)\b[^>]*>/gi)) {
		const attributes = tagAttributes(tag);
		const raw =
			attributes.src ??
			attributes['data-src'] ??
			attributes.srcset?.split(',')[0]?.trim().split(/\s+/)[0];
		const url = raw ? resolve(raw, baseUrl) : null;
		if (url) found.add(url);
		if (found.size >= 300) break;
	}
	return [...found];
}

export interface ParsedPage {
	title: string;
	meta: Record<string, string>;
	text: string[];
	links: string[];
	images: string[];
}

/** Everything the capture panel shows, from one HTML document. Pure. */
export function parseCapture(html: string, baseUrl: string): ParsedPage {
	return {
		title: readTitle(html),
		meta: readMeta(html),
		text: readText(html),
		links: readLinks(html, baseUrl),
		images: readImages(html, baseUrl)
	};
}

/* ------------------------------------------------------------------ *
 * Fetching
 * ------------------------------------------------------------------ */

export interface CaptureOptions {
	fetchImpl?: typeof fetch;
	/** Resolves a host to its addresses. Injected in tests, so no network is needed. */
	lookupHost?: (host: string) => Promise<string[]>;
	timeoutMs?: number;
	maxBytes?: number;
	maxRedirects?: number;
}

/** http(s) only, no credentials, a URL that can be fetched. */
export function normalizeTarget(raw: string): URL {
	const value = raw.trim();
	if (!value) throw new CaptureError('missing-url', 400);
	let url: URL;
	try {
		url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
	} catch {
		throw new CaptureError('invalid-url', 400);
	}
	if (!['http:', 'https:'].includes(url.protocol)) throw new CaptureError('invalid-url', 400);
	if (url.username || url.password) throw new CaptureError('invalid-url', 400);
	return url;
}

async function defaultLookup(host: string): Promise<string[]> {
	const rows = await lookup(host, { all: true, verbatim: true });
	return rows.map((row) => row.address);
}

function isTextType(contentType: string): boolean {
	const type = contentType.toLowerCase();
	return (
		type.startsWith('text/') ||
		type.includes('html') ||
		type.includes('xml') ||
		type.includes('json')
	);
}

async function readCapped(
	response: Response,
	maxBytes: number
): Promise<{ bytes: Uint8Array; truncated: boolean }> {
	if (!response.body) return { bytes: new Uint8Array(), truncated: false };
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	let truncated = false;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		if (!value) continue;
		const room = maxBytes - total;
		if (value.byteLength > room) {
			chunks.push(value.slice(0, room));
			total = maxBytes;
			truncated = true;
			await reader.cancel().catch(() => {});
			break;
		}
		chunks.push(value);
		total += value.byteLength;
	}
	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return { bytes, truncated };
}

/** Fetch a public page and parse it. Throws `CaptureError` with a code the UI
 *  translates. Every hop is re-checked, so a redirect cannot smuggle the
 *  request into the local network. */
export async function captureUrl(raw: string, options: CaptureOptions = {}): Promise<CapturePage> {
	const fetchImpl = options.fetchImpl ?? fetch;
	const lookupHost = options.lookupHost ?? defaultLookup;
	const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
	const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
	const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT;
	const started = Date.now();
	let target = normalizeTarget(raw);
	const redirects: string[] = [];

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		for (let hop = 0; ; hop++) {
			const addresses = isIP(target.hostname)
				? [target.hostname]
				: await lookupHost(target.hostname);
			const blocked = checkHost(target.hostname, addresses);
			if (blocked) throw new CaptureError(`blocked-${blocked}`, 400);

			let response: Response;
			try {
				response = await fetchImpl(target, {
					redirect: 'manual',
					signal: controller.signal,
					headers: {
						'user-agent': USER_AGENT,
						accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
						'accept-language': 'en,de;q=0.8'
					}
				});
			} catch (cause) {
				if (controller.signal.aborted) throw new CaptureError('timeout', 504);
				throw new CaptureError('unreachable', 502, String(cause));
			}

			const location = response.headers.get('location');
			if (response.status >= 300 && response.status < 400 && location) {
				if (hop >= maxRedirects) throw new CaptureError('too-many-redirects', 502);
				const next = resolve(location, target.toString());
				if (!next) throw new CaptureError('invalid-url', 400);
				redirects.push(next);
				target = new URL(next);
				continue;
			}

			const contentType = response.headers.get('content-type') ?? '';
			if (!isTextType(contentType)) throw new CaptureError('unsupported-type', 415);
			const { bytes, truncated } = await readCapped(response, maxBytes);
			const html = new TextDecoder('utf-8').decode(bytes);
			const parsed = parseCapture(html, target.toString());
			return {
				finalUrl: target.toString(),
				title: parsed.title,
				status: response.status,
				contentType,
				html,
				text: parsed.text,
				meta: parsed.meta,
				links: parsed.links,
				images: parsed.images,
				bytes: bytes.byteLength,
				elapsedMs: Date.now() - started,
				truncated,
				redirects,
				capturedAt: new Date().toISOString()
			};
		}
	} finally {
		clearTimeout(timer);
	}
}
