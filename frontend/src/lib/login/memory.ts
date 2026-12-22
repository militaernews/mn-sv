/** What the login page remembers in this browser: which way somebody chose last time, and where
 *  they wanted to go while they are away at Google. Both are only a convenience. */
import { safeNext } from '../safeNext.js';

const WAY = 'mn:login:v1';
const GOING = 'mn:login-next:v1';

export type Way = 'telegram' | 'google';

export function lastWay(): Way | null {
	try {
		const kept = localStorage.getItem(WAY);
		return kept === 'telegram' || kept === 'google' ? kept : null;
	} catch {
		return null;
	}
}

export function keepWay(way: Way | null) {
	try {
		if (way) localStorage.setItem(WAY, way);
		else localStorage.removeItem(WAY);
	} catch {
		// Nothing depends on it.
	}
}

/** Where to go afterwards. A failed attempt comes back without it, so the tab keeps it. */
export function destination(params: URLSearchParams): string {
	const next = safeNext(params.get('next'));
	try {
		if (params.has('error') && !params.has('next')) return safeNext(sessionStorage.getItem(GOING));
		sessionStorage.setItem(GOING, next);
	} catch {
		// Without storage a second attempt ends on the start page.
	}
	return next;
}
