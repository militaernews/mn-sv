/** Questions to answer by gut feeling first; the papers measured the answers. Every value stands
 *  in the text of the finding it belongs to. */
export type EstimateId = 'reach' | 'voices' | 'speed' | 'exclaim' | 'quotes' | 'search';

export interface Estimate {
	id: EstimateId;
	paper: string;
	/** Title of the finding that carries the answer. */
	finding: string;
	/** The measured value, and how the finding writes it. */
	value: number;
	written: string;
	unit: 'percent' | 'hours';
	max: number;
}

export const ESTIMATES: readonly Estimate[] = [
	{
		id: 'reach',
		paper: 'audience',
		finding: 'A subscriber is not a reader',
		value: 9.6,
		written: '9.6% of the subscriber count within 24 hours',
		unit: 'percent',
		max: 100
	},
	{
		id: 'voices',
		paper: 'audience',
		finding: 'The shares are steeper than 90/9/1',
		value: 62.8,
		written: '(22 people) wrote 62.8% of all messages',
		unit: 'percent',
		max: 100
	},
	{
		id: 'speed',
		paper: 'fakenews',
		finding: 'Verbatim copies travel in hours, never across languages',
		value: 4.2,
		written: 'the median time from first to last copy is 4.2 hours',
		unit: 'hours',
		max: 48
	},
	{
		id: 'exclaim',
		paper: 'framing',
		finding: 'A monotone change of register',
		value: 82.2,
		written: '2.2% of German posts carried an exclamation mark in 2022 and 82.2% in 2025',
		unit: 'percent',
		max: 100
	},
	{
		id: 'quotes',
		paper: 'framing',
		finding: 'Five precisions, one coder',
		value: 43,
		written: 'quotation 21/49 (43%',
		unit: 'percent',
		max: 100
	},
	{
		id: 'search',
		paper: 'retrieval',
		finding: 'BM25 pulls ahead as the query degrades',
		value: 97,
		written: 'at 50% keywords the numbers are 0.970',
		unit: 'percent',
		max: 100
	}
];

/** How far the estimate is from the measured value: a factor when it is telling, else the gap. */
export function compareEstimate(
	guess: number,
	value: number
): { kind: 'close' } | { kind: 'high' | 'low'; times: number } {
	if (Math.abs(guess - value) <= Math.max(1, value * 0.15)) return { kind: 'close' };
	return guess > value
		? { kind: 'high', times: guess / value }
		: { kind: 'low', times: guess > 0 ? value / guess : Infinity };
}
