import { describe, expect, test } from 'bun:test';
import { BundleError, bundleJson, bundleOf, readBundle, readCase } from '#lib/osint2/bundle.js';
import type { OsintCase } from '#lib/osint2/types.js';

const sample = (): OsintCase => ({
	id: 'case-1',
	name: 'Sample',
	description: 'One investigation',
	entities: [
		{
			id: 'e1',
			type: 'person',
			label: 'Jane Doe',
			fields: { nationality: 'DE' },
			notes: 'seen once',
			admiralty: { source: 'B', credibility: 2 },
			provenance: [{ kind: 'manual', label: 'workspace', at: '2026-01-01T00:00:00.000Z' }],
			createdAt: '2026-01-01T00:00:00.000Z',
			updatedAt: '2026-01-01T00:00:00.000Z'
		},
		{
			id: 'e2',
			type: 'domain',
			label: 'example.org',
			fields: {},
			notes: '',
			admiralty: null,
			provenance: [],
			createdAt: '2026-01-01T00:00:00.000Z',
			updatedAt: '2026-01-01T00:00:00.000Z'
		}
	],
	edges: [
		{
			id: 'x1',
			from: 'e1',
			to: 'e2',
			relation: 'uses',
			confidence: 0.8,
			notes: '',
			provenance: [],
			createdAt: '2026-01-01T00:00:00.000Z'
		}
	],
	positions: { e1: { x: 10, y: 20 } },
	researchLog: [
		{
			id: 'r1',
			targetId: 'e1',
			query: '"Jane Doe"',
			source: 'Google',
			url: 'https://www.google.com/search?q=Jane',
			result: 'none',
			note: 'Only namesakes.',
			at: '2026-01-01T10:00:00.000Z'
		}
	],
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z'
});

describe('case bundles', () => {
	test('a case survives export and import', () => {
		const result = readBundle(bundleJson(sample()));
		expect(result.osintCase.name).toBe('Sample');
		expect(result.osintCase.entities).toHaveLength(2);
		expect(result.osintCase.entities[0].admiralty).toEqual({ source: 'B', credibility: 2 });
		expect(result.osintCase.edges[0].relation).toBe('uses');
		expect(result.osintCase.positions.e1).toEqual({ x: 10, y: 20 });
		expect(result.osintCase.researchLog).toHaveLength(1);
		expect(result.osintCase.researchLog[0].result).toBe('none');
	});

	test('the bundle carries its format and version', () => {
		const bundle = bundleOf(sample());
		expect(bundle.format).toBe('mn-osint2');
		expect(bundle.version).toBe(1);
	});

	test('rejects what it cannot read', () => {
		const code = (source: string) => {
			try {
				readBundle(source);
				return 'ok';
			} catch (error) {
				return error instanceof BundleError ? error.code : 'other';
			}
		};
		expect(code('not json')).toBe('not-json');
		expect(code('{"format":"other"}')).toBe('wrong-format');
		expect(code('{"format":"mn-osint2","version":9,"osintCase":{}}')).toBe('wrong-version');
		expect(code('{"format":"mn-osint2","version":1,"osintCase":{"id":"x"}}')).toBe('no-case');
	});

	test('an imported case is cleaned, not trusted', () => {
		const dirty = {
			id: 'case-2',
			name: 'Dirty',
			entities: [
				{ id: 'a', type: 'person', label: 'A' },
				{ id: 'a', type: 'person', label: 'A again' },
				{ id: 'b', type: 'not-a-type', label: 'B' },
				{ id: 'c', type: 'phone', label: '' },
				{ id: 'd', type: 'domain', label: 'd.org', admiralty: { source: 'Z', credibility: 9 } }
			],
			edges: [
				{ id: 'x', from: 'a', to: 'd', relation: 'hosts' },
				{ id: 'y', from: 'a', to: 'ghost' },
				{ id: 'z', from: 'a', to: 'a', relation: 'not-a-relation' }
			],
			positions: { a: { x: 1, y: 2 }, ghost: { x: 3, y: 4 }, d: { x: 'oops', y: 5 } },
			researchLog: [
				{
					id: 'r1',
					targetId: 'a',
					query: 'A',
					source: 'Google',
					result: 'hit',
					url: 'https://x.test'
				},
				{ id: 'r1', targetId: 'a', query: 'duplicate id', source: 'Bing', result: 'none' },
				{ id: 'r2', targetId: 'ghost', query: 'ghost target', source: 'Archive', result: 'weird' },
				{ id: 'r3', targetId: 'd', query: '', source: 'Empty query' },
				{
					id: 'r4',
					targetId: 'd',
					query: 'hidden entity link',
					source: 'X',
					result: 'hit',
					entityId: 'ghost'
				}
			]
		};
		const result = readCase(dirty)!;
		expect(result.entities.map((entity) => entity.id)).toEqual(['a', 'd']);
		expect(result.entities[0].label).toBe('A');
		expect(result.entities[1].admiralty).toBeNull();
		expect(result.edges.map((edge) => edge.id)).toEqual(['x', 'z']);
		expect(result.edges[1].relation).toBe('related');
		expect(result.positions).toEqual({ a: { x: 1, y: 2 } });
		expect(result.researchLog.map((entry) => entry.id)).toEqual(['r1', 'r2', 'r4']);
		expect(result.researchLog[0].targetId).toBe('a');
		expect(result.researchLog[1].targetId).toBe('');
		expect(result.researchLog[1].result).toBe('none');
		expect(result.researchLog[2].entityId).toBeUndefined();
		expect(result.researchLog[2].source).toBe('X');
	});

	test('an older case without a research log gets an empty one', () => {
		expect(readCase({ id: 'old', name: 'Old' })?.researchLog).toEqual([]);
	});

	test('a case without a name or id is refused', () => {
		expect(readCase({ id: '', name: 'x' })).toBeNull();
		expect(readCase({ id: 'x', name: '' })).toBeNull();
		expect(readCase(null)).toBeNull();
	});
});
