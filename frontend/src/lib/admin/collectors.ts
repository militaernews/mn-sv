/** Pure helpers for the collector accounts page: filters, slot meters and sparklines. */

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

/** SVG polyline points for a sparkline of `values` in a `width` × `height` box. */
export function sparkline(values: number[], width = 120, height = 28): string {
	if (values.length === 0) return '';
	const max = Math.max(1, ...values);
	const step = values.length > 1 ? width / (values.length - 1) : 0;
	return values
		.map((value, index) => {
			const x = Math.round(index * step * 10) / 10;
			const y = Math.round((height - (value / max) * (height - 2) - 1) * 10) / 10;
			return `${x},${y}`;
		})
		.join(' ');
}

/** Names from the collector's comma-separated sample of sources it has not joined. */
export function missingSample(sample: string | null | undefined): string[] {
	return (sample ?? '')
		.split(',')
		.map((name) => name.trim())
		.filter(Boolean);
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
