/** Typed data-API endpoints. All transport concerns live in the shared backend client. */
import {
	BackendError,
	backendConfigured,
	backendFetch,
	backendJson,
	backendTokenConfigured
} from '../core/backend.js';
import { cached, invalidate } from '../core/cache.js';
import { isAiProvider, type AiKeySummary, type AiProvider } from '../../ai/providers.js';
import {
	DEFAULT_CHART_WATERMARK,
	normalizeChartWatermark,
	type ChartWatermark
} from '../../brandWatermark.js';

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

/** Usage timestamps arrive in unix seconds from the data API; the site works in milliseconds. */
export function normalizeUsageAt(at: number): number {
	return at > 0 && at < 100_000_000_000 ? at * 1000 : at;
}

export async function getUsage(uid: number): Promise<UsageRow> {
	if (!backendConfigured()) return { uid, used: [], exported: [] };
	const data = (await backendJson('/usage', { query: { uid } })) as { usedAt?: number[] };
	const used = Array.isArray(data.usedAt) ? data.usedAt.map(normalizeUsageAt) : [];
	return { uid, used, exported: [] };
}

export async function addUsage(uid: number, kind: 'use' | 'export', at: number): Promise<void> {
	if (!backendConfigured()) return;
	await backendJson('/usage', {
		method: 'POST',
		body: JSON.stringify({ uid, at, kind })
	});
}

export async function getReferrals(referrer: number): Promise<ReferralRow[]> {
	if (!backendConfigured()) return [];
	const data = (await backendJson('/referrals', { query: { uid: referrer } })) as {
		invited: number;
		converted: number;
	};
	return Array.from({ length: data.invited }, (_, index) => ({
		referrer,
		invited: index,
		converted: index < data.converted
	}));
}

