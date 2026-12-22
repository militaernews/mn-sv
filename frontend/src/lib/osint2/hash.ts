/** SHA-512 fingerprinting for the evidence chain, via the browser's Web Crypto.
 *
 * `crypto.subtle` only exists in a secure context (https or localhost). The
 * caller checks `canHash()` first and says so instead of writing a record it
 * cannot vouch for. */

export function canHash(): boolean {
	return typeof crypto !== 'undefined' && Boolean(crypto.subtle);
}

/** Lower-case hex of the SHA-512 digest of the UTF-8 text. */
export async function sha512(value: string): Promise<string> {
	if (!canHash()) throw new Error('SHA-512 needs a secure context (https or localhost)');
	const digest = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(value));
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Short form for lists: first and last eight hex characters. */
export function shortHash(hash: string): string {
	return hash.length > 20 ? `${hash.slice(0, 8)}…${hash.slice(-8)}` : hash;
}
