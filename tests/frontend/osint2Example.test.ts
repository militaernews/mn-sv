import { describe, expect, test } from 'bun:test';
import {
	EXAMPLE_FROM,
	EXAMPLE_TO,
	exampleSeed,
	previewOf
} from '../../frontend/src/lib/osint2/example';
import { findProofPath, orphans } from '../../frontend/src/lib/osint2/graph';
import { currentStep, nextSteps } from '../../frontend/src/lib/osint2/next';

const seed = exampleSeed({
	name: 'Example',
	company: 'Example Haulage',
	bridge: 'Bridge',
	photo: 'Photo',
	accountNote: 'a',
	mailNote: 'b',
	companyNote: 'c',
	photoNote: 'd'
});
const { entities, edges, positions } = previewOf(seed);

describe('the worked example', () => {
	test('leads from the account to the company, with one weak link', () => {
		const path = findProofPath(entities, edges, EXAMPLE_FROM, EXAMPLE_TO);
		expect(path?.nodeIds).toEqual(['account', 'site', 'mail', 'firm-site', 'company']);
		expect(path?.confidence).toBe(0.5);
	});

	test('leaves exactly one observation to connect and grade', () => {
		expect(orphans(entities, edges).map(({ id }) => id)).toEqual(['photo']);
		expect(entities.filter((entity) => !entity.admiralty).map(({ id }) => id)).toEqual(['photo']);
	});

	test('uses only names and addresses reserved for examples', () => {
		for (const { type, label } of entities) {
			if (type === 'domain' || type === 'email') expect(label).toEndWith('.example');
			if (type === 'ip') expect(label).toStartWith('192.0.2.');
		}
	});

	test('has a place inside the drawing for everything', () => {
		for (const { id } of entities) {
			expect(positions[id].x).toBeWithin(0, 961);
			expect(positions[id].y).toBeWithin(0, 621);
		}
	});
});

describe('what a case still needs', () => {
	const open = (steps: ReturnType<typeof nextSteps>) =>
		steps.filter((step) => !step.done).map((step) => step.id);

	test('an empty case starts with collecting and counts nothing as missing', () => {
		const steps = nextSteps([], [], [], null);
		expect(open(steps)).toEqual(['add', 'link', 'grade', 'prove', 'verify']);
		expect(steps.every((step) => step.left === 0)).toBe(true);
		expect(currentStep(steps)).toBe('add');
	});

	test('the example names the photo as the next thing to connect', () => {
		const steps = nextSteps(entities, edges, [{ kind: 'entity' }], null);
		expect(currentStep(steps)).toBe('link');
		expect(steps[1]).toMatchObject({ left: 1, entityId: 'photo' });
		expect(steps[2]).toMatchObject({ left: 1, entityId: 'photo' });
	});

	test('a finished case has no step left, a broken chain opens the last one again', () => {
		const graded = entities.map((entity) => ({
			...entity,
			admiralty: { source: 'B', credibility: 2 } as const
		}));
		const linked = [...edges, { ...edges[0], id: 'x', from: 'photo', to: 'company' }];
		const sealed = [{ kind: 'chain' as const }];
		expect(currentStep(nextSteps(graded, linked, sealed, { ok: true }))).toBeNull();
		expect(currentStep(nextSteps(graded, linked, sealed, { ok: false }))).toBe('verify');
	});
});
