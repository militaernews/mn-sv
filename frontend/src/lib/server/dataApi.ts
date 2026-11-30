/** Calls the server-side data API. Only a URL is needed on Vercel - no DATABASE_URL. */
import { createHmac } from 'node:crypto';

function base(): string {
	return process.env.API_BASE_URL?.replace(/\/$/, '') || '';
}

function tokens(): string[] {
	// The hosted data API accepts a small allowlist of shared keys. Trying each
	// configured one keeps metrics alive if a single secret is rotated or stale.
	return [
		...new Set(
			[
				process.env.BACKEND_API_KEY,
				process.env.TELEGRAM_BOT_TOKEN,
				process.env.SESSION_SECRET
			].filter((value): value is string => Boolean(value))
		)
	];
}

async function call(path: string, init: RequestInit = {}) {
	if (!base()) throw new Error('API_BASE_URL is not configured');
	let lastError = new Error('No data API token is configured');
	for (const key of tokens()) {
		const response = await fetch(`${base()}${path}`, {
			...init,
			headers: {
				'content-type': 'application/json',
				authorization: `Bearer ${key}`,
				...(init.headers ?? {})
			}
		});
		if (response.ok) return response.json();
		lastError = new Error(`Data API error: ${response.status}`);
		if (response.status !== 401) break;
	}
	throw lastError;
}

export interface UsageRow {
	uid: number;
	used: number[];
	exported: number[];
}

export interface ReferralRow {
	referrer: number;
	invited: number;
	converted: boolean;
}

export async function getUsage(uid: number): Promise<UsageRow> {
	if (!base()) return { uid, used: [], exported: [] };
	const data = (await call(`/usage?uid=${uid}`)) as { usedAt?: number[] };
	return { uid, used: data.usedAt ?? [], exported: [] };
}

export async function addUsage(uid: number, kind: 'use' | 'export', at: number): Promise<void> {
	if (!base()) return;
	await call('/usage', {
		method: 'POST',
		body: JSON.stringify({ uid, at, kind })
	});
}

export async function getReferrals(referrer: number): Promise<ReferralRow[]> {
	if (!base()) return [];
	const data = (await call(`/referrals?uid=${referrer}`)) as {
		invited: number;
		converted: number;
	};
	return Array.from({ length: data.invited }, (_, index) => ({
		referrer,
		invited: index,
		converted: index < data.converted
	}));
}

export async function putReferral(row: ReferralRow): Promise<void> {
	if (!base()) return;
	const path = row.converted ? '/referral/convert' : '/referral/invite';
	await call(path, {
		method: 'POST',
		body: JSON.stringify({
			referrer: row.referrer,
			...(row.converted ? { buyer: row.invited } : { visitor: row.invited })
		})
	});
}

export interface EventInput {
	uid?: number;
	role?: string;
	kind: string;
	target?: string;
	detail?: Record<string, unknown>;
	at?: number;
}

/** Telemetry must never break a request: configuration errors are ignored. */
export async function recordEvent(input: EventInput): Promise<void> {
	if (!base()) return;
	try {
		await call('/event', { method: 'POST', body: JSON.stringify(input) });
	} catch {
		// Telemetry is best-effort by design.
	}
}

export interface ChannelStatSample {
	at: number;
	subscribers: number;
	err: number;
	err24: number;
}

export async function getChannelStats(username: string, hours = 24): Promise<ChannelStatSample[]> {
	if (!base()) return [];
	try {
		const data = (await call(
			`/channel-stats?username=${encodeURIComponent(username)}&hours=${hours}`
		)) as { samples: ChannelStatSample[] };
		return data.samples ?? [];
	} catch {
		return [];
	}
}

export async function recordChannelStats(sample: {
	username: string;
	subscribers: number;
	err: number;
	err24: number;
}): Promise<void> {
	if (!base()) return;
	await call('/channel-stats', { method: 'POST', body: JSON.stringify(sample) });
}

