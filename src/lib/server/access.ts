/** Signed access cookie and 24-hour Pro usage quota for the paid apps. */
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { readFile, writeFile } from 'node:fs/promises';
import { isAdmin, verifyTelegram } from './tg.js';
import { readSession } from './auth.js';

export const ACCESS_COOKIE = 'mn-access';
export type Plan = 'free' | 'pro' | 'max' | 'admin';
export interface Access {
	uid: number;
	plan: Plan;
	exp: number;
}

export const PRO_DAILY_LIMIT = Number(process.env.MN_PRO_DAILY_LIMIT ?? 20);
const DAY = 86_400_000;
const USAGE_FILE = process.env.MN_USAGE_FILE ?? 'data/usage.json';

function secret(): string {
	return process.env.TELEGRAM_BOT_TOKEN ?? '';
}

function sign(payload: string): string {
	return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function signedAccess(access: Access): string {
	const payload = Buffer.from(JSON.stringify(access)).toString('base64url');
	return `${payload}.${sign(payload)}`;
}

export function verifyAccess(token: string | undefined | null): Access | null {
	if (!token) return null;
	const [payload, signature] = token.split('.');
	if (!payload || !signature || !secret()) return null;
	const expected = Buffer.from(sign(payload));
	const actual = Buffer.from(signature);
	if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
	try {
		const access = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Access;
		if (!Number.isFinite(access.uid) || !Number.isFinite(access.exp) || access.exp <= Date.now())
			return null;
		return ['pro', 'max', 'admin'].includes(access.plan) ? access : null;
	} catch {
		return null;
	}
}

export function readAccess(cookies: Cookies): Access | null {
	return verifyAccess(cookies.get(ACCESS_COOKIE));
}

export function setAccess(cookies: Cookies, access: Access): void {
	cookies.set(ACCESS_COOKIE, signedAccess(access), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: 60 * 60 * 24 * 30
	});
}

export function accessForAdmin(uid: number): Access | null {
	return isAdmin(uid) ? { uid, plan: 'admin', exp: Date.now() + 30 * DAY } : null;
}

type Store = Record<string, number[]>;
let cache: Store | null = null;

async function load(): Promise<Store> {
	if (cache) return cache;
	try {
		cache = JSON.parse(await readFile(USAGE_FILE, 'utf8')) as Store;
	} catch {
		cache = {};
	}
	return cache;
}

function recent(times: number[]): number[] {
	const cutoff = Date.now() - DAY;
	return times.filter((time) => time > cutoff);
}

export async function usageOf(access: Access) {
	if (access.plan === 'max' || access.plan === 'admin') {
		return { used: 0, limit: Infinity, unlimited: true };
	}
	const store = await load();
	const used = recent(store[String(access.uid)] ?? []).length;
	return { used, limit: PRO_DAILY_LIMIT, unlimited: false };
}

/** Record one app open; Pro users get `PRO_DAILY_LIMIT` per rolling 24 hours. */
export async function takeUsage(
	access: Access
): Promise<{ allowed: boolean; used: number; limit: number; unlimited: boolean }> {
	const info = await usageOf(access);
	if (info.unlimited) return { ...info, allowed: true };
	if (info.used >= info.limit) return { ...info, allowed: false };
	const store = await load();
	const key = String(access.uid);
	store[key] = [...recent(store[key] ?? []), Date.now()];
	cache = store;
	try {
		await writeFile(USAGE_FILE, JSON.stringify(store), 'utf8');
	} catch (error) {
		console.error('Could not persist usage:', error);
	}
	return { allowed: true, used: store[key].length, limit: info.limit, unlimited: false };
}

/** Admin check for brand rendering: Telegram session, Telegram WebApp data, or both. */
export function isAdminRequest(
	request: Request,
	cookies: import('@sveltejs/kit').Cookies
): boolean {
	const session = readSession(cookies);
	if (session?.provider === 'telegram' && isAdmin(Number(session.sub))) return true;
	const uid = verifyTelegram(request.headers.get('x-telegram-init-data') ?? '');
	return uid !== null && isAdmin(uid);
}
