import { timingSafeEqual } from 'node:crypto';

/** How old WebApp launch data may be before it is refused, in seconds. A Mini App
 * may stay open for a while, but a captured payload must not work forever. */
export const INIT_DATA_MAX_AGE = 86_400;

/** Constant-time comparison of two hex digests. */
export function sameDigest(expected: string, actual: string): boolean {
	const a = Buffer.from(expected);
	const b = Buffer.from(actual);
	return a.length === b.length && timingSafeEqual(a, b);
}

/** Verify a Telegram WebApp initData string and return the user id. `now` is in
 * milliseconds and only overridden in tests. */
export function verifyTelegram(initData: string, now = Date.now()): number | null {
	const token = process.env.TELEGRAM_BOT_TOKEN ?? '';
	if (!token || !initData) return null;
	const params = new URLSearchParams(initData);
	const hash = params.get('hash') ?? '';
	if (!hash) return null;
	params.delete('hash');
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
	const secret = new Bun.CryptoHasher('sha256', 'WebAppData').update(token).digest();
	if (!sameDigest(new Bun.CryptoHasher('sha256', secret).update(check).digest('hex'), hash))
		return null;
	const authDate = Number(params.get('auth_date') ?? Number.NaN);
	if (!Number.isFinite(authDate) || Math.abs(now / 1000 - authDate) > INIT_DATA_MAX_AGE) {
		return null;
	}
	try {
		const user = JSON.parse(params.get('user') ?? 'null');
		return typeof user?.id === 'number' ? user.id : null;
	} catch {
		return null;
	}
}
