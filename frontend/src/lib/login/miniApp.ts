/** Signing in with what Telegram hands to a page it opened itself. */
import { telegramInitData } from '../telegram.js';

export type MiniAppAnswer =
	| 'done'
	/** Not opened by Telegram. */
	| 'outside'
	/** The launch data did not hold: it is valid for one day. */
	| 'refused'
	| 'offline';

export async function signInFromTelegram(): Promise<MiniAppAnswer> {
	const initData = telegramInitData();
	if (!initData) return 'outside';
	try {
		const response = await fetch('/api/telegram/webapp', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ initData })
		});
		if (response.ok) return 'done';
		return response.status === 401 ? 'refused' : 'offline';
	} catch {
		return 'offline';
	}
}
