/** Redeeming a gift code: the one request, and every way it can end. The profile and the page
 *  behind a gift link both use it, so they never tell different stories. */
import { m } from './paraglide/messages.js';
import { telegramInitData } from './telegram.js';

export interface Gift {
	/** A pass, or `reset` for a cleared daily limit. */
	kind: 'pro' | 'max' | 'reset';
	days: number;
	/** New end of the pass in milliseconds. */
	exp?: number;
}

export type GiftProblem =
	| 'invalid'
	| 'signin'
	| 'unknown'
	| 'claimed'
	| 'exhausted'
	| 'expired'
	| 'not-started'
	| 'busy'
	| 'offline';

/** What happened and what to do about it. */
export const GIFT_PROBLEMS: Record<GiftProblem, { title: () => string; help: () => string }> = {
	invalid: { title: m.giftInvalid, help: m.giftInvalidHelp },
	signin: { title: m.giftSignInFirst, help: m.giftSignInHelp },
	unknown: { title: m.giftUnknown, help: m.giftUnknownHelp },
	claimed: { title: m.giftErrClaimed, help: m.giftClaimedHelp },
	exhausted: { title: m.giftErrExhausted, help: m.giftExhaustedHelp },
	expired: { title: m.giftErrExpired, help: m.giftExpiredHelp },
	'not-started': { title: m.giftErrNotStarted, help: m.giftNotStartedHelp },
	busy: { title: m.giftBusy, help: m.giftBusyHelp },
	offline: { title: m.giftOffline, help: m.giftOfflineHelp }
};

/** The same rule as the server's. */
const CODE = /^[A-Za-z0-9_-]{4,64}$/;

/** The code in what was typed or pasted: the code itself, or the link that carries it. */
export function giftCodeIn(text: string): string | null {
	const typed = text.trim();
	const code = /\/gift\/([^/?#\s]+)/.exec(typed)?.[1] ?? typed;
	return CODE.test(code) ? code : null;
}

/** The bot's own way to a gift: it opens the page inside Telegram, where it is clear who is
 *  there. Telegram passes on at most 64 characters, so not every code fits. */
export function botGiftLink(code: string): string | null {
	const start = `gift_${code}`;
	return CODE.test(code) && start.length <= 64 ? `https://t.me/MilitaerBot?start=${start}` : null;
}

const STATUS: Record<number, GiftProblem> = { 400: 'invalid', 401: 'signin', 429: 'busy' };

/** Why a code was refused, from the server's answer. */
export function giftProblem(status: number, reason?: unknown): GiftProblem {
	const known = STATUS[status];
	if (known) return known;
	if (status !== 409) return 'offline';
	return typeof reason === 'string' && Object.hasOwn(GIFT_PROBLEMS, reason)
		? (reason as GiftProblem)
		: 'unknown';
}

export async function redeemGift(
	code: string
): Promise<{ gift: Gift; problem?: undefined } | { gift?: undefined; problem: GiftProblem }> {
	try {
		const initData = telegramInitData();
		const response = await fetch('/api/gift', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				...(initData && { 'x-telegram-init-data': initData })
			},
			body: JSON.stringify({ code })
		});
		const answer = await response.json().catch(() => null);
		if (response.ok && answer) return { gift: answer as Gift };
		return { problem: giftProblem(response.status, answer?.error) };
	} catch {
		return { problem: 'offline' };
	}
}
