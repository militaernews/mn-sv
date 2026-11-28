import { googleConfigured } from '#lib/server/auth.js';

export const prerender = false;

export async function load() {
	let bot = '';
	const token = process.env.TELEGRAM_BOT_TOKEN;
	if (token) {
		try {
			const response = await fetch(`https://api.telegram.org/bot${token}/getMe`);
			if (response.ok) bot = (await response.json()).result?.username ?? '';
		} catch {
			// Login page still works for Google when Telegram is unreachable.
		}
	}
	return { bot, google: googleConfigured(), error: '' };
}
