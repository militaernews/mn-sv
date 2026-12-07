/**
 * One number per audience, built from a channel's public statistics.
 *
 * Advertisers care about how many people a post reaches and how they react;
 * OSINT readers care about how trustworthy and how central a channel is.
 * Every part is normalized to 0..1, missing figures are left out and the
 * weights renormalize over what is present, so no score is dragged to zero
 * just because one figure was never measured.
 */

export interface ScoreInput {
	/** Audience size, when a ranking row provides it. */
	subscribers?: number | null;
	/** Reach rate (ERR), 24-hour reach (ERR24) and interaction rate (ER), in percent. */
	err?: number | null;
	err24?: number | null;
	er?: number | null;
	/** Collected posts, as a proxy for activity. */
	posts?: number | null;
	/** Editorial reliability (1-5) and the automated factuality rating (1-5). */
	reliability?: number | null;
	factuality?: number | null;
	official?: boolean;
	/** Citations received and given, plus the distinct channels behind them. */
	cited?: number | null;
	citing?: number | null;
	citingChannels?: number | null;
	/** Distinct languages and topics the channel posts about. */
	languages?: number | null;
	topics?: number | null;
}

export interface ScorePart {
	key: string;
	/** Normalized 0..1. */
	value: number;
	/** Share of the final score this part carries. */
	weight: number;
	/** Points this part contributes, 0..100 in total across all parts. */
	points: number;
}

export interface AudienceScore {
	/** 0..100, rounded. */
	score: number;
	parts: ScorePart[];
}

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const num = (value: number | null | undefined): number | null =>
	typeof value === 'number' && Number.isFinite(value) ? value : null;

/** 0 at `floor`, 1 at `ceil`, logarithmic in between (audience sizes span decades). */
const logScale = (value: number, floor: number, ceil: number) =>
	clamp01(
		(Math.log10(Math.max(value, floor)) - Math.log10(floor)) /
			(Math.log10(ceil) - Math.log10(floor))
	);

/** Weighted mean of the parts that have a value, as 0..100. */
function combine(parts: { key: string; value: number; weight: number }[]): AudienceScore {
	const usable = parts.filter((part) => Number.isFinite(part.value));
	const total = usable.reduce((sum, part) => sum + part.weight, 0);
	if (!total) return { score: 0, parts: [] };
	const scored = usable.map((part) => ({
		...part,
		points: (part.value * part.weight * 100) / total
	}));
	return {
		score: Math.round(scored.reduce((sum, part) => sum + part.points, 0)),
		parts: scored
	};
}

/** How attractive a channel is for adverts: reach and reactions, not authority. */
export function advertiserScore(input: ScoreInput): AudienceScore {
	const subscribers = num(input.subscribers);
	const err = num(input.err);
	const err24 = num(input.err24);
	const er = num(input.er);
	const posts = num(input.posts);
	return combine([
		{
			key: 'audience',
			value: subscribers == null ? NaN : logScale(subscribers, 1_000, 1_000_000),
			weight: 0.3
		},
		{ key: 'reach', value: err == null ? NaN : clamp01(err / 60), weight: 0.25 },
		{ key: 'interaction', value: er == null ? NaN : clamp01(er / 10), weight: 0.2 },
		{ key: 'reach24', value: err24 == null ? NaN : clamp01(err24 / 40), weight: 0.1 },
		{ key: 'activity', value: posts == null ? NaN : logScale(posts, 10, 50_000), weight: 0.15 }
	]);
}

/** How useful a channel is for open-source research: trust and centrality. */
export function osintScore(input: ScoreInput): AudienceScore {
	const reliability = num(input.reliability);
	const factuality = num(input.factuality);
	const cited = num(input.cited);
	const citing = num(input.citing);
	const citingChannels = num(input.citingChannels);
	const languages = num(input.languages);
	const topics = num(input.topics);
	const posts = num(input.posts);
	return combine([
		{
			key: 'reliability',
			value: reliability == null ? NaN : clamp01((reliability - 1) / 4),
			weight: 0.25
		},
		{
			key: 'factuality',
			value: factuality == null ? NaN : clamp01((factuality - 1) / 4),
			weight: 0.2
		},
		{ key: 'cited', value: cited == null ? NaN : logScale(cited, 1, 1_000), weight: 0.15 },
		{
			key: 'centrality',
			value: citingChannels == null ? NaN : logScale(citingChannels, 1, 200),
			weight: 0.1
		},
		{ key: 'outgoing', value: citing == null ? NaN : logScale(citing, 1, 1_000), weight: 0.05 },
		{ key: 'official', value: input.official ? 1 : 0, weight: 0.1 },
		{ key: 'coverage', value: languages == null ? NaN : clamp01(languages / 5), weight: 0.05 },
		{ key: 'topics', value: topics == null ? NaN : clamp01(topics / 8), weight: 0.05 },
		{ key: 'activity', value: posts == null ? NaN : logScale(posts, 10, 50_000), weight: 0.05 }
	]);
}
