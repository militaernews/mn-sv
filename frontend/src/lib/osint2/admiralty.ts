/** Admiralty (NATO) grading helpers: validate, display and compare A–F × 1–6.
 *
 * Two independent axes: the source (A–F) says where a fact comes from, the
 * credibility (1–6) says how far it is corroborated. It is an analyst's
 * judgement, never a computed score, so nothing here "corrects" a grade. */
import type { AdmiraltyCredibility, AdmiraltyGrade, AdmiraltySource } from './types.js';

export const ADMIRALTY_SOURCES: AdmiraltySource[] = ['A', 'B', 'C', 'D', 'E', 'F'];
export const ADMIRALTY_CREDIBILITY: AdmiraltyCredibility[] = [1, 2, 3, 4, 5, 6];

/** Accepts only a complete, valid grade. Anything doubtful is dropped rather
 *  than repaired in silence: a wrong grade steers trust in an entity. */
export function readAdmiralty(value: unknown): AdmiraltyGrade | null {
	if (!value || typeof value !== 'object') return null;
	const raw = value as Partial<AdmiraltyGrade>;
	const source = typeof raw.source === 'string' ? raw.source.toUpperCase() : '';
	const credibility = Number(raw.credibility);
	if (!ADMIRALTY_SOURCES.includes(source as AdmiraltySource)) return null;
	if (!ADMIRALTY_CREDIBILITY.includes(credibility as AdmiraltyCredibility)) return null;
	return { source: source as AdmiraltySource, credibility: credibility as AdmiraltyCredibility };
}

/** The code shown on badges: "B2". */
export function admiraltyCode(grade: AdmiraltyGrade): string {
	return `${grade.source}${grade.credibility}`;
}

/** 0–1 display weight: A/1 good, F/6 bad. Both axes count the same.
 *  The `-2` shifts the worst case (F6) to exactly 0 instead of 0.167, so the
 *  whole scale is usable. It colours a badge; it is not a judgement. */
export function admiraltyWeight(grade: AdmiraltyGrade): number {
	const sourceWeight = 7 - (ADMIRALTY_SOURCES.indexOf(grade.source) + 1);
	const credibilityWeight = 7 - grade.credibility;
	return (sourceWeight + credibilityWeight - 2) / 10;
}

export type AdmiraltyLevel = 'good' | 'fair' | 'poor';

export function admiraltyLevel(grade: AdmiraltyGrade): AdmiraltyLevel {
	const weight = admiraltyWeight(grade);
	if (weight >= 0.75) return 'good';
	if (weight >= 0.5) return 'fair';
	return 'poor';
}

export function admiraltyColor(grade: AdmiraltyGrade): string {
	const level = admiraltyLevel(grade);
	return level === 'good' ? '#22c55e' : level === 'fair' ? '#f59e0b' : '#ef4444';
}

/** The weakest of several grades, for a whole proof chain. Unrated entries are
 *  ignored; `null` means nobody in the chain was rated. */
export function weakestGrade(grades: (AdmiraltyGrade | null | undefined)[]): AdmiraltyGrade | null {
	let weakest: AdmiraltyGrade | null = null;
	for (const grade of grades) {
		if (!grade) continue;
		if (!weakest || admiraltyWeight(grade) < admiraltyWeight(weakest)) weakest = grade;
	}
	return weakest;
}

/** True when the first grade is at least as strong as the second on both axes. */
export function atLeastAsStrong(a: AdmiraltyGrade, b: AdmiraltyGrade): boolean {
	const source = (grade: AdmiraltyGrade) => ADMIRALTY_SOURCES.indexOf(grade.source);
	return source(a) <= source(b) && a.credibility <= b.credibility;
}
