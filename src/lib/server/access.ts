/** Signed access cookie and 24-hour Pro usage quota for the paid apps. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { isAdmin, verifyTelegram } from './tg.js';
import { readSession } from './auth.js';
import { addUsage, getUsage } from './dataApi.js';
import { canUseBrandTools, canViewTelemetry, isUnlimited, type Role } from './roles.js';

export const ACCESS_COOKIE = 'mn-access';
export type Plan = Role;
export interface Access {
	uid: number;
	plan: Plan;
	exp: number;
}

export const PRO_DAILY_LIMIT = Number(process.env.MN_PRO_DAILY_LIMIT ?? 20);
const DAY = 86_400_000;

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
		return ['pro', 'max', 'editor', 'admin'].includes(access.plan) ? access : null;
	} catch {
		return null;
	}
}

export function readAccess(cookies: Cookies): Access | null {
	return verifyAccess(cookies.get(ACCESS_COOKIE));
}

/** Stable numeric uid for an identity grant, so both providers get telemetry ids. */
export function uidForSubject(subject: string): number {
	return createHash('sha256').update(subject.toLowerCase()).digest().readUInt32BE(0);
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

export async function usageOf(access: Access) {
	if (isUnlimited(access.plan)) {
		return { used: 0, limit: Infinity, unlimited: true };
	}
	const row = await getUsage(access.uid);
	const used = recent(row.used).length;
	return { used, limit: PRO_DAILY_LIMIT, unlimited: false };
}

function recent(times: number[]): number[] {
	const cutoff = Date.now() - DAY;
	return times.filter((time) => time > cutoff);
}

/** Record one app open; Pro users get `PRO_DAILY_LIMIT` per rolling 24 hours. */
export async function takeUsage(
	access: Access
): Promise<{ allowed: boolean; used: number; limit: number; unlimited: boolean }> {
	const info = await usageOf(access);
	if (info.unlimited) return { ...info, allowed: true };
	if (info.used >= info.limit) return { ...info, allowed: false };
	await addUsage(access.uid, 'use', Date.now());
	return { ...info, used: info.used + 1, allowed: true };
}

/** Resolve the effective role for a request from the access cookie or Telegram identity. */
export function requestRole(request: Request, cookies: import('@sveltejs/kit').Cookies): Role {
	const access = readAccess(cookies);
	if (access) return access.plan;
	const session = readSession(cookies);
	if (session?.provider === 'telegram' && isAdmin(Number(session.sub))) return 'admin';
	const uid = verifyTelegram(request.headers.get('x-telegram-init-data') ?? '');
	return uid !== null && isAdmin(uid) ? 'admin' : 'free';
}

/** Strict admin check: telemetry, user management and invite administration. */
export function isAdminRequest(
	request: Request,
	cookies: import('@sveltejs/kit').Cookies
): boolean {
	return canViewTelemetry(requestRole(request, cookies));
}

/** Brand tools and custom watermarks: admin, editor and Max. */
export function isBrandRequest(
	request: Request,
	cookies: import('@sveltejs/kit').Cookies
): boolean {
	return canUseBrandTools(requestRole(request, cookies));
}