export interface PushSubscriptionRow {
	endpoint: string;
	p256dh: string;
	auth: string;
	plan?: string;
	userId?: string;
}

export async function getPushSubscriptions(userId: string): Promise<PushSubscriptionRow[]> {
	if (!base()) return [];
	try {
		const data = (await call(`/push?userId=${encodeURIComponent(userId)}`)) as {
			subscriptions: PushSubscriptionRow[];
		};
		return data.subscriptions ?? [];
	} catch {
		return [];
	}
}

export async function allPushSubscriptions(): Promise<PushSubscriptionRow[]> {
	if (!base()) return [];
	try {
		const data = (await call('/push/all')) as { subscriptions: PushSubscriptionRow[] };
		return data.subscriptions ?? [];
	} catch {
		return [];
	}
}

export async function savePushSubscription(
	userId: string,
	subscription: { endpoint: string; p256dh: string; auth: string },
	plan: string
): Promise<void> {
	if (!base()) return;
	await call('/push', {
		method: 'POST',
		body: JSON.stringify({ userId, ...subscription, plan })
	});
}

export async function deletePushSubscription(userId: string, endpoint: string): Promise<void> {
	if (!base()) return;
	await call('/push', {
		method: 'DELETE',
		body: JSON.stringify({ userId, endpoint })
	});
}

export async function getFavorites(userId: string): Promise<number[]> {
	if (!base()) return [];
	try {
		const data = (await call(`/favorites?userId=${encodeURIComponent(userId)}`)) as {
			ids: number[];
		};
		return data.ids ?? [];
	} catch {
		return [];
	}
}

export async function setFavorite(userId: string, channelId: number, add: boolean): Promise<void> {
	if (!base()) return;
	await call('/favorite', {
		method: add ? 'POST' : 'DELETE',
		body: JSON.stringify({ userId, channelId })
	});
}

export interface HealthData {
	dbBytes: number;
	dbPretty: string;
	postgresVersion: string;
	tables: [string, number][];
	connections: number;
	at: number;
	host: {
		cpuPercent: number | null;
		memory: { totalBytes: number; availableBytes: number; percent: number } | null;
		disk: { totalBytes: number; freeBytes: number; percent: number } | null;
		uptimeSeconds: number | null;
	};
}

/** Non-secret configuration flags, so the admin page can explain an outage. */
export function dataApiStatus(): { configured: boolean; tokenConfigured: boolean } {
	return { configured: Boolean(base()), tokenConfigured: tokens().length > 0 };
}

export async function getHealth(): Promise<HealthData | null> {
	if (!base()) return null;
	try {
		return (await call('/health')) as HealthData;
	} catch (err) {
		console.error('[health] data API unavailable:', err);
		return null;
	}
}

export interface Telemetry {
	total: number;
	uniqueUsers: number;
	series: { date: string; count: number }[];
	byKind: [string, number][];
	byRole: [string, number][];
	byTarget: [string, number][];
	recent: {
		at: number;
		uid: number;
		role: string;
		kind: string;
		target: string;
		detail: Record<string, unknown>;
	}[];
}

const emptyTelemetry = (days: number): Telemetry => ({
	total: 0,
	uniqueUsers: 0,
	series: Array.from({ length: days }, (_, index) => {
		const day = new Date(Date.now() - (days - 1 - index) * 86_400_000);
		return { date: day.toISOString().slice(0, 10), count: 0 };
	}),
	byKind: [],
	byRole: [],
	byTarget: [],
	recent: []
});

export async function readTelemetry(days = 14): Promise<Telemetry> {
	if (!base()) return emptyTelemetry(days);
	try {
		return (await call(`/telemetry?days=${days}`)) as Telemetry;
	} catch {
		return emptyTelemetry(days);
	}
}

