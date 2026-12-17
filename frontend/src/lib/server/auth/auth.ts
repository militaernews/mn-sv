/** Signed cookie sessions for the site's Google and Telegram logins. No database required. */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { sameDigest } from './tg.js';

export const SESSION_COOKIE = 'mn-session';
export const STATE_COOKIE = 'mn-oauth-state';
const MAX_AGE = 60 * 60 * 24 * 30;

export interface AuthUser {
	sub: string;
	name: string;
	provider: 'google' | 'telegram';
	/** Verified Google email; Telegram sessions carry only the numeric user id. */
	email?: string;
	/** Telegram @username when the account has one (sessions from before it was stored lack it). */
	username?: string;
	exp: number;
}

const TELEGRAM_USERNAME = /^[A-Za-z0-9_]{4,32}$/;

/** A valid Telegram username, or undefined. */
export function telegramUsername(value: unknown): string | undefined {
	return typeof value === 'string' && TELEGRAM_USERNAME.test(value) ? value : undefined;
}

function secret(): string {
	return process.env.SESSION_SECRET || process.env.TELEGRAM_BOT_TOKEN || '';
}

function sign(body: string): string {
	return createHmac('sha256', secret()).update(body).digest('base64url');
}

function cookiesOptions(maxAge = MAX_AGE) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: process.env.NODE_ENV === 'production',
		maxAge
	};
}

export function createSession(cookies: Cookies, user: Omit<AuthUser, 'exp'>) {
	const body = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + MAX_AGE * 1000 })).toString(
		'base64url'
	);
	cookies.set(SESSION_COOKIE, `${body}.${sign(body)}`, cookiesOptions());
}

/** Re-issues the session cookie with a full lifetime once less than half of
 * it is left, so an active visitor never gets signed out. Returns whether the
 * cookie was renewed. */
export function renewSession(cookies: Cookies, user: AuthUser, now = Date.now()): boolean {
	if (user.exp - now > (MAX_AGE * 1000) / 2) return false;
	const { exp: _expired, ...rest } = user;
	createSession(cookies, rest);
	return true;
}

export function verifySession(token: string | undefined | null, now = Date.now()): AuthUser | null {
	if (!token || !secret()) return null;
	const [body, signature] = token.split('.');
	if (!body || !signature) return null;
	const expected = Buffer.from(sign(body));
	const actual = Buffer.from(signature);
	if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
	try {
		const user = JSON.parse(Buffer.from(body, 'base64url').toString()) as AuthUser;
		if (typeof user?.sub !== 'string' || !user.sub) return null;
		if (user.provider !== 'google' && user.provider !== 'telegram') return null;
		if (typeof user.exp !== 'number' || user.exp <= now) return null;
		const username = telegramUsername(user.username);
		if (username) user.username = username;
		else delete user.username;
		return user;
	} catch {
		return null;
	}
}

export function readSession(cookies: Cookies): AuthUser | null {
	return verifySession(cookies.get(SESSION_COOKIE));
}

/** Read the session and report whether a present cookie is expired or tampered with.
 * Without a signing secret nothing can be judged, so nothing counts as stale. */
export function readSessionCookie(cookies: Cookies): { user: AuthUser | null; stale: boolean } {
	const token = cookies.get(SESSION_COOKIE);
	const user = verifySession(token);
	return { user, stale: Boolean(token && !user && secret()) };
}

export function clearSession(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

export function googleConfigured(): boolean {
	return Boolean(
		process.env.GOOGLE_CLIENT_ID &&
		process.env.GOOGLE_CLIENT_SECRET &&
		process.env.GOOGLE_REDIRECT_URI
	);
}

export function startGoogleLogin(cookies: Cookies): string {
	const state = randomBytes(16).toString('hex');
	cookies.set(STATE_COOKIE, state, cookiesOptions(600));
	const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
	url.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID!);
	url.searchParams.set('redirect_uri', process.env.GOOGLE_REDIRECT_URI!);
	url.searchParams.set('response_type', 'code');
	url.searchParams.set('scope', 'openid email profile');
	url.searchParams.set('state', state);
	url.searchParams.set('prompt', 'select_account');
	return url.toString();
}

export function verifyGoogleState(cookies: Cookies, state: string | null): boolean {
	const expected = cookies.get(STATE_COOKIE);
	cookies.delete(STATE_COOKIE, { path: '/' });
	return Boolean(expected && state && expected === state);
}

/** How old a signed login payload may be before it is refused, in seconds. */
export const LOGIN_MAX_AGE = 86_400;

/** Verifies a Telegram Login Widget callback with the bot token. `now` is in
 * milliseconds and only overridden in tests. */
export function verifyTelegramLogin(
	params: URLSearchParams,
	now = Date.now()
): Omit<AuthUser, 'exp'> | null {
	const token = process.env.TELEGRAM_BOT_TOKEN;
	const hash = params.get('hash') ?? '';
	if (!token || !hash) return null;
	const data = [...params.entries()]
		.filter(([key]) => key !== 'hash')
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
	// Login Widget uses SHA256(bot token) as the HMAC key (WebApp init data uses a different one).
	const secret = createHash('sha256').update(token).digest();
	const expected = createHmac('sha256', secret).update(data).digest('hex');
	if (!sameDigest(expected, hash)) return null;
	const id = params.get('id');
	if (!id || !/^\d+$/.test(id)) return null;
	// A signed payload is a bearer credential: refuse stale ones (a day is
	// generous for a link sent in chat).
	const authDate = Number(params.get('auth_date') ?? Number.NaN);
	if (!Number.isFinite(authDate) || Math.abs(now / 1000 - authDate) > LOGIN_MAX_AGE) return null;
	const username = telegramUsername(params.get('username'));
	return {
		sub: id,
		name: params.get('username') || params.get('first_name') || `User ${id}`,
		provider: 'telegram',
		...(username ? { username } : {})
	};
}
