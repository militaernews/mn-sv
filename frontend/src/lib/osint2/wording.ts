/** One place where dynamic message keys are looked up.
 *
 * Paraglide's `m` is typed per key, which is right for static UI text. A few
 * places here build a key from data (entity type, relation, transform note),
 * so this module does the one cast and everything else stays typed. Missing
 * keys fall back to the key itself instead of throwing in the middle of an
 * investigation. */
import { m } from '#lib/paraglide/messages.js';
import type { ResearchAccess, ResearchGroup } from './research.js';
import type {
	EntityType,
	EvidenceKind,
	Finding,
	ProvenanceKind,
	RelationType,
	ResearchResult
} from './types.js';

type MessageFunction = (params?: Record<string, string | number>) => string;
const messages = m as unknown as Record<string, MessageFunction | undefined>;

export function msg(key: string, params?: Record<string, string | number>): string {
	const fn = messages[key];
	return typeof fn === 'function' ? fn(params) : key;
}

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export function entityTypeLabel(type: EntityType): string {
	return msg(`osintType${capitalize(type)}`);
}

export function relationLabel(relation: RelationType): string {
	return msg(`osintRelation${capitalize(relation)}`);
}

/** What a sealed record is about, or how a fact got into the case. */
export function originLabel(kind: EvidenceKind | ProvenanceKind): string {
	return msg(`osintOrigin${capitalize(kind)}`);
}

/** The translated note of a finding, with its placeholders filled in. */
export function noteText(finding: Pick<Finding, 'noteKey' | 'noteParams'>): string {
	return msg(finding.noteKey, finding.noteParams);
}

export function admiraltySourceLabel(source: string): string {
	return msg(`osintAdmiraltySource${source}`);
}

export function admiraltyCredibilityLabel(credibility: number): string {
	return msg(`osintAdmiraltyCred${credibility}`);
}

export function researchResultLabel(result: ResearchResult): string {
	return msg(`osintResearchResult${capitalize(result)}`);
}

export function researchAccessLabel(access: ResearchAccess): string {
	return msg(`osintResearchAccess${capitalize(access)}`);
}

export function researchGroupLabel(group: ResearchGroup): string {
	return msg(`osintResearchGroup${capitalize(group)}`);
}
