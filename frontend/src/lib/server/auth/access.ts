/** Signed access pass and the 24-hour Pro usage quota for the paid apps.
 *
 * The pass (`mn-access`) caches a viewer's plan or granted role. Its format is
 * `base64url(json).signature`; only `uid`, `plan` and `exp` are required, so
 * passes issued before the optional fields existed still verify. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';

import { addUsage, getUsage } from '../data/dataApi.js';
import { isRole, rightsFor, type Role } from '#lib/rights.js';

export const ACCESS_COOKIE = 'mn-access';
export type Plan = Role;
export type PaidPlan = Exclude<Role, 'free'>;

export interface Access {
	uid: number;
	plan: PaidPlan;
	exp: number;
	/** `role` when the plan comes from the role store and must be re-checked. */
	src?: 'role';
	/** When the role store last confirmed the plan (ms since epoch). */
	chk?: number;
	/** The pass a role grant replaced, restored if the role is revoked. */
	base?: { plan: PaidPlan; exp: number };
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

const isPaid = (plan: unknown): plan is PaidPlan => isRole(plan) && plan !== 'free';

function parseAccess(value: unknown, now: number): Access | null {
	if (!value || typeof value !== 'object') return null;
	const raw = value as Record<string, unknown>;
	if (typeof raw.uid !== 'number' || !Number.isFinite(raw.uid)) return null;
	if (typeof raw.exp !== 'number' || !Number.isFinite(raw.exp) || raw.exp <= now) return null;
	if (!isPaid(raw.plan)) return null;
	const access: Access = { uid: raw.uid, plan: raw.plan, exp: raw.exp };
	if (raw.src === 'role') access.src = 'role';
	if (typeof raw.chk === 'number' && Number.isFinite(raw.chk)) access.chk = raw.chk;
	const base = raw.base as Record<string, unknown> | undefined;
	if (base && isPaid(base.plan) && typeof base.exp === 'number' && Number.isFinite(base.exp)) {
		access.base = { plan: base.plan, exp: base.exp };
	}
	return access;
}

export function verifyAccess(token: string | undefined | null, now = Date.now()): Access | null {
	if (!token) return null;
	const [payload, signature] = token.split('.');
	if (!payload || !signature || !secret()) return null;
	const expected = Buffer.from(sign(payload));
	const actual = Buffer.from(signature);
	if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
	try {
		return parseAccess(JSON.parse(Buffer.from(payload, 'base64url').toString()), now);
	} catch {
		return null;
	}
}

export function readAccess(cookies: Cookies): Access | null {
	return verifyAccess(cookies.get(ACCESS_COOKIE));
}

/** Read the pass and report whether a present cookie is expired or tampered with.
 * Without a signing secret nothing can be judged, so nothing counts as stale. */
export function readAccessCookie(cookies: Cookies): { access: Access | null; stale: boolean } {
	const token = cookies.get(ACCESS_COOKIE);
	const access = verifyAccess(token);
	return { access, stale: Boolean(token && !access && secret()) };
}

/** Stable positive numeric uid for an account: Telegram uses its numeric user
 * id, every other provider a hash of provider and subject. Passes, usage,
 * referrals and telemetry all key on this id. */
export function accountUid(session: { provider: string; sub: string }): number {
	if (session.provider === 'telegram' && /^\d+$/.test(session.sub)) {
		const id = Number(session.sub);
		if (Number.isSafeInteger(id) && id > 0) return id;
	}
	const id = createHash('sha256')
		.update(`${session.provider}:${session.sub}`)
		.digest()
		.readUInt32BE(0);
	return id > 0 ? id : 1;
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

export function clearAccess(cookies: Cookies): void {
	cookies.delete(ACCESS_COOKIE, { path: '/' });
}

export async function usageOf(access: { uid: number; plan: string }) {
	if (rightsFor(access.plan).has('unlimited')) {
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

/** Record one metered app open for an account. Callers check `usageOf` first
 * (the hook needs the answer before rendering a page). */
export async function recordUsage(access: Pick<Access, 'uid'>): Promise<void> {
	await addUsage(access.uid, 'use', Date.now());
}

/** Record one app open; Pro users get `PRO_DAILY_LIMIT` per rolling 24 hours. */
export async function takeUsage(
	access: Pick<Access, 'uid' | 'plan'>
): Promise<{ allowed: boolean; used: number; limit: number; unlimited: boolean }> {
	const info = await usageOf(access);
	if (info.unlimited) return { ...info, allowed: true };
	if (info.used >= info.limit) return { ...info, allowed: false };
	await recordUsage(access);
	return { ...info, used: info.used + 1, allowed: true };
}

/** The plan behind a request's signed pass; `free` without one. */
export function requestRole(_request: Request, cookies: Cookies): Role {
	return readAccess(cookies)?.plan ?? 'free';
}
