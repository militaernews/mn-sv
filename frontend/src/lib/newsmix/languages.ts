import { languageName } from './analysis.js';

/** Known content languages until every source row has a `language` value. */
const KNOWN: Record<string, string> = {
	militaernews: 'German',
	blog_itisinteresting: 'German/English'
};

/**
 * A channel's content language(s) as one label, e.g. "German/English": the
 * stored value, else a known one, else the languages detected in its posts
 * (ISO codes, most common first), named in English like the stored values.
 */
export function channelLanguage(
	username: string | null | undefined,
	stored?: string | null,
	detected: string[] = []
): string | null {
	if (stored?.trim()) return stored.trim();
	const known = username ? KNOWN[username.replace(/^@/, '').toLowerCase()] : undefined;
	if (known) return known;
	return detected.length ? detected.map((code) => languageName(code, 'en')).join('/') : null;
}

/** English name → code, for every two-letter code that has a name. Built on first use. */
let codes: Map<string, string> | undefined;

function codeOf(name: string): string | null {
	if (/^[a-z]{2,3}$/.test(name)) return name;
	if (!codes) {
		codes = new Map();
		const letters = [...'abcdefghijklmnopqrstuvwxyz'];
		for (const code of letters.flatMap((a) => letters.map((b) => a + b))) {
			const named = languageName(code, 'en');
			if (named !== code) codes.set(named.toLowerCase(), code);
		}
	}
	return codes.get(name.toLowerCase()) ?? null;
}

/**
 * A stored language in the reader's own: "German/English" → "Deutsch/Englisch". Codes work
 * too. A label of its own starts with a capital letter; inside a sentence (`inline`) the
 * rules of the reader's language apply, e.g. "українська".
 */
export function languageLabel(value: string, locale: string, inline = false): string {
	return value
		.split('/')
		.map((part) => part.trim())
		.filter(Boolean)
		.map((part) => {
			const code = codeOf(part);
			const name = code ? languageName(code, locale) : part;
			const first = name.charAt(0);
			// Engines disagree on the first letter of "українська", so it is set either way.
			const lower = inline && locale.startsWith('uk');
			return (lower ? first.toLowerCase() : first.toUpperCase()) + name.slice(1);
		})
		.join('/');
}
