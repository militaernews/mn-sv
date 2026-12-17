/** Where a login may send the visitor afterwards: same-site paths only.
 *
 * Browsers treat `\` like `/` and drop tabs and newlines inside URLs, so
 * `/\evil.example` or `/\t/evil.example` would leave the site just like
 * `//evil.example`. Anything that does not resolve to this origin becomes `/`. */
export function safeNext(value: string | null | undefined): string {
	if (!value || !value.startsWith('/')) return '/';
	// Backslashes and control characters have no place in our own paths.
	// eslint-disable-next-line no-control-regex
	if (/[\\\u0000-\u001f\u007f]/.test(value) || value.startsWith('//')) return '/';
	const base = 'http://local.invalid';
	try {
		const url = new URL(value, base);
		if (url.origin !== base) return '/';
		return `${url.pathname}${url.search}${url.hash}`;
	} catch {
		return '/';
	}
}