export async function putReferral(referrer: number, visitor: number): Promise<void> {
	if (!backendConfigured()) return;
	await backendJson('/referral/invite', {
		method: 'POST',
		body: JSON.stringify({ referrer, visitor })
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
	if (!backendConfigured()) return;
	try {
		// Short timeout so a slow backend never piles up pending requests.
		await backendJson('/event', {
			method: 'POST',
			body: JSON.stringify(input),
			signal: AbortSignal.timeout(1_500)
		});
	} catch {
		// Telemetry is best-effort by design.
	}
}

/** Store the account's display identity for the admin overview: Telegram's
 * first name (mandatory there) and its optional username. */
export async function saveUserProfile(input: {
	uid: number;
	firstName: string;
	username?: string | null;
}): Promise<void> {
	if (!backendConfigured() || input.uid <= 0) return;
	await backendJson('/user/profile', {
		method: 'POST',
		body: JSON.stringify(input),
		signal: AbortSignal.timeout(2_500)
	});
}

export interface ChannelStatSample {
	at: number;
	subscribers: number;
	err: number;
	err24: number;
}

export async function getChannelStats(username: string, hours = 24): Promise<ChannelStatSample[]> {
	if (!backendConfigured()) return [];
	try {
		const data = (await backendJson('/channel-stats', {
			query: { username, hours }
		})) as { samples: ChannelStatSample[] };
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
	if (!backendConfigured()) return;
	await backendJson('/channel-stats', { method: 'POST', body: JSON.stringify(sample) });
}

export interface PushSubscriptionRow {
	endpoint: string;
	p256dh: string;
	auth: string;
	plan?: string;
	userId?: string;
}

export async function getPushSubscriptions(userId: string): Promise<PushSubscriptionRow[]> {
	if (!backendConfigured()) return [];
	try {
		const data = (await backendJson('/push', { query: { userId } })) as {
			subscriptions: PushSubscriptionRow[];
		};
		return data.subscriptions ?? [];
	} catch {
		return [];
	}
}

export async function allPushSubscriptions(): Promise<PushSubscriptionRow[]> {
	if (!backendConfigured()) return [];
	try {
		const data = (await backendJson('/push/all')) as { subscriptions: PushSubscriptionRow[] };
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
	if (!backendConfigured()) return;
	await backendJson('/push', {
		method: 'POST',
		body: JSON.stringify({ userId, ...subscription, plan })
	});
}

export async function deletePushSubscription(userId: string, endpoint: string): Promise<void> {
	if (!backendConfigured()) return;
	await backendJson('/push', {
		method: 'DELETE',
		body: JSON.stringify({ userId, endpoint })
	});
}

/** Keep a browser's stored subscription plan in step with the account's current plan. */
export async function syncPushPlan(userId: string, plan: string): Promise<void> {
	if (!backendConfigured() || !userId || !plan) return;
	await backendJson('/push/plan', {
		method: 'POST',
		body: JSON.stringify({ userId, plan })
	});
}

export function getFavorites(userId: string): Promise<number[]> {
	// Short cache: favourites change only when the viewer toggles one, which
	// setFavorite invalidates, so every Newsmix navigation need not ask again.
	return cached(`favorites:${userId}`, { ttlMs: 30_000 }, async () => {
		if (!backendConfigured()) return [];
		try {
			const data = (await backendJson('/favorites', { query: { userId } })) as {
				ids: number[];
			};
			return data.ids ?? [];
		} catch {
			return [];
		}
	});
}

export async function setFavorite(userId: string, channelId: number, add: boolean): Promise<void> {
	if (!backendConfigured()) return;
	await backendJson('/favorite', {
		method: add ? 'POST' : 'DELETE',
		body: JSON.stringify({ userId, channelId })
	});
	invalidate(`favorites:${userId}`);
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

export interface ServiceStatus {
	name: string;
	ok: boolean;
	status: number | null;
	ms: number;
}

/** Up/down and latency of every backend service, probed by the gateway.
 * Throws when the backend is not configured or does not answer. */
export async function getServiceStatus(): Promise<ServiceStatus[]> {
	const body = await backendJson<{ services: ServiceStatus[] }>('/gateway/status', {
		signal: AbortSignal.timeout(6_000)
	});
	return body.services ?? [];
}

/** Non-secret configuration flags, so the admin page can explain an outage. */
export function dataApiStatus(): { configured: boolean; tokenConfigured: boolean } {
	return { configured: backendConfigured(), tokenConfigured: backendTokenConfigured() };
}

/** Database and host metrics. Throws when the backend is not configured or does not answer. */
export async function getHealth(): Promise<HealthData> {
	return backendJson<HealthData>('/health', { signal: AbortSignal.timeout(6_000) });
}

/** Points stored per viz search collection, from the vector store. */
export async function getVizCollections(): Promise<{ name: string; points: number }[]> {
	const data = await backendJson<{ collections?: { name: string; points: number }[] }>(
		'/newsmix/collections',
		{ signal: AbortSignal.timeout(8_000) }
	);
	return data.collections ?? [];
}

export interface Telemetry {
	total: number;
	uniqueUsers: number;
	series: { date: string; count: number; users: number }[];
	byKind: [string, number][];
	byRole: [string, number][];
	byTarget: [string, number][];
	/** Busiest accounts of the window, with their current role. */
	byUid: { uid: number; role: string; count: number }[];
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
		return { date: day.toISOString().slice(0, 10), count: 0, users: 0 };
	}),
	byKind: [],
	byRole: [],
	byTarget: [],
	byUid: [],
	recent: []
});

/** A backend answer made complete: a data API from before a field existed must
 * not crash a page that reads it. Missing lists become empty, missing days zero. */
export function completeTelemetry(
	value: Partial<Telemetry> | null | undefined,
	days: number
): Telemetry {
	const empty = emptyTelemetry(days);
	if (!value || typeof value !== 'object') return empty;
	const list = <T>(items: T[] | undefined): T[] => (Array.isArray(items) ? items : []);
	const series = list(value.series);
	return {
		total: Number(value.total) || 0,
		uniqueUsers: Number(value.uniqueUsers) || 0,
		series: series.length ? series : empty.series,
		byKind: list(value.byKind),
		byRole: list(value.byRole),
		byTarget: list(value.byTarget),
		byUid: list(value.byUid),
		recent: list(value.recent)
	};
}

/** Strict read for the admin console: throws so the failing section can say why. */
export async function fetchTelemetry(days = 14): Promise<Telemetry> {
	const data = await backendJson<Partial<Telemetry>>('/telemetry', { query: { days } });
	return completeTelemetry(data, days);
}

/** Tolerant read: an empty window when the backend is missing or down. */
export async function readTelemetry(days = 14): Promise<Telemetry> {
	if (!backendConfigured()) return emptyTelemetry(days);
	try {
		return await fetchTelemetry(days);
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
	if (!backendConfigured()) return null;
	// Network errors must not be mistaken for a revoked grant: they throw, and the
	// cache keeps serving the last known role for up to an hour.
	const key = subject.toLowerCase();
	return cached(`role:${key}`, { ttlMs: 60_000, staleMs: 3_600_000 }, async () => {
		const data = (await backendJson('/role', {
			query: { subject: key },
			signal: AbortSignal.timeout(2_000)
		})) as { role: IdentityRole | null };
		return data.role === 'admin' || data.role === 'editor' ? data.role : null;
	});
}

/** All direct grants. Throws when the backend is not configured or does not answer. */
export async function listRoles(): Promise<IdentityRoleRow[]> {
	const data = await backendJson<{ roles?: IdentityRoleRow[] }>('/roles');
	return data.roles ?? [];
}

export async function setRole(subject: string, role: IdentityRole | null): Promise<void> {
	await backendJson('/role', {
		method: 'POST',
		body: JSON.stringify({ subject: subject.toLowerCase(), role: role ?? '' })
	});
	invalidate(`role:${subject.toLowerCase()}`);
}

/** A paid pass stored for an account uid, so it follows the person across devices. */
export interface StoredPass {
	plan: 'pro' | 'max';
	exp: number;
}

/** Passes end in unix milliseconds. Rows written by the bot in seconds still arrive here. */
export function normalizePassExp(exp: number): number {
	return exp > 0 && exp < 100_000_000_000 ? exp * 1000 : exp;
}

export async function getPass(uid: number): Promise<StoredPass | null> {
	if (!backendConfigured() || uid <= 0) return null;
	return cached(`pass:${uid}`, { ttlMs: 60_000, staleMs: 3_600_000 }, async () => {
		const response = await backendFetch('/pass', {
			query: { uid },
			signal: AbortSignal.timeout(2_000)
		});
		// A data API from before the pass store has no answer yet: no pass.
		if (response.status === 404) return null;
		if (!response.ok) throw new Error(`Data API GET /pass: ${response.status}`);
		const data = (await response.json()) as { pass?: { plan?: string; exp?: number } | null };
		const plan = data.pass?.plan;
		const exp = data.pass?.exp;
		return (plan === 'pro' || plan === 'max') && typeof exp === 'number'
			? { plan, exp: normalizePassExp(exp) }
			: null;
	});
}

export async function setPass(
	uid: number,
	plan: StoredPass['plan'],
	exp: number,
	source = 'stars'
): Promise<void> {
	if (!backendConfigured() || uid <= 0) return;
	await backendJson('/pass', {
		method: 'POST',
		body: JSON.stringify({ uid, plan, exp, source })
	});
	invalidate(`pass:${uid}`);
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
	await backendJson('/editor-invite', {
		method: 'POST',
		body: JSON.stringify({ code, telegramId, createdBy, days, username })
	});
}

/** The data API stores invite times in unix seconds; the site works in milliseconds. */
export function inviteFromApi<T extends Omit<EditorInvite, 'code'>>(invite: T): T {
	const ms = (value: number | null) => (value == null ? null : value * 1000);
	return {
		...invite,
		createdAt: invite.createdAt * 1000,
		expiresAt: invite.expiresAt * 1000,
		usedAt: ms(invite.usedAt),
		revokedAt: ms(invite.revokedAt)
	};
}

export async function getEditorInvite(code: string): Promise<EditorInvite | null> {
	if (!backendConfigured()) return null;
	try {
		const data = (await backendJson('/editor-invite', { query: { code } })) as Omit<
			EditorInvite,
			'code'
		>;
		return { ...inviteFromApi(data), code };
	} catch (err) {
		// Only a definite "not found" is a bad invite; an outage must not look like one.
		if (err instanceof BackendError && err.detail.status === 404) return null;
		throw err;
	}
}

/** All editor invites. Throws when the backend is not configured or does not answer. */
export async function listEditorInvites(): Promise<EditorInvite[]> {
	const data = await backendJson<{ invites?: EditorInvite[] }>('/editor-invites');
	return (data.invites ?? []).map(inviteFromApi);
}

export async function redeemEditorInvite(code: string, telegramId: number): Promise<boolean> {
	try {
		await backendJson('/editor-invite/redeem', {
			method: 'POST',
			body: JSON.stringify({ code, telegramId })
		});
		// The inviting page's viewer lookup may have cached "no role" seconds ago.
		invalidate(`role:tg:${telegramId}`);
		return true;
	} catch (err) {
		if (err instanceof BackendError && err.detail.status === 409) return false;
		throw err;
	}
}

export interface GiftResult {
	kind: 'pro' | 'max' | 'reset';
	days: number;
}

export interface AccountIds {
	/** The session subject: `tg:<id>` or the Google email subject. */
	subject: string;
	/** The viewer id: the email or the Telegram id as text. */
	userId: string;
	/** The numeric Telegram id, 0 without one. */
	uid: number;
}

/** Deletes an account and ends its subscription. Irreversible. */
export async function deleteAccount(ids: AccountIds): Promise<void> {
	await backendJson('/account/delete', { method: 'POST', body: JSON.stringify(ids) });
}

/** Why a gift could not be redeemed, as the data API reports it. */
export type GiftUnavailable = 'unknown' | 'claimed' | 'exhausted' | 'expired' | 'not-started';

export class GiftUnavailableError extends Error {
	constructor(readonly reason: GiftUnavailable) {
		super(reason);
		this.name = 'GiftUnavailableError';
	}
}

const GIFT_UNAVAILABLE: GiftUnavailable[] = ['claimed', 'exhausted', 'expired', 'not-started'];

/** One gift definition: what it grants, how often and when. */
export interface GiftInput {
	code: string;
	kind: 'pro' | 'max' | 'reset';
	days: number;
	/** How many people may claim it; 0 = unlimited. */
	maxUses: number;
	/** Epoch ms, null for open. */
	validFrom: number | null;
	validUntil: number | null;
}

export interface GiftCode extends GiftInput {
	createdAt: number;
	uses: number;
	lastClaimAt: number | null;
}

export interface GiftClaim {
	uid: string;
	/** Account name from the latest login event, when the uid is numeric. */
	name: string | null;
	claimedAt: number;
}

/** Claims per UTC day, for the detail chart. */
export interface GiftDay {
	day: number;
	count: number;
}

export interface GiftDetail {
	gift: GiftCode;
	claims: GiftClaim[];
	daily: GiftDay[];
}

export async function redeemGift(code: string, uid: string | number): Promise<GiftResult> {
	const response = await backendFetch('/gift/redeem', {
		method: 'POST',
		body: JSON.stringify({ code, uid: String(uid) })
	});
	if (!response.ok) {
		const data = (await response.json().catch(() => ({}))) as { error?: string };
		const reason = GIFT_UNAVAILABLE.includes(data.error as GiftUnavailable)
			? (data.error as GiftUnavailable)
			: 'unknown';
		throw new GiftUnavailableError(reason);
	}
	return (await response.json()) as GiftResult;
}

export async function createGift(gift: GiftInput): Promise<void> {
	await backendJson('/gift/create', { method: 'POST', body: JSON.stringify(gift) });
}

export async function updateGift(gift: GiftInput): Promise<void> {
	await backendJson('/gift/update', { method: 'POST', body: JSON.stringify(gift) });
}

export async function listGifts(q = ''): Promise<GiftCode[]> {
	const data = (await backendJson('/gifts', { query: { q } })) as { gifts?: GiftCode[] };
	return data.gifts ?? [];
}

export async function getGiftDetail(code: string): Promise<GiftDetail> {
	return (await backendJson('/admin/gift', { query: { code } })) as GiftDetail;
}

export async function resetUsage(uid: number): Promise<void> {
	await backendJson('/usage/reset', { method: 'POST', body: JSON.stringify({ uid }) });
}

/** One-time reward for ten converted referrals. */
export async function claimReferralReward(uid: number): Promise<boolean> {
	const result = (await backendJson('/reward/referral', {
		method: 'POST',
		body: JSON.stringify({ uid })
	})) as { granted: boolean };
	return result.granted;
}

export async function revokeEditorInvite(code: string): Promise<void> {
	await backendJson('/editor-invite/revoke', {
		method: 'POST',
		body: JSON.stringify({ code })
	});
	// Which account lost an invite-derived role is not known here; drop cached roles.
	invalidate();
}

/** The encrypted key of one provider, for the server that calls the model. */
export interface AiKeyRow {
	key: string;
	hint: string;
	model: string;
}

export async function listAiKeys(subject: string): Promise<AiKeySummary[]> {
	if (!backendConfigured() || !subject) return [];
	const data = (await backendJson('/ai-keys', { query: { subject } })) as {
		keys?: AiKeySummary[];
	};
	return (data.keys ?? []).filter((row) => isAiProvider(row.provider));
}

export async function getAiKey(subject: string, provider: AiProvider): Promise<AiKeyRow | null> {
	if (!backendConfigured() || !subject) return null;
	const response = await backendFetch('/ai-key', { query: { subject, provider } });
	// A data API from before the key store has no answer yet: no key.
	if (response.status === 404) return null;
	if (!response.ok) throw new Error(`Data API GET /ai-key: ${response.status}`);
	const data = (await response.json()) as { key?: string; hint?: string; model?: string };
	if (!data.key) return null;
	return { key: data.key, hint: data.hint ?? '', model: data.model ?? '' };
}

export async function saveAiKey(input: {
	subject: string;
	provider: AiProvider;
	key: string;
	hint: string;
	model: string;
}): Promise<void> {
	await backendJson('/ai-keys', { method: 'POST', body: JSON.stringify(input) });
}

export async function deleteAiKey(subject: string, provider: AiProvider): Promise<void> {
	await backendJson('/ai-keys', { method: 'DELETE', query: { subject, provider } });
}

export async function markAiKeyUsed(subject: string, provider: AiProvider): Promise<void> {
	await backendJson('/ai-key/used', {
		method: 'POST',
		body: JSON.stringify({ subject, provider })
	});
}

/** fwd URL shortener. */
export interface FwdLink {
	id: number;
	author: string;
	target: string;
	title: string;
	createdAt: number;
}

export interface FwdStats {
	links: number;
	clicks: number;
	perDay: { day: string; clicks: number }[];
	top: { id: number; title: string; target: string; clicks: number }[];
	recent: { linkId: number; title: string; address: string; at: number }[];
}

const emptyStats = (): FwdStats => ({ links: 0, clicks: 0, perDay: [], top: [], recent: [] });

/** Throws when the backend cannot answer: an empty list would tell people their links are gone. */
export async function listFwdLinks(author?: string): Promise<FwdLink[]> {
	if (!backendConfigured()) return [];
	const data = (await backendJson('/fwd/links', { query: { author } })) as { links: FwdLink[] };
	return data.links ?? [];
}

export async function createFwdLink(
	author: string,
	target: string,
	title: string
): Promise<FwdLink> {
	return (await backendJson('/fwd/links', {
		method: 'POST',
		body: JSON.stringify({ author, target, title })
	})) as FwdLink;
}

export async function deleteFwdLink(id: number): Promise<void> {
	await backendJson(`/fwd/links/${id}`, { method: 'DELETE' });
}

/** Throws when the backend cannot answer, so nobody takes a failure for "no clicks". */
export async function getFwdStats(): Promise<FwdStats> {
	if (!backendConfigured()) return emptyStats();
	return (await backendJson('/fwd/stats')) as FwdStats;
}

const CHART_WATERMARK_KEY = 'chart_watermark';

/** The chart/geo watermark. Missing config or an unreachable backend give the default. */
export async function getChartWatermark(): Promise<ChartWatermark> {
	if (!backendConfigured()) return { ...DEFAULT_CHART_WATERMARK };
	try {
		return await cached(
			`setting:${CHART_WATERMARK_KEY}`,
			{ ttlMs: 60_000, staleMs: 86_400_000, swr: true },
			async () => {
				const data = (await backendJson('/setting', {
					query: { key: CHART_WATERMARK_KEY },
					signal: AbortSignal.timeout(1_500)
				})) as { value?: unknown };
				return data.value ? normalizeChartWatermark(data.value) : { ...DEFAULT_CHART_WATERMARK };
			}
		);
	} catch {
		return { ...DEFAULT_CHART_WATERMARK };
	}
}

/** Store the chart/geo watermark. Throws when the backend is missing or refuses the write. */
export async function setChartWatermark(value: ChartWatermark): Promise<ChartWatermark> {
	const normal = normalizeChartWatermark(value);
	await backendJson('/setting', {
		method: 'POST',
		body: JSON.stringify({ key: CHART_WATERMARK_KEY, value: normal })
	});
	invalidate(`setting:${CHART_WATERMARK_KEY}`);
	return normal;
}

/** Identity recorded with a user's latest login event. */
export interface UserLogin {
	subject?: string;
	name?: string;
	provider?: string;
}

export interface AdminUserRow {
	uid: number;
	firstAt: number;
	lastAt: number;
	events: number;
	role: string;
	login: UserLogin;
	/** Telegram first name (mandatory there), when known. */
	firstName: string;
	/** Telegram username without @, when the account has one. */
	username: string | null;
}

export interface AdminUserEvent {
	at: number;
	role: string;
	kind: string;
	target: string;
	detail: Record<string, unknown>;
}

export interface AdminUserDetail {
	uid: number;
	login: UserLogin;
	events: number;
	firstAt: number | null;
	lastAt: number | null;
	usage: {
		used24h: number;
		usedTotal: number;
		exported: number;
		usedAt: number[];
		lastUsedAt: number | null;
	};
	referrals: { invited: number; converted: number };
	rewards: { kind: string; grantedAt: number }[];
	gifts: { code: string; kind: string; days: number; redeemedAt: number | null }[];
	/** Telegram first name (mandatory there), when known. */
	firstName: string;
	/** Telegram username without @, when the account has one. */
	username: string | null;
	history: AdminUserEvent[];
}

/** Users seen in events, most recently active first. `q` searches uid, email, name, first name and username. */
export async function listAdminUsers(q = '', limit = 100): Promise<AdminUserRow[]> {
	const data = await backendJson<{ users?: AdminUserRow[] }>('/admin/users', {
		query: { q, limit: String(limit) }
	});
	return data.users ?? [];
}

export async function getAdminUser(uid: number): Promise<AdminUserDetail> {
	return backendJson<AdminUserDetail>('/admin/user', { query: { uid: String(uid) } });
}

/** What a collector account last reported (`mn_collector_status`). */
export interface CollectorStatus {
	userId: number | null;
	username: string | null;
	premium: boolean | null;
	channels: number | null;
	supergroups: number | null;
	groups: number | null;
	slotLimit: number | null;
	sourcesMissing: number | null;
	missingSample: string | null;
	lastError: string | null;
	/** Unix seconds. */
	updatedAt: number;
}

export interface CollectorAccount {
	apiId: number;
	name: string;
	/** Sources assigned to the account, and how many of them are active. */
	assigned: number;
	active: number;
	status: CollectorStatus | null;
	/** Channels plus supergroups, the dialogs that count against the join limit. */
	slotsUsed: number | null;
	healthy: boolean;
	daily: { day: string; posts: number }[];
	posts30d: number;
}

export interface CollectorRun {
	kind: string;
	/** Unix seconds. */
	startedAt: number;
	finishedAt: number | null;
	done: number | null;
	failed: number | null;
	added: number | null;
}

export interface CollectorOverview {
	accounts: CollectorAccount[];
	unassigned: number;
	runs: CollectorRun[];
	/** Which collector tables exist; missing ones mean the collector has not reported yet. */
	tables: { status: boolean; daily: boolean; runs: boolean; profiles: boolean };
	now: number;
}

export interface CollectorSource {
	channelId: number;
	channelName: string;
	displayName: string | null;
	username: string | null;
	apiId: number | null;
	active: boolean;
	destination: number | null;
	subscribers: number | null;
	postsPerDay: number | null;
	crawledAt: number | null;
	/** Listed in the account's sample of sources it has not joined. */
	missing: boolean;
}

export interface CollectorSourcePage {
	sources: CollectorSource[];
	total: number;
	page: number;
	pageSize: number;
}

export interface CollectorSourceQuery {
	/** An account's api id, `none` for unassigned sources, empty for all. */
	account?: string;
	q?: string;
	/** `1` active only, `0` inactive only, empty for both. */
	active?: string;
	page?: number;
}

/** Collector accounts with status, slots, source counts and posts, plus recent crawl runs. */
export async function getCollectorOverview(): Promise<CollectorOverview> {
	return backendJson<CollectorOverview>('/admin/collectors');
}

export async function listCollectorSources(
	query: CollectorSourceQuery = {}
): Promise<CollectorSourcePage> {
	return backendJson<CollectorSourcePage>('/admin/collectors/sources', {
		query: {
			api_id: query.account ?? '',
			q: query.q ?? '',
			active: query.active ?? '',
			page: String(query.page ?? 0)
		}
	});
}

/** Move sources to another collector account; it joins them on its next status run. */
export async function assignCollectorSources(
	channelIds: number[],
	apiId: number
): Promise<{ moved: number }> {
	return backendJson<{ moved: number }>('/admin/collectors/assign', {
		method: 'POST',
		body: JSON.stringify({ channel_ids: channelIds, api_id: apiId })
	});
}
