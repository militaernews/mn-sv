/** What needs somebody's attention, worked out from the sections the overview loads.
 *
 * Pure: it returns facts and numbers, the page turns them into sentences. The most severe
 * come first, and a section that could not be read is a finding of its own, because "all
 * clear" may only be said about things that were checked. */
import { giftRemaining, giftStatus, type GiftLike } from './gifts.js';
import { SLOTS_BAD, SLOTS_WARN, slotPercent } from './collectors.js';
import type { Section } from './section.js';

export type Severity = 'bad' | 'warn' | 'info';

export type Finding =
	| { kind: 'config'; missing: 'address' | 'key' }
	| { kind: 'unread'; area: Area }
	| { kind: 'service'; name: string; status: number | null }
	| { kind: 'load'; part: 'cpu' | 'memory' | 'disk'; percent: number; freeBytes: number | null }
	| { kind: 'silent'; name: string; since: number | null }
	| { kind: 'slots'; name: string; left: number; limit: number }
	| { kind: 'collectorError'; name: string; text: string }
	| { kind: 'notJoined'; name: string; count: number }
	| { kind: 'unassigned'; count: number }
	| { kind: 'crawl'; failed: number; total: number; at: number }
	| { kind: 'errors'; count: number; last: number }
	| { kind: 'inviteEnds'; name: string; at: number }
	| { kind: 'giftEnds'; code: string; at: number }
	| { kind: 'giftRunsOut'; code: string; left: number };

export type Area = 'services' | 'server' | 'collectors' | 'invites' | 'gifts';
export type Attention = Finding & { severity: Severity; href: string };

export interface AttentionInput {
	now: number;
	config: { configured: boolean; tokenConfigured: boolean };
	services: Section<{ name: string; ok: boolean; status: number | null }[]>;
	server: Section<{
		cpuPercent: number | null;
		memoryPercent: number | null;
		memoryFree: number | null;
		diskPercent: number | null;
		diskFree: number | null;
	}>;
	collectors: Section<{
		accounts: {
			name: string;
			healthy: boolean;
			slotsUsed: number | null;
			slotLimit: number | null;
			/** Milliseconds, null when the account never reported. */
			reportedAt: number | null;
			lastError: string | null;
			notJoined: number;
		}[];
		unassigned: number;
		lastRun: { failed: number; done: number; at: number } | null;
	}>;
	/** Open editor invites, times in milliseconds. */
	invites: Section<{ name: string; expiresAt: number }[]>;
	gifts: Section<(GiftLike & { code: string })[]>;
	/** Times of the errors this server instance logged. */
	errors: number[];
}

/** From these shares on the server's load is worth a warning, or an alarm. */
export const LOAD_WARN = 75;
export const LOAD_BAD = 90;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ORDER: Record<Severity, number> = { bad: 0, warn: 1, info: 2 };

export function attention(input: AttentionInput): Attention[] {
	const { now } = input;
	const found: Attention[] = [];
	const add = (severity: Severity, href: string, finding: Finding) =>
		found.push({ ...finding, severity, href });
	const health = '/admin/health';
	const collectors = '/admin/collectors';

	// Without an address or a key nothing else can work: one finding says it for all.
	if (!input.config.configured) add('bad', health, { kind: 'config', missing: 'address' });
	else if (!input.config.tokenConfigured) add('bad', health, { kind: 'config', missing: 'key' });
	const reachable = input.config.configured && input.config.tokenConfigured;
	const unread = (area: Area, href: string) => {
		if (reachable) add('warn', href, { kind: 'unread', area });
	};

	if (!input.services.ok) unread('services', health);
	else
		for (const { name, ok, status } of input.services.data)
			if (!ok) add('bad', `${health}#services`, { kind: 'service', name, status });

	if (!input.server.ok) unread('server', health);
	else {
		const { cpuPercent, memoryPercent, memoryFree, diskPercent, diskFree } = input.server.data;
		const parts = [
			['cpu', cpuPercent, null],
			['memory', memoryPercent, memoryFree],
			['disk', diskPercent, diskFree]
		] as const;
		for (const [part, percent, freeBytes] of parts)
			if (percent !== null && percent >= LOAD_WARN)
				add(percent >= LOAD_BAD ? 'bad' : 'warn', `${health}#server`, {
					kind: 'load',
					part,
					percent,
					freeBytes
				});
	}

	if (!input.collectors.ok) unread('collectors', collectors);
	else {
		const { accounts, unassigned, lastRun } = input.collectors.data;
		for (const account of accounts) {
			const { name, slotsUsed, slotLimit } = account;
			if (!account.healthy)
				// One that reported before has stopped; one that never did may still be set up.
				add(account.reportedAt === null ? 'warn' : 'bad', collectors, {
					kind: 'silent',
					name,
					since: account.reportedAt
				});
			const percent = slotPercent(slotsUsed, slotLimit);
			if (percent !== null && percent >= SLOTS_WARN)
				add(percent >= SLOTS_BAD ? 'bad' : 'warn', collectors, {
					kind: 'slots',
					name,
					left: Math.max(0, slotLimit! - slotsUsed!),
					limit: slotLimit!
				});
			if (account.lastError)
				add('warn', collectors, { kind: 'collectorError', name, text: account.lastError });
			if (account.notJoined > 0)
				add('warn', collectors, { kind: 'notJoined', name, count: account.notJoined });
		}
		if (unassigned > 0)
			add('warn', `${collectors}?account=none#sources`, { kind: 'unassigned', count: unassigned });
		if (lastRun) {
			const total = lastRun.done + lastRun.failed;
			if (total > 0 && lastRun.failed / total >= 0.1)
				add('warn', `${collectors}#runs`, {
					kind: 'crawl',
					failed: lastRun.failed,
					total,
					at: lastRun.at
				});
		}
	}

	const lately = input.errors.filter((at) => now - at < DAY);
	if (lately.length)
		add('warn', `${health}#errors`, {
			kind: 'errors',
			count: lately.length,
			last: Math.max(...lately)
		});

	if (!input.invites.ok) unread('invites', '/admin/access');
	else
		for (const { name, expiresAt } of input.invites.data)
			if (expiresAt > now && expiresAt - now < 2 * DAY)
				add('info', '/admin/access#invites', { kind: 'inviteEnds', name, at: expiresAt });

	if (!input.gifts.ok) unread('gifts', '/admin/gifts');
	else
		for (const gift of input.gifts.data) {
			if (giftStatus(gift, now) !== 'active') continue;
			const href = `/admin/gifts/${encodeURIComponent(gift.code)}`;
			const left = giftRemaining(gift);
			if (gift.validUntil !== null && gift.validUntil - now < 3 * DAY)
				add('info', href, { kind: 'giftEnds', code: gift.code, at: gift.validUntil });
			// A code for one or two people is meant to run out.
			else if (left !== null && gift.maxUses >= 10 && left / gift.maxUses <= 0.1)
				add('info', href, { kind: 'giftRunsOut', code: gift.code, left });
		}

	// Sorting is stable: within one severity the order above stays.
	return found.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}
