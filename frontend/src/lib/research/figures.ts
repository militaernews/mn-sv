/** The data figures of the papers, to be read off on the page. Values and captions are the ones
 *  printed in the PDFs; `tests/frontend/research.test.ts` compares them with the sources the
 *  figures are typeset from. Diagrams without data stay in the PDF. */

export interface PaperFigure {
	/** As printed: 3 for "Figure 3". */
	n: number;
	title: string;
	/** Word for word. */
	caption: string;
	/** bars: one value per row; pairs: two values per row on one scale; lines: values over time. */
	kind: 'bars' | 'pairs' | 'lines';
	/** What the numbers are, for the axis and the table. */
	measure: string;
	unit?: '%';
	labels: string[];
	/** What a short label stands for, where the paper explains it elsewhere. */
	meaning?: string[];
	series: { name: string; values: number[] }[];
	/** Where the scale starts and ends, when it is not zero to the largest value. */
	scale?: [number, number];
}

const YEARS = ['2020', '2021', '2022', '2023', '2024', '2025', '2026'];
const TOPICS = ['Putin', 'Ukraine', 'USA', 'Trump', 'China', 'Germany', 'EU', 'Parties'];
const VARIANTS = ['full', 'opening', 'degraded', 'body', 'kw 50%'];
const VARIANT_MEANING = [
	'the whole text of the source post',
	'its first sentence',
	'the opening with every third word removed',
	'the second half of long posts',
	'the opening with half of its words'
];

