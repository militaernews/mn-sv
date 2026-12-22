/** Graph maths for the osint2 workspace: the proof chain and small helpers.
 *
 * A relation has a direction in the data ("A mentions B") but a proof chain is
 * walked both ways: if B is mentioned by A, B also leads back to A. Everything
 * here is pure and deterministic, so the same case always yields the same chain. */
import type { AdmiraltyGrade, OsintEdge, OsintEntity, RelationType } from './types.js';
import { weakestGrade } from './admiralty.js';

export interface ProofStep {
	edgeId: string;
	fromId: string;
	toId: string;
	relation: RelationType;
	confidence: number;
}

export interface ProofPath {
	nodeIds: string[];
	edgeIds: string[];
	steps: ProofStep[];
	/** Weakest Admiralty grade along the nodes, or null when none is rated. */
	weakest: AdmiraltyGrade | null;
	/** Lowest relation confidence, 0 when a step carries none. */
	confidence: number;
}

/** Shortest path between two entities over undirected relations (BFS).
 *  Neighbours are visited in the case's own edge order, so the result is stable. */
export function findProofPath(
	entities: OsintEntity[],
	edges: OsintEdge[],
	sourceId: string,
	targetId: string
): ProofPath | null {
	const known = new Map(entities.map((entity) => [entity.id, entity]));
	if (!known.has(sourceId) || !known.has(targetId)) return null;
	if (sourceId === targetId) {
		const entity = known.get(sourceId)!;
		return {
			nodeIds: [sourceId],
			edgeIds: [],
			steps: [],
			weakest: entity.admiralty,
			confidence: 1
		};
	}

	const adjacency = new Map<string, { to: string; edge: OsintEdge }[]>();
	for (const edge of edges) {
		if (!known.has(edge.from) || !known.has(edge.to)) continue;
		if (!adjacency.has(edge.from)) adjacency.set(edge.from, []);
		if (!adjacency.has(edge.to)) adjacency.set(edge.to, []);
		adjacency.get(edge.from)!.push({ to: edge.to, edge });
		adjacency.get(edge.to)!.push({ to: edge.from, edge });
	}

	const queue = [sourceId];
	const visited = new Set([sourceId]);
	const parent = new Map<string, { from: string; edge: OsintEdge }>();
	for (let head = 0; head < queue.length && !visited.has(targetId); head++) {
		const current = queue[head];
		for (const neighbour of adjacency.get(current) ?? []) {
			if (visited.has(neighbour.to)) continue;
			visited.add(neighbour.to);
			parent.set(neighbour.to, { from: current, edge: neighbour.edge });
			queue.push(neighbour.to);
		}
	}
	if (!visited.has(targetId)) return null;

	const nodeIds: string[] = [targetId];
	const steps: ProofStep[] = [];
	let cursor = targetId;
	while (cursor !== sourceId) {
		const link = parent.get(cursor);
		if (!link) return null;
		steps.push({
			edgeId: link.edge.id,
			fromId: link.from,
			toId: cursor,
			relation: link.edge.relation,
			confidence: link.edge.confidence
		});
		cursor = link.from;
		nodeIds.push(cursor);
	}
	nodeIds.reverse();
	steps.reverse();
	return {
		nodeIds,
		edgeIds: steps.map((step) => step.edgeId),
		steps,
		weakest: weakestGrade(nodeIds.map((id) => known.get(id)?.admiralty)),
		confidence: steps.length ? Math.min(...steps.map((step) => step.confidence)) : 1
	};
}

/** The chain as plain text for a report or a chat. `edgeLabel` and `grade` are
 *  injected so this stays free of translations. */
export function formatProofPath(
	path: ProofPath,
	entities: OsintEntity[],
	edgeLabel: (relation: RelationType) => string,
	typeLabel: (entity: OsintEntity) => string
): string {
	const known = new Map(entities.map((entity) => [entity.id, entity]));
	const lines: string[] = [];
	path.nodeIds.forEach((nodeId, index) => {
		const entity = known.get(nodeId);
		const grade = entity?.admiralty
			? ` · ${entity.admiralty.source}${entity.admiralty.credibility}`
			: '';
		lines.push(
			`${index + 1}. ${entity?.label ?? nodeId} (${entity ? typeLabel(entity) : '?'}${grade})`
		);
		if (index < path.steps.length) {
			const step = path.steps[index];
			lines.push(`   ↓ ${edgeLabel(step.relation)} · ${Math.round(step.confidence * 100)}%`);
		}
	});
	return lines.join('\n');
}

/** Neighbours of one entity, with the edge that connects them. */
export function neighboursOf(edges: OsintEdge[], id: string) {
	return edges
		.filter((edge) => edge.from === id || edge.to === id)
		.map((edge) => ({ edge, otherId: edge.from === id ? edge.to : edge.from }));
}

/** Entities nothing connects yet: worth showing, they are the loose ends. */
export function orphans(entities: OsintEntity[], edges: OsintEdge[]): OsintEntity[] {
	const linked = new Set(edges.flatMap((edge) => [edge.from, edge.to]));
	return entities.filter((entity) => !linked.has(entity.id));
}

/** Find an entity of the same type with the same normalized label, so a
 *  transform or a paste does not create a twin. */
export function findEntity(
	entities: OsintEntity[],
	type: OsintEntity['type'],
	label: string
): OsintEntity | undefined {
	const wanted = normalizeLabel(label);
	return entities.find((entity) => entity.type === type && normalizeLabel(entity.label) === wanted);
}

export function normalizeLabel(label: string): string {
	return label.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Counts per entity type, biggest first, for the header. */
export function typeCounts(
	entities: OsintEntity[]
): { type: OsintEntity['type']; count: number }[] {
	const counts = new Map<OsintEntity['type'], number>();
	for (const entity of entities) counts.set(entity.type, (counts.get(entity.type) ?? 0) + 1);
	return [...counts].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
}

/** A case id that sorts by creation and stays unique in one browser. */
export function newId(prefix: string): string {
	const random = crypto.getRandomValues(new Uint8Array(6));
	const tail = [...random].map((byte) => byte.toString(16).padStart(2, '0')).join('');
	return `${prefix}-${Date.now().toString(36)}-${tail}`;
}

/** Entities and relations in one case, or zeroes for an empty one. */
export function caseCounts(entities: OsintEntity[], edges: OsintEdge[]) {
	return { entities: entities.length, edges: edges.length };
}
