/** Known content languages until every source row has a `language` value. */
const KNOWN: Record<string, string> = {
	militaernews: 'German',
	blog_itisinteresting: 'German/English'
};

export function channelLanguage(
	username: string | null | undefined,
	stored?: string | null
): string | null {
	if (stored?.trim()) return stored.trim();
	return username ? (KNOWN[username.replace(/^@/, '').toLowerCase()] ?? null) : null;
}
