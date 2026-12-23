/** Rules of the collector accounts page: filters, room for new sources, what is wrong with an
 *  account and what a move of sources leads to. Pure, the page turns the facts into words. */
import { change } from './usage.js';

export type Tone = 'ok' | 'warn' | 'bad' | undefined;

/** Source table filters as they appear in the page URL. */
export interface SourceFilters {
	q: string;
	/** An account's api id, `none` for unassigned sources, empty for all. */
	account: string;
	/** `1` active, `0` inactive, empty for both. */
	active: string;
	page: number;
}

export function sourceFilters(params: URLSearchParams): SourceFilters {
	const account = (params.get('account') ?? '').trim();
	const active = params.get('active') ?? '';
	const page = Number(params.get('page') ?? 0);
	return {
		q: (params.get('q') ?? '').trim().slice(0, 100),
		account: account === 'none' || /^\d{1,15}$/.test(account) ? account : '',
		active: active === '1' || active === '0' ? active : '',
		page: Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 0
	};
}

/** Link to another page of the source table, keeping the filters. */
export function sourcesHref(filters: SourceFilters, page: number): string {
	const params = new URLSearchParams();
	if (filters.q) params.set('q', filters.q);
	if (filters.account) params.set('account', filters.account);
	if (filters.active) params.set('active', filters.active);
	if (page > 0) params.set('page', String(page));
	const query = params.toString();
	return `/admin/collectors${query ? `?${query}` : ''}#sources`;
}

/** Share of the join limit in use, 0 to 100, or null when either part is unknown. */
export function slotPercent(used: number | null, limit: number | null): number | null {
	if (used === null || limit === null || limit <= 0) return null;
	return Math.min(100, Math.round((used / limit) * 100));
}

/** From these shares of the join limit on an account is nearly full, or practically full. */
export const SLOTS_WARN = 85;
export const SLOTS_BAD = 95;

export function slotTone(percent: number | null): Tone {
	if (percent === null) return undefined;
	if (percent >= SLOTS_BAD) return 'bad';
	if (percent >= SLOTS_WARN) return 'warn';
	return 'ok';
}

const DAY_MS = 86_400_000;

/** Posts for each of the last `days` days up to `today` (YYYY-MM-DD, UTC); missing days are 0. */
export function fillDays(
	daily: { day: string; posts: number }[],
	today: string,
	days = 30
): { day: string; posts: number }[] {
	const counts = new Map(daily.map((row) => [row.day.slice(0, 10), row.posts]));
	const end = Date.parse(`${today}T00:00:00Z`);
	if (Number.isNaN(end)) return [];
	return Array.from({ length: days }, (_, index) => {
		const day = new Date(end - (days - 1 - index) * DAY_MS).toISOString().slice(0, 10);
		return { day, posts: counts.get(day) ?? 0 };
	});
}

/** Names from the collector's comma-separated sample of sources it has not joined. Private
 *  channels can share a name, so each stands there once. */
export function missingSample(sample: string | null | undefined): string[] {
	const names = (sample ?? '').split(',').map((name) => name.trim());
	return [...new Set(names.filter(Boolean))];
}

/** Run length in seconds, or null while it is still running. */
export function runSeconds(run: { startedAt: number; finishedAt: number | null }): number | null {
	return run.finishedAt === null ? null : Math.max(0, run.finishedAt - run.startedAt);
}

/** `1 h 05 min`, `4 min 12 s` or `9 s`. */
export function formatSeconds(seconds: number): string {
	const h = Math.floor(seconds / 3600);
	const min = Math.floor((seconds % 3600) / 60);
	const s = Math.floor(seconds % 60);
	if (h > 0) return `${h} h ${String(min).padStart(2, '0')} min`;
	if (min > 0) return `${min} min ${String(s).padStart(2, '0')} s`;
	return `${s} s`;
}

/** An account as far as these rules need to know it. */
export interface AccountFacts {
	apiId: number;
	name: string;
	assigned: number;
	slotsUsed: number | null;
	healthy: boolean;
	daily: { day: string; posts: number }[];
	status: {
		slotLimit: number | null;
		sourcesMissing: number | null;
		missingSample: string | null;
		lastError: string | null;
		/** Unix seconds. */
		updatedAt: number;
	} | null;
}

/** An account as its card shows it. */
export interface AccountRow extends AccountFacts {
	/** Of the assigned sources, those that are followed. */
	active: number;
	posts30d: number;
	status:
		| (NonNullable<AccountFacts['status']> & { username: string | null; premium: boolean | null })
		| null;
}