/** Roles granted directly to an identity. Google uses email, Telegram its user id. */
export type IdentityRole = 'admin' | 'editor';
export interface IdentityRoleRow {
	subject: string;
	role: IdentityRole;
	grantedAt: number;
}

export function roleSubject(session: {
	provider: 'google' | 'telegram';
	sub: string;
	email?: string | null;
}): string {
	if (session.provider === 'google') {
		const email = session.email?.trim().toLowerCase();
		return email ? `email:${email}` : `google:${session.sub}`;
	}
	return `tg:${session.sub}`;
}

export async function getRole(subject: string): Promise<IdentityRole | null> {
	if (!base()) return null;
	// Network errors must not be mistaken for a revoked grant.
	const data = (await call(`/role?subject=${encodeURIComponent(subject.toLowerCase())}`)) as {
		role: IdentityRole | null;
	};
	return data.role === 'admin' || data.role === 'editor' ? data.role : null;
}

export async function listRoles(): Promise<IdentityRoleRow[]> {
	if (!base()) return [];
	try {
		const data = (await call('/roles')) as { roles: IdentityRoleRow[] };
		return data.roles ?? [];
	} catch {
		return [];
	}
}

export async function setRole(subject: string, role: IdentityRole | null): Promise<void> {
	await call('/role', {
		method: 'POST',
		body: JSON.stringify({ subject: subject.toLowerCase(), role: role ?? '' })
	});
}

export interface EditorInvite {
	code: string;
	telegramId: number;
	createdBy: number;
	createdAt: number;
	expiresAt: number;
	usedAt: number | null;
	revokedAt: number | null;
	username?: string | null;
	url?: string;
}

export async function createEditorInvite(
	code: string,
	telegramId: number,
	createdBy: number,
	days = 7,
	username?: string | null
): Promise<void> {
	await call('/editor-invite', {
		method: 'POST',
		body: JSON.stringify({ code, telegramId, createdBy, days, username })
	});
}

export async function getEditorInvite(code: string): Promise<EditorInvite | null> {
	if (!base()) return null;
	try {
		const data = (await call(`/editor-invite?code=${encodeURIComponent(code)}`)) as Omit<
			EditorInvite,
			'code'
		>;
		return { ...data, code };
	} catch {
		return null;
	}
}

export async function listEditorInvites(): Promise<EditorInvite[]> {
	if (!base()) return [];
	try {
		const data = (await call('/editor-invites')) as { invites: EditorInvite[] };
		return data.invites ?? [];
	} catch {
		return [];
	}
}

export async function redeemEditorInvite(code: string, telegramId: number): Promise<boolean> {
	try {
		await call('/editor-invite/redeem', {
			method: 'POST',
			body: JSON.stringify({ code, telegramId })
		});
		return true;
	} catch {
		return false;
	}
}

export interface GiftResult {
	kind: 'pro' | 'max' | 'reset';
	days: number;
}

export async function redeemGift(code: string, uid: string | number): Promise<GiftResult> {
	return (await call('/gift/redeem', {
		method: 'POST',
		body: JSON.stringify({ code, uid: String(uid) })
	})) as GiftResult;
}

export async function createGift(code: string, kind: GiftResult['kind'], days = 1): Promise<void> {
	await call('/gift/create', {
		method: 'POST',
		body: JSON.stringify({ code, kind, days })
	});
}

export async function resetUsage(uid: number): Promise<void> {
	await call('/usage/reset', { method: 'POST', body: JSON.stringify({ uid }) });
}

/** One-time reward for ten converted referrals. */
export async function claimReferralReward(uid: number): Promise<boolean> {
	const result = (await call('/reward/referral', {
		method: 'POST',
		body: JSON.stringify({ uid })
	})) as { granted: boolean };
	return result.granted;
}

export async function revokeEditorInvite(code: string): Promise<void> {
	await call('/editor-invite/revoke', {
		method: 'POST',
		body: JSON.stringify({ code })
	});
}
