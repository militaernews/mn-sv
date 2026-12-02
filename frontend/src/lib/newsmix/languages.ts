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