/** How the collector joins sources: with each report a few, and never into the last slots. */
export const SLOTS_KEPT = 10;
export const JOINS_PER_REPORT = 5;
export const REPORT_MINUTES = 15;

/** Join slots nobody uses, or null before the first report. */
export function freeSlots({ slotsUsed, status }: AccountFacts): number | null {
	if (slotsUsed === null || !status?.slotLimit) return null;
	return Math.max(0, status.slotLimit - slotsUsed);
}

/** How many sources the account can still join by itself. */
export function room(account: AccountFacts): number | null {
	const free = freeSlots(account);
	return free === null ? null : Math.max(0, free - SLOTS_KEPT);
}

/** Accounts for new sources, the one with the most room first; those that report come before
 *  those that do not. */
export function byRoom<T extends AccountFacts>(accounts: readonly T[]): T[] {
	return [...accounts].sort(
		(a, b) => Number(b.healthy) - Number(a.healthy) || (room(b) ?? -1) - (room(a) ?? -1)
	);
}

/** Where new sources fit best: an account that reports and has the most room. */
export function bestTarget<T extends AccountFacts>(
	accounts: readonly T[],
	except?: number
): T | undefined {
	return byRoom(accounts).find(
		(account) => account.apiId !== except && account.healthy && (room(account) ?? 0) > 0
	);
}

/** Seconds Telegram makes an account wait, read from the error the collector noted. */
export function waitSeconds(error: string | null | undefined): number | null {
	// "flood wait 30s while joining", or Telegram's own "FLOOD_WAIT caused by … (value: 30)".
	const found = /flood[ _]?wait(?:\D{0,3}|.*?\bvalue:\s*)(\d{1,7})/i.exec(error ?? '');
	return found ? Number(found[1]) : null;
}

/** The channel an error is about, without its @. */
export function errorName(error: string): string | null {
	return /@(\w{4,32})/.exec(error)?.[1] ?? null;
}

/** The last day with posts when at least one whole day since then had none; `today` is not over
 *  and does not count. Null while posts come in, or when there never were any. */
