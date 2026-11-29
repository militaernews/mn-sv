// @ts-nocheck - migrated from the standalone Newsmix app.
/** Plan gate shared with mn-sv: admin session or a signed Pro/Max pass. */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const ACCESS_COOKIE = 'mn-access';
export type Plan = 'free' | 'pro' | 'max' | 'admin';
export interface Access {
	uid: number;
	plan: Plan;
	exp: number;
}

export function verifyAccess(token: string | undefined | null): Access | null {
	if (!token) return null;
	const secret = process.env.TELEGRAM_BOT_TOKEN ?? '';
	if (!secret) return null;
	const [payload, signature] = token.split('.');
	if (!payload || !signature) return null;
	const expected = Buffer.from(createHmac('sha256', secret).update(payload).digest('base64url'));
	const actual = Buffer.from(signature);
	if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
	try {
		const access = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Access;
		if (access.exp <= Date.now() || !['pro', 'max', 'admin'].includes(access.plan)) return null;
		return access;
	} catch {
		return null;
	}
}

export function isAdminUid(uid: number | null | undefined): boolean {
	if (uid == null) return false;
	if (process.env.MOCK_MODE === 'true' && uid === 1) return true;
	return (process.env.ADMIN_TELEGRAM_IDS ?? '')
		.split(',')
		.map((value) => Number(value.trim()))
		.filter(Number.isFinite)
		.includes(uid);
}
