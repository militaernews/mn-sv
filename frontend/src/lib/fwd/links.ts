/** Pure helpers for the fwd URL shortener, shared by the page and its server actions. */

/**
 * Turn user input into an absolute http(s) URL. A bare domain such as `example.com/a`
 * gets `https://`; anything else (other schemes, spaces, no dot in the host) is rejected.
 */
export function normalizeTarget(input: string): string | null {
	const text = input.trim();
	if (!text || /\s/.test(text)) return null;
	const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
	try {
		const url = new URL(withScheme);
		if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
		if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
		return url.href;
	} catch {
		return null;
	}
}

/**
 * The authors whose links a viewer owns: their sign-in (email or provider id) and, with an
 * access pass, `mcp:<pass uid>` for the links they created through the MCP server with that
 * pass. Empty values are left out, so nobody is ever listed under an empty author.
 */
export function fwdAuthors(signIn: string, passUid: number | null | undefined): string[] {
	const authors = signIn.trim() ? [signIn.trim()] : [];
	if (typeof passUid === 'number' && Number.isFinite(passUid)) authors.push(`mcp:${passUid}`);
	return authors;
}

/** A readable default title from the URL: host plus the first path segment. */
export function defaultTitle(target: string): string {
	try {
		const url = new URL(target);
		const host = url.hostname.replace(/^www\./, '');
		const segment = url.pathname.split('/').find(Boolean);
		return (segment ? `${host}/${decodeURIComponent(segment)}` : host).slice(0, 120);
	} catch {
		return target.slice(0, 120);
	}
}

export interface DayClicks {
	day: string;
	clicks: number;
}

/** The last `days` calendar days (UTC, oldest first) with zero for days without clicks. */
export function fillDays(rows: DayClicks[], days = 14, today = new Date()): DayClicks[] {
	const counts = new Map(rows.map((row) => [row.day, row.clicks]));
	const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
	return Array.from({ length: days }, (_, index) => {
		const day = new Date(end - (days - 1 - index) * 86_400_000).toISOString().slice(0, 10);
		return { day, clicks: counts.get(day) ?? 0 };
	});
}

/** Case-insensitive filter over title, target and short link. */
export function filterLinks<T extends { title: string; target: string; short: string }>(
	links: T[],
	query: string
): T[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (!words.length) return links;
	return links.filter((link) => {
		const text = `${link.title} ${link.target} ${link.short}`.toLowerCase();
		return words.every((word) => text.includes(word));
	});
}

/** Mask an IP address for display (privacy-friendly). Keeps enough to distinguish visitors. */
export function maskAddress(value: string): string {
	const addr = value.trim();
	if (!addr) return '';
	// IPv4
	const v4 = addr.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
	if (v4) return `${v4[1]}.${v4[2]}.${v4[3]}.•`;
	// IPv6 (show first 2 groups)
	if (addr.includes(':')) {
		const parts = addr.split(':').filter(Boolean);
		if (parts.length >= 2) return `${parts[0]}:${parts[1]}:•••`;
		return '•••';
	}
	return addr.length > 8 ? `${addr.slice(0, 4)}…${addr.slice(-2)}` : addr;
}
