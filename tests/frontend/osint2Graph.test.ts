import { describe, expect, test } from 'bun:test';
import {
	findEntity,
	findProofPath,
	formatProofPath,
	newId,
	neighboursOf,
	orphans,
	typeCounts
} from '#lib/osint2/graph.js';
import { layoutPositions } from '#lib/osint2/layout.js';
import type { AdmiraltyGrade, OsintEdge, OsintEntity } from '#lib/osint2/types.js';

const entity = (id: string, grade: AdmiraltyGrade | null = null): OsintEntity => ({
	id,
	type: 'note',
	label: `Entity ${id.toUpperCase()}`,
	fields: {},
	notes: '',
	admiralty: grade,
	provenance: [],
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z'
});

const edge = (id: string, from: string, to: string, confidence = 0.7): OsintEdge => ({
	id,
	from,
	to,
	relation: 'related',
	confidence,
	notes: '',
	provenance: [],
	createdAt: '2026-01-01T00:00:00.000Z'
});

const entities = [
	entity('a', { source: 'B', credibility: 2 }),
	entity('b', { source: 'D', credibility: 4 }),
	entity('c', { source: 'A', credibility: 1 }),
	entity('d')
];
const edges = [edge('ab', 'a', 'b', 0.8), edge('bc', 'b', 'c', 0.4), edge('cd', 'c', 'd', 0.9)];

describe('proof chain', () => {
	test('walks relations in both directions', () => {
		const forward = findProofPath(entities, edges, 'a', 'c');
		const backward = findProofPath(entities, edges, 'c', 'a');
		expect(forward?.nodeIds).toEqual(['a', 'b', 'c']);
		expect(backward?.nodeIds).toEqual(['c', 'b', 'a']);
	});

	test('takes the shortest path and keeps its steps aligned', () => {
		const path = findProofPath(entities, edges, 'a', 'd');
		expect(path?.nodeIds).toEqual(['a', 'b', 'c', 'd']);
		expect(path?.edgeIds).toEqual(['ab', 'bc', 'cd']);
		expect(path?.steps.map((step) => [step.fromId, step.toId])).toEqual([
			['a', 'b'],
			['b', 'c'],
			['c', 'd']
		]);
	});

	test('reports the weakest grade and the weakest link', () => {
		const path = findProofPath(entities, edges, 'a', 'd');
		expect(path?.weakest).toEqual({ source: 'D', credibility: 4 });
		expect(path?.confidence).toBe(0.4);
	});

	test('a longer route loses against a shorter one', () => {
		const extra = [...edges, edge('ad', 'a', 'd', 0.2)];
		expect(findProofPath(entities, extra, 'a', 'd')?.nodeIds).toEqual(['a', 'd']);
	});

	test('no path, unknown ends and the same entity', () => {
		const lonely = [...entities, entity('e')];
		expect(findProofPath(lonely, edges, 'a', 'e')).toBeNull();
		expect(findProofPath(entities, edges, 'a', 'missing')).toBeNull();
		expect(findProofPath(entities, edges, 'a', 'a')?.nodeIds).toEqual(['a']);
	});

	test('relations to removed entities are ignored', () => {
		const dangling = [...edges, edge('ax', 'a', 'gone')];
		expect(findProofPath(entities, dangling, 'a', 'c')?.nodeIds).toEqual(['a', 'b', 'c']);
	});

	test('the same graph always gives the same chain', () => {
		const one = findProofPath(entities, edges, 'a', 'd');
		const two = findProofPath(entities, edges, 'a', 'd');
		expect(one).toEqual(two);
	});

	test('formats a chain as text with grades', () => {
		const path = findProofPath(entities, edges, 'a', 'c')!;
		const text = formatProofPath(
			path,
			entities,
			(relation) => relation,
			(item) => item.type
		);
		expect(text).toContain('1. Entity A (note · B2)');
		expect(text).toContain('↓ related · 80%');
		expect(text).toContain('3. Entity C (note · A1)');
	});
});

describe('graph helpers', () => {
	test('neighbours carry the connecting edge both ways', () => {
		expect(neighboursOf(edges, 'b').map((item) => item.otherId)).toEqual(['a', 'c']);
		expect(neighboursOf(edges, 'a')).toHaveLength(1);
	});

	test('orphans are the entities nothing links', () => {
		expect(orphans([...entities, entity('e')], edges).map((item) => item.id)).toEqual(['e']);
	});

	test('finds an entity by type and normalized label', () => {
		const list = [entity('x')];
		list[0].label = '  Jane   Doe ';
		expect(findEntity(list, 'note', 'jane doe')?.id).toBe('x');
		expect(findEntity(list, 'person', 'jane doe')).toBeUndefined();
	});

	test('counts per type are ordered by count', () => {
		const list = [entity('1'), entity('2'), { ...entity('3'), type: 'person' as const }];
		expect(typeCounts(list)).toEqual([
			{ type: 'note', count: 2 },
			{ type: 'person', count: 1 }
		]);
	});

	test('new ids are unique and prefixed', () => {
		const ids = new Set(Array.from({ length: 50 }, () => newId('entity')));
		expect(ids.size).toBe(50);
		expect([...ids][0].startsWith('entity-')).toBe(true);
	});
});

describe('graph layout', () => {
	test('is deterministic and stays inside its box', () => {
		const list = entities.concat([entity('e'), entity('f')]);
		const extra = [...edges, edge('de', 'd', 'e'), edge('ef', 'e', 'f')];
		const one = layoutPositions(list, extra, { width: 960, height: 620 });
		const two = layoutPositions(list, extra, { width: 960, height: 620 });
		expect(one).toEqual(two);
		for (const point of Object.values(one)) {
			expect(point.x).toBeGreaterThanOrEqual(0);
			expect(point.x).toBeLessThanOrEqual(960);
			expect(point.y).toBeGreaterThanOrEqual(0);
			expect(point.y).toBeLessThanOrEqual(620);
		}
	});

	test('a single entity sits in the middle and an empty graph has nothing', () => {
		expect(layoutPositions([entity('a')], [])).toEqual({ a: { x: 480, y: 310 } });
		expect(layoutPositions([], [])).toEqual({});
	});

	test('huge graphs fall back to a circle inside the box', () => {
		const many = Array.from({ length: 400 }, (_, index) => entity(`n${index}`));
		const points = layoutPositions(many, [], { width: 800, height: 600, maxSimulated: 100 });
		expect(Object.keys(points)).toHaveLength(400);
		for (const point of Object.values(points)) {
			expect(point.x).toBeGreaterThanOrEqual(0);
			expect(point.y).toBeGreaterThanOrEqual(0);
			expect(point.x).toBeLessThanOrEqual(800);
			expect(point.y).toBeLessThanOrEqual(600);
		}
	});
});
