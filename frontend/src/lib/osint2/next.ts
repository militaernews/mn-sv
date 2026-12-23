/** What a case still needs before it holds up, in the order it is usually done.
 *
 * Read from the case alone, so the list is right again after a reload, an import or an
 * undo. A step says how much is left, and which entity to start with. */
import { orphans } from './graph.js';
import type { ChainCheck } from './evidence.js';
import type { EvidenceArtifact, OsintEdge, OsintEntity } from './types.js';

export type StepId = 'add' | 'link' | 'grade' | 'prove' | 'verify';

export interface NextStep {
	id: StepId;
	done: boolean;
	/** How many entities still need it; 0 where counting makes no sense. */
	left: number;
	/** The entity to open first. */
	entityId?: string;
}

export function nextSteps(
	entities: OsintEntity[],
	edges: OsintEdge[],
	evidence: Pick<EvidenceArtifact, 'kind'>[],
	check: Pick<ChainCheck, 'ok'> | null
): NextStep[] {
	const enough = entities.length >= 2;
	const loose = enough ? orphans(entities, edges) : [];
	const ungraded = entities.filter((entity) => !entity.admiralty);
	return [
		{ id: 'add', done: enough, left: 0 },
		{ id: 'link', done: enough && loose.length === 0, left: loose.length, entityId: loose[0]?.id },
		{
			id: 'grade',
			done: enough && ungraded.length === 0,
			left: enough ? ungraded.length : 0,
			entityId: ungraded[0]?.id
		},
		{ id: 'prove', done: evidence.some((item) => item.kind === 'chain'), left: 0 },
		{ id: 'verify', done: check?.ok === true, left: 0 }
	];
}

/** The step to do now: the first one that is still open. */
export function currentStep(steps: NextStep[]): StepId | null {
	return steps.find((step) => !step.done)?.id ?? null;
}
