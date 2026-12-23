/** How the figures of a comparison are called, explained, written and grouped. */
import { m } from '#lib/paraglide/messages.js';
import type { VersusKey } from './compare.js';
import { compact, full } from './format.js';

export const VERSUS_GROUPS: readonly {
	id: string;
	title: () => string;
	keys: readonly VersusKey[];
}[] = [
	{ id: 'reach', title: m.nmVersusReach, keys: ['subscribers', 'cited', 'citing'] },
	{ id: 'response', title: m.nmVersusResponse, keys: ['err', 'er'] },
	{ id: 'output', title: m.nmVersusOutput, keys: ['perDay', 'posts'] },
	{
		id: 'reliability',
		title: m.nmReliability,
		keys: ['original', 'corroborated', 'sourced', 'score']
	}
];

const FIGURES: Record<VersusKey, { label: () => string; what: () => string }> = {
	subscribers: { label: m.nmSubscribers, what: m.nmVersusWhatSubscribers },
	cited: { label: m.nmTimesCited, what: m.nmVersusWhatCited },
	citing: { label: m.nmCitingChannels, what: m.nmVersusWhatCiting },
	err: { label: m.nmEngErrName, what: m.nmEngErrHint },
	er: { label: m.nmEngErName, what: m.nmEngErHint },
	perDay: { label: m.nmVersusPerDay, what: m.nmVersusWhatPerDay },
	posts: { label: m.nmPosts, what: m.nmVersusWhatPosts },
	original: { label: m.nmSignalOriginal, what: m.nmSignalOriginalHint },
	corroborated: { label: m.nmSignalCorroborated, what: m.nmSignalCorroboratedHint },
	sourced: { label: m.nmSignalSourced, what: m.nmSignalSourcedHint },
	score: { label: m.nmVersusScore, what: m.nmVersusWhatScore }
};

export const versusLabel = (key: VersusKey): string => FIGURES[key].label();
export const versusHint = (key: VersusKey): string => FIGURES[key].what();

/** Words for the editors' score. */
const SCORES = [
	m.nmReliability1,
	m.nmReliability2,
	m.nmReliability3,
	m.nmReliability4,
	m.nmReliability5
];
export const scoreWord = (value: number): string => SCORES[value - 1]?.() ?? '';

const SHARES: ReadonlySet<VersusKey> = new Set([
	'err',
	'er',
	'original',
	'corroborated',
	'sourced'
]);

/** A figure as the page shows it. Shares arrive as 0 to 100. */
export function versusValue(key: VersusKey, value: number, locale: string): string {
	if (key === 'subscribers') return compact(value, locale);
	if (key === 'score') return `${value}/5`;
	if (key === 'perDay') return full(Math.round(value * 10) / 10, locale);
	if (!SHARES.has(key)) return full(value, locale);
	return new Intl.NumberFormat(locale, {
		style: 'percent',
		maximumFractionDigits: value < 1 ? 2 : 1
	}).format(value / 100);
}

/** "3.2" for how many times one side has what the other has; whole numbers from ten on. */
export function timesOf(factor: number, locale: string): string {
	return full(factor >= 10 ? Math.round(factor) : Math.round(factor * 10) / 10, locale);
}
