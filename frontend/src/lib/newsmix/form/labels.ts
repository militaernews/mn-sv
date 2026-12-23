/** How the values of the form read. */
import { m } from '#lib/paraglide/messages.js';

const SCORES = [
	m.nmReliabilityUnrated,
	m.nmReliability1,
	m.nmReliability2,
	m.nmReliability3,
	m.nmReliability4,
	m.nmReliability5
];

/** "3 · Mixed"; '' is not rated. */
export function reliabilityText(value: string): string {
	const label = SCORES[Number(value) || 0]?.() ?? value;
	return value ? `${value} · ${label}` : label;
}
