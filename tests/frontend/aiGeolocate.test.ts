import { describe, expect, test } from 'bun:test';
import { analysisMarkdown, extractJson, normalizeAnalysis } from '#lib/ai/geolocate.js';

const ANSWER = {
	summary: 'A street in Lviv, Ukraine.',
	confidence: 0.72,
	candidates: [
		{
			place: 'Lviv',
			region: 'Lviv Oblast',
			country: 'Ukraine',
			lat: 49.8397,
			lng: 24.0297,
			radiusKm: 5,
			confidence: 0.7,
			evidence: ['Cyrillic street sign', 'tram rails']
		},
		{ place: 'Unpinned place', lat: null, lng: null, confidence: 2, evidence: [] }
	],
	clues: [
		{ kind: 'text', detail: 'Blue enamel street sign' },
		{ kind: 'nonsense', detail: 'Unknown kind' },
		{ kind: 'text', detail: '   ' }
	],
	textFound: ['вул. Шевченка'],
	timeEstimate: 'Late afternoon, long shadows to the east',
	nextSteps: ['Compare the tram network'],
	caveats: ['Could be another city with the same trams']
};

describe('extractJson', () => {
	test('reads a bare object', () => {
		expect(extractJson('{"a": 1}')).toEqual({ a: 1 });
	});

	test('unwraps a code fence', () => {
		expect(extractJson('```json\n{"a": 2}\n```')).toEqual({ a: 2 });
	});

	test('finds the object inside prose', () => {
		expect(extractJson('Here is my answer: {"a": 3} - hope it helps.')).toEqual({ a: 3 });
	});

	test('rejects broken or missing JSON', () => {
		expect(extractJson('no json here')).toBeNull();
		expect(extractJson('{"a": }')).toBeNull();
		expect(extractJson('')).toBeNull();
	});
});

describe('normalizeAnalysis', () => {
	test('keeps a good answer and flags what it clamps', () => {
		const result = normalizeAnalysis(ANSWER)!;
		expect(result.summary).toBe('A street in Lviv, Ukraine.');
		expect(result.confidence).toBe(0.72);
		expect(result.candidates[0]).toMatchObject({
			place: 'Lviv',
			region: 'Lviv Oblast',
			lat: 49.8397,
			lng: 24.0297,
			radiusKm: 5
		});
		// A candidate confidence above 1 is clamped, and a place without a pair has no point.
		expect(result.candidates[1]).toMatchObject({ place: 'Unpinned place', lat: null, lng: null });
		expect(result.candidates[1].confidence).toBe(1);
		// Unknown clue kinds fall back to other; empty details are dropped.
		expect(result.clues).toEqual([
			{ kind: 'text', detail: 'Blue enamel street sign' },
			{ kind: 'other', detail: 'Unknown kind' }
		]);
		expect(result.textFound).toEqual(['вул. Шевченка']);
		expect(result.timeEstimate).toContain('Late afternoon');
		expect(result.nextSteps).toEqual(['Compare the tram network']);
		expect(result.caveats).toHaveLength(1);
	});

	test('clamps coordinates into their ranges', () => {
		const result = normalizeAnalysis({
			summary: 'x',
			candidates: [{ place: 'Far away', lat: 123, lng: -400, radiusKm: 9000, confidence: -3 }]
		})!;
		expect(result.candidates[0]).toMatchObject({
			lat: 90,
			lng: -180,
			radiusKm: 500,
			confidence: 0
		});
	});

	test('caps lists and drops candidates without a place', () => {
		const many = Array.from({ length: 12 }, (_, i) => ({ place: `Place ${i}` }));
		const result = normalizeAnalysis({
			summary: 'x',
			candidates: [{ place: '  ' }, ...many],
			nextSteps: Array.from({ length: 20 }, (_, i) => `step ${i}`)
		})!;
		expect(result.candidates).toHaveLength(6);
		expect(result.nextSteps).toHaveLength(8);
	});

	test('returns null when nothing usable is left', () => {
		expect(normalizeAnalysis({})).toBeNull();
		expect(normalizeAnalysis(null)).toBeNull();
		expect(normalizeAnalysis('text')).toBeNull();
		expect(normalizeAnalysis({ candidates: [{ place: '' }], clues: [{ detail: '' }] })).toBeNull();
	});
});

describe('analysisMarkdown', () => {
	test('carries coordinates, evidence and the machine-output warning', () => {
		const report = analysisMarkdown(normalizeAnalysis(ANSWER)!, {
			provider: 'openrouter',
			model: 'google/gemini-2.5-flash',
			mediaName: 'strike.mp4',
			at: Date.UTC(2026, 11, 20, 12, 0)
		});
		expect(report).toContain('# AI geolocation report');
		expect(report).toContain('49.8397, 24.0297');
		expect(report).toContain('Cyrillic street sign');
		expect(report).toContain('openrouter (google/gemini-2.5-flash)');
		expect(report).toContain('strike.mp4');
		expect(report).toContain('2026-12-20 12:00');
		expect(report).toContain('Machine output - verify every coordinate before publishing.');
	});
});