export function quietSince(daily: { day: string; posts: number }[], today: string): string | null {
	const last = daily
		.filter(({ posts }) => posts > 0)
		.map(({ day }) => day.slice(0, 10))
		.sort()
		.at(-1);
	if (!last) return null;
	return Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`) > DAY_MS ? last : null;
}

/** Something about an account that somebody should know, with `tone` as its weight. */
export type AccountNote = { tone: 'bad' | 'warn' | undefined } & (
	| { kind: 'silent'; postsToday: boolean; sources: number }
	| { kind: 'never'; sources: number }
	| { kind: 'quiet'; since: string }
	| { kind: 'full' }
	| { kind: 'missing'; count: number; names: string[] }
	| { kind: 'wait'; seconds: number; text: string }
	| { kind: 'error'; text: string; name: string | null }
);

export function accountNotes(account: AccountFacts, today: string): AccountNote[] {
	const { status, healthy, assigned } = account;
	// Without sources it has nothing to do yet, so nothing is wrong.
	if (!status) return [{ kind: 'never', tone: assigned ? 'warn' : undefined, sources: assigned }];
	const notes: AccountNote[] = [];
	const since = quietSince(account.daily, today);
	if (!healthy) {
		const postsToday = account.daily.some(({ day, posts }) => day.startsWith(today) && posts > 0);
		notes.push({ kind: 'silent', tone: 'bad', postsToday, sources: assigned });
	}
	if (since) notes.push({ kind: 'quiet', tone: 'bad', since });
	const tone = slotTone(slotPercent(account.slotsUsed, status.slotLimit));
	if (tone === 'warn' || tone === 'bad') notes.push({ kind: 'full', tone });
	if (status.sourcesMissing)
		notes.push({
			kind: 'missing',
			tone: 'warn',
			count: status.sourcesMissing,
			names: missingSample(status.missingSample)
		});
	if (status.lastError) {
		const text = status.lastError;
		const seconds = waitSeconds(text);
		notes.push(
			seconds === null
				? { kind: 'error', tone: 'warn', text, name: errorName(text) }
				: { kind: 'wait', tone: 'warn', text, seconds }
		);
	}
	return notes;
}

/** Accounts with a problem first, the heaviest on top; one that is not in use yet goes last. */
export function byNeed<T extends AccountFacts>(accounts: readonly T[], today: string): T[] {
	const need = (account: T) => {
		const tones = accountNotes(account, today).map(({ tone }) => tone);
		if (tones.includes('bad')) return 0;
		if (tones.includes('warn')) return 1;
		return account.status ? 2 : 3;
	};
	return [...accounts].sort((a, b) => need(a) - need(b));
}

/** Posts of all accounts on an average day of the last week, and by how much percent that is
 *  more or less than in the week before. The running day does not count. */
export function postPace(
	accounts: readonly Pick<AccountFacts, 'daily'>[],
	today: string
): { perDay: number; change: number | null } {
	const days = accounts.map(({ daily }) => fillDays(daily, today, 15).slice(0, 14));
	const sum = (from: number, to: number) =>
		days.reduce(
			(all, list) => all + list.slice(from, to).reduce((own, { posts }) => own + posts, 0),
			0
		);
	const [before, week] = [sum(0, 7), sum(7, 14)];
	return { perDay: week / 7, change: change(week, before) };
}

/** A source as far as a move needs to know it. */
export interface SourceFacts {
	channelId: number;
	username: string | null;
	apiId: number | null;
	active: boolean;
}

/** A source as the list shows it. */
export interface SourceRow extends SourceFacts {
	channelName: string;
	displayName: string | null;
	subscribers: number | null;
	postsPerDay: number | null;
	/** When the daily crawl read it last, in Unix seconds. */
	crawledAt: number | null;
	/** Its account named it among those it has not joined. */
	missing: boolean;
}

export interface SourcePage {
	sources: SourceRow[];
	total: number;
	page: number;
	pageSize: number;
}

export interface MovePlan {
	/** Sources that get another account by this. */
	moving: number;
	/** Active ones without a public name: the collector cannot join those by itself. */
	byHand: number;
	/** Those the account has no room for. */
	tooMany: number;
	/** Slots in use now and once it has joined; the most it can be, because a channel it is
	 *  already in takes no new one. Null before its first report. */
	slots: { before: number; after: number; limit: number } | null;
	/** Minutes until it has joined the last one, 0 when there is nothing to join. */
	minutes: number;
}

/** What comes of giving `sources` to `target`. */
export function movePlan(sources: readonly SourceFacts[], target: AccountFacts): MovePlan {
	const moving = sources.filter(({ apiId }) => apiId !== target.apiId);
	const active = moving.filter((source) => source.active);
	const named = active.filter(({ username }) => username).length;
	const left = room(target);
	const joined = left === null ? named : Math.min(named, left);
	return {
		moving: moving.length,
		byHand: active.length - named,
		tooMany: named - joined,
		slots:
			left === null
				? null
				: {
						before: target.slotsUsed!,
						after: target.slotsUsed! + joined,
						limit: target.status!.slotLimit!
					},
		minutes: Math.ceil(joined / JOINS_PER_REPORT) * REPORT_MINUTES
	};
}

/** The moves that put sources back where they were. Null when one of them had no account,
 *  because that state cannot be set again. */
export function wayBack(
	sources: readonly SourceFacts[],
	target: number
): { apiId: number; channelIds: number[] }[] | null {
	const back = new Map<number, number[]>();
	for (const { channelId, apiId } of sources) {
		if (apiId === null) return null;
		if (apiId === target) continue;
		back.set(apiId, [...(back.get(apiId) ?? []), channelId]);
	}
	return [...back].map(([apiId, channelIds]) => ({ apiId, channelIds }));
}

/** The ids from one row to another in the order of the list, for a click with Shift. */
export function between(ids: readonly number[], from: number, to: number): number[] {
	const [a, b] = [ids.indexOf(from), ids.indexOf(to)];
	if (a < 0 || b < 0) return [to];
	return ids.slice(Math.min(a, b), Math.max(a, b) + 1);
}

export interface RunFacts {
	startedAt: number;
	finishedAt: number | null;
	done: number | null;
	failed: number | null;
}

/** A run as the list shows it. */
export interface RunRow extends RunFacts {
	kind: string;
	/** Sources it found that were not known before. */
	added: number | null;
}

/** From this share of failed sources on a run needs a look. */
export const RUN_BAD = 0.1;

/** Share of the sources a run could not read, 0 to 1; null when it was not counted. */
export function failedShare({ done, failed }: RunFacts): number | null {
	const total = (done ?? 0) + (failed ?? 0);
	return failed === null || total === 0 ? null : failed / total;
}

/** The crawl runs every day: with no start in 26 hours one was left out. */
export const runIsLate = (latest: RunFacts, now: number) => now - latest.startedAt > 26 * 3600;
