/** The passes and gift codes of one person as a list and as a line in time. */

export interface Pass {
	at: number;
	source: 'gift' | 'purchase' | 'reward';
	plan: string;
	days: number;
	/** The code of a gift, empty for the others. */
	ref: string;
	from: number;
	until: number;
}
export interface Gift {
	code: string;
	kind: string;
	days: number;
	redeemedAt: number | null;
	until: number | null;
	status: 'active' | 'merged' | 'ended' | 'reset';
}

export interface ActivePass {
	plan: string;
	until: number;
	/** `stored`: only the end is known, from the pass kept for the Telegram account. */
	source: Pass['source'] | 'stored';
}

export interface Benefit {
	key: string;
	source: ActivePass['source'];
	/** The code of a gift. */
	code: string | null;
	kind: string;
	days: number | null;
	at: number | null;
	until: number | null;
	status: Gift['status'];
}

/** Gift codes, purchases and rewards in one list, the newest first. */
export function benefits(
	passes: readonly Pass[],
	gifts: readonly Gift[],
	active: ActivePass | null,
	now: number
): Benefit[] {
	// A later pass takes over from the one before, so only the latest of its kind can still count.
	const latest = Math.max(
		...passes.filter(({ source }) => source === active?.source).map(({ at }) => at)
	);
	const rows: Benefit[] = [
		...passes
			.filter(({ source }) => source !== 'gift')
			.map(({ source, at, plan, days, until }): Benefit => {
				const counts = source === active?.source && at === latest;
				return {
					key: `${source}-${at}`,
					source,
					code: null,
					kind: plan,
					days,
					at,
					until,
					status: until <= now ? 'ended' : counts ? 'active' : 'merged'
				};
			}),
		...gifts.map(({ code, kind, days, redeemedAt, until, status }): Benefit => {
			return {
				key: `gift-${code}`,
				source: 'gift',
				code,
				kind,
				days,
				at: redeemedAt,
				until,
				status
			};
		})
	].sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
	if (active?.source !== 'stored') return rows;
	const { plan, until } = active;
	return [
		{
			key: 'stored',
			source: 'stored',
			code: null,
			kind: plan,
			days: null,
			at: null,
			until,
			status: 'active'
		},
		...rows
	];
}

export interface Span {
	plan: string;
	from: number;
	until: number;
	/** Where it starts and how long it is, as shares of the whole line. */
	left: number;
	width: number;
}

/** Which plan was in force when. A later pass takes over from the one before, so the spans
 *  never overlap; a gap is a time without a pass. */
export function passLine(passes: readonly Pass[], active: ActivePass | null, now: number) {
	const sorted = [
		...passes,
		// The start of a stored pass is not known: draw what is still to come.
		...(active?.source === 'stored' ? [{ ...active, from: now }] : [])
	].sort((a, b) => a.from - b.from);
	if (!sorted.length) return null;
	const start = sorted[0].from;
	const end = Math.max(now, ...sorted.map(({ until }) => until));
	const share = (at: number) => (at - start) / Math.max(1, end - start);
	const spans = sorted.flatMap(({ plan, from, until }, index): Span[] => {
		const to = Math.min(until, sorted[index + 1]?.from ?? Infinity);
		return to > from
			? [{ plan, from, until: to, left: share(from), width: share(to) - share(from) }]
			: [];
	});
	return { start, end, now: share(now), spans };
}
