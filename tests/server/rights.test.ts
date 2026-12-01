import { describe, expect, test } from 'bun:test';
import { ANONYMOUS, RIGHT_NAMES, can, rightsFor, type Right } from '#lib/rights.js';

const sorted = (rights: ReadonlySet<Right>) => [...rights].sort();

describe('rights derivation', () => {
	test('each role holds exactly its rights', () => {
		expect(sorted(rightsFor('free'))).toEqual([]);
		expect(sorted(rightsFor('pro'))).toEqual(['apps']);
		expect(sorted(rightsFor('max'))).toEqual(['apps', 'brand', 'history', 'unlimited']);
		expect(sorted(rightsFor('editor'))).toEqual(['apps', 'brand', 'history', 'unlimited']);
		expect(sorted(rightsFor('admin'))).toEqual([...RIGHT_NAMES].sort());
	});

	test('editors get no admin area and no moderation', () => {
		const editor = rightsFor('editor');
		expect(editor.has('admin')).toBe(false);
		expect(editor.has('moderate')).toBe(false);
	});

	test('higher roles hold every right of lower ones', () => {
		const order = ['free', 'pro', 'max', 'editor', 'admin'] as const;
		for (let index = 1; index < order.length; index++) {
			const lower = rightsFor(order[index - 1]);
			const higher = rightsFor(order[index]);
			for (const right of lower) expect(higher.has(right), `${order[index]} ${right}`).toBe(true);
		}
	});

	test('unknown roles hold nothing', () => {
		for (const role of [null, undefined, '', 'root', 'constructor']) {
			expect(rightsFor(role).size).toBe(0);
		}
	});

	test('anonymous viewers hold no rights', () => {
		expect(ANONYMOUS.signedIn).toBe(false);
		for (const right of RIGHT_NAMES) expect(can(ANONYMOUS, right)).toBe(false);
		expect(can(null, 'apps')).toBe(false);
	});
});
