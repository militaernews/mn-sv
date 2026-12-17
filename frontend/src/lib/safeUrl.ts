/** Links built from data we do not control (adverts, short-link targets, channel
 * metadata) must never run script: only http(s) URLs are kept. */
export function httpUrl(value: string | null | undefined): string | undefined {
	if (!value) return undefined;
	try {
		const url = new URL(value);
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
	} catch {
		return undefined;
	}
}