export const PAPER_FIGURES: Record<string, PaperFigure[]> = {
	framing: [
		{
			n: 1,
			title: 'Stored posts per year',
			caption:
				'Stored posts per year. 2020 starts in August and 2026 stops on 15 December, so both edge years are partial.',
			kind: 'bars',
			measure: 'posts',
			labels: YEARS,
			series: [{ name: 'posts', values: [365, 1261, 2464, 3121, 5875, 6463, 6017] }]
		},
		{
			n: 2,
			title: 'Marker prevalence',
			caption: 'Marker prevalence in the 24,986 German posts, in percent.',
			kind: 'bars',
			measure: 'share of German posts',
			unit: '%',
			labels: [
				'emoji lead',
				'mention',
				'hashtag',
				'banner',
				'exclamation',
				'quotation',
				'attribution',
				'hedge',
				'other CTA',
				'attack'
			],
			series: [
				{
					name: 'share of posts',
					values: [93.6, 82.6, 81.9, 77.6, 43.0, 32.2, 23.2, 18.4, 2.8, 0.6]
				}
			],
			scale: [0, 100]
		},
		{
			n: 3,
			title: 'The register per year',
			caption:
				'The register per year. Mentions and hashtags fall, exclamations and hedges rise. 2020 and 2026 are partial years.',
			kind: 'lines',
			measure: 'share of German posts',
			unit: '%',
			labels: YEARS,
			series: [
				{ name: 'exclamation', values: [1.4, 2.1, 2.2, 4.9, 20.6, 82.2, 69.3] },
				{ name: 'mention', values: [98.3, 98.8, 94.3, 92.1, 87.6, 79.4, 67.1] },
				{ name: 'hashtag', values: [99.4, 98.6, 93.1, 90.7, 85.3, 79.5, 67.6] },
				{ name: 'hedge', values: [10.8, 13.6, 17.7, 13.1, 13.3, 18.4, 27.6] }
			],
			scale: [0, 100]
		},
		{
			n: 4,
			title: 'Forward rate by post length',
			caption:
				'Forward rate by post length. The reaction rate is flat across a twentyfold range of length (1.26–1.45%, highest in the middle bands); what rises with length is the forward rate, from 0.29% to 0.38%.',
			kind: 'bars',
			measure: 'forwards per view',
			unit: '%',
			labels: ['<150', '150-300', '300-500', '500-800', '800+'],
			meaning: Array(5).fill('characters'),
			series: [{ name: 'forwards per view', values: [0.29, 0.29, 0.33, 0.35, 0.38] }]
		},
		{
			n: 5,
			title: 'Group activity follows the channel',
			caption:
				'Hourly cross-correlation between channel posts and group messages, computed from the archive timestamps.',
			kind: 'lines',
			measure: 'correlation of hourly volumes, by lag in hours',
			labels: ['-3', '-2', '-1', '0', '1', '2', '3', '4', '5', '6'],
			series: [
				{
					name: 'r',
					values: [0.099, 0.161, 0.258, 0.333, 0.346, 0.291, 0.196, 0.143, 0.096, 0.035]
				}
			],
			scale: [0, 0.4]
		}
	],
	fakenews: [
		{
			n: 5,
			title: 'Factuality scores in the corpus',
			caption:
				'Factuality scores present in the corpus: 59 of 885 sources. The 1-point grade is never issued.',
			kind: 'bars',
			measure: 'channels',
			labels: ['score 2', 'score 3', 'score 4', 'score 5'],
			series: [{ name: 'channels', values: [25, 14, 15, 5] }]
		},
		{
			n: 6,
			title: 'Official channels by factuality score',
			caption:
				'Official-channel share by factuality grade. The score tracks institutional form far better than any measured behaviour.',
			kind: 'bars',
			measure: 'official channels',
			unit: '%',
			labels: ['score 2', 'score 3', 'score 4', 'score 5'],
			series: [{ name: 'official', values: [8, 14.3, 33.3, 100] }],
			scale: [0, 100]
		}
	],
	audience: [
		{
			n: 1,
			title: 'Median views as a share of subscribers',
			caption:
				'Distribution of the view ratio (median 24-hour views as a percentage of subscribers) across 637 active channels. The median channel reaches under a tenth of its claimed audience per post.',
			kind: 'bars',
			measure: 'median 24h views, % of subscribers',
			unit: '%',
			labels: ['p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p95'],
			meaning: [
				'5th percentile',
				'10th percentile',
				'25th percentile',
				'the median channel',
				'75th percentile',
				'90th percentile',
				'95th percentile'
			],
			series: [{ name: '% of subscribers', values: [1.85, 2.74, 5.04, 9.61, 16.35, 25.37, 33.32] }]
		},
		{
			n: 2,
			title: 'The audience gap by channel size',
			caption:
				'Median view ratio by subscriber bucket. The gap persists at every scale; size buys reach, not attention.',
			kind: 'bars',
			measure: 'median 24h views, % of subscribers',
			unit: '%',
			labels: ['1-10k', '10-50k', '50-200k', '200k-1M', '1M+'],
			meaning: Array(5).fill('subscribers'),
			series: [{ name: '% of subscribers', values: [9.75, 8.01, 9.28, 13.2, 11.55] }]
		},
		{
			n: 3,
			title: 'Who writes in MNChat',
			caption:
				'Message shares by author group in MNChat. By construction the groups are 1%, 9% and 90% of authors; their shares of the conversation are anything but.',
			kind: 'bars',
			measure: 'share of messages',
			unit: '%',
			labels: ['top 1%', 'next 9%', 'bottom 90%'],
			meaning: Array(3).fill('of authors'),
			series: [{ name: '% of messages', values: [62.8, 30.4, 6.9] }],
			scale: [0, 100]
		},
		{
			n: 4,
			title: 'From catalogue to coverage',
			caption:
				'From catalogue to coverage. The wanted set (394) and the observed set (856 with posts ever) answer different questions; quoting either without its definition misstates the corpus by a factor of two.',
			kind: 'bars',
			measure: 'sources',
			labels: ['catalogue', 'wanted now', 'posts ever', 'posted <30d'],
			series: [{ name: 'sources', values: [885, 394, 856, 746] }]
		},
		{
			n: 7,
			title: 'Engagement readings by media kind',
			caption:
				'Engagement readings by media kind in the production corpus. Images dominate; GIFs are rare but are now classified separately.',
			kind: 'bars',
			measure: 'thousands of readings',
			labels: ['Image', 'Text', 'Video', 'Unknown', 'GIF'],
			series: [{ name: 'readings (thousands)', values: [2190, 1574, 1415, 412, 21] }]
		}
	],
	retrieval: [
		{
			n: 1,
			title: 'Recall@10 by query kind',
			caption:
				'Recall@10 by query variant. Both methods saturate on full-text queries; separation appears under degradation.',
			kind: 'pairs',
			measure: 'relevant copies among the first ten results',
			unit: '%',
			labels: VARIANTS,
			meaning: VARIANT_MEANING,
			series: [
				{ name: 'BM25', values: [100, 99, 98.7, 99.6, 97] },
				{ name: 'TF-IDF cosine', values: [100, 98, 97.5, 99.3, 96.7] }
			],
			scale: [96, 100]
		},
		{
			n: 2,
			title: 'MRR by query kind',
			caption:
				"MRR of the first relevant copy. BM25's advantage is a ranking advantage: relevant copies surface earlier even when both methods eventually find them.",
			kind: 'pairs',
			measure: 'mean reciprocal rank of the first relevant copy',
			labels: VARIANTS,
			meaning: VARIANT_MEANING,
			series: [
				{ name: 'BM25', values: [0.99, 0.917, 0.894, 0.966, 0.887] },
				{ name: 'TF-IDF cosine', values: [0.997, 0.897, 0.849, 0.958, 0.852] }
			],
			scale: [0.8, 1]
		},
		{
			n: 6,
			title: 'The question bank by topic',
			caption:
				'The 170-question bank by topic. Parties get the most questions because each of the seven parties needs its own cluster.',
			kind: 'bars',
			measure: 'questions',
			labels: TOPICS,
			series: [{ name: 'questions', values: [20, 22, 20, 20, 20, 21, 20, 27] }]
		},
		{
			n: 7,
			title: 'Overall exam scores',
			caption:
				'Overall exam scores (mock run). The user reference is 100% by definition; the two mock personas are canned answers.',
			kind: 'bars',
			measure: 'score',
			unit: '%',
			labels: ['User', 'Klara', 'Rüdiger'],
			series: [{ name: 'score', values: [100, 75, 21] }],
			scale: [0, 100]
		},
		{
			n: 8,
			title: 'Agreement with the user reference by topic',
			caption:
				'Agreement with the user reference per topic (mock run). The same rubric that produces the overall score, broken down by topic.',
			kind: 'pairs',
			measure: 'agreement with the user reference',
			unit: '%',
			labels: TOPICS,
			series: [
				{ name: 'Klara', values: [78, 73, 70, 82, 66, 85, 74, 74] },
				{ name: 'Rüdiger', values: [19, 19, 26, 18, 25, 26, 22, 16] }
			],
			scale: [0, 100]
		},
		{
			n: 9,
			title: 'Persona fidelity of the mock models',
			caption:
				'Persona fidelity of the mock models (mock run). The third model stays in role language but misses the style entirely.',
			kind: 'bars',
			measure: 'fidelity (0-100)',
			labels: ['flink', 'geschwätzig', 'roboter'],
			series: [{ name: 'fidelity', values: [77, 73, 22] }],
			scale: [0, 100]
		}
	]
};

/** Where the scale of a figure starts and ends. */
export function scaleOf(figure: PaperFigure): [number, number] {
	return figure.scale ?? [0, Math.max(...figure.series.flatMap((series) => series.values))];
}

/** Position of a value on the scale, 0 to 1. */
export function shareOf(figure: PaperFigure, value: number): number {
	const [from, to] = scaleOf(figure);
	return Math.min(1, Math.max(0, (value - from) / (to - from)));
}

/** A value with its unit, in the reader's number format. */
export function written(figure: Pick<PaperFigure, 'unit'>, value: number, locale: string): string {
	return figure.unit === '%'
		? new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(
				value / 100
			)
		: new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(value);
}

/** Five values from one end of the scale to the other, for the lines behind the data. */
export function ticksOf(figure: PaperFigure): number[] {
	const [from, to] = scaleOf(figure);
	return [0, 1, 2, 3, 4].map((step) => from + ((to - from) * step) / 4);
}

/** The figure as rows and columns, tab-separated: pastes into every spreadsheet. */
export function figureTable(figure: PaperFigure): string {
	const unit = figure.unit ? ` (${figure.unit})` : '';
	const head = ['', ...figure.series.map((series) => series.name + unit)];
	const rows = figure.labels.map((label, i) => [
		label,
		...figure.series.map((series) => String(series.values[i]))
	]);
	return [head, ...rows].map((row) => row.join('\t')).join('\n');
}
