import { describe, expect, test } from 'bun:test';
import {
	buildResearchPlan,
	isResearchResult,
	previousAttempt,
	searchVariants
} from '#lib/osint2/research.js';
import { caseReport, type ReportLabels } from '#lib/osint2/report.js';
import type { EntityType, OsintCase, ResearchEntry } from '#lib/osint2/types.js';

const entity = (type: EntityType, label: string, fields: Record<string, string> = {}) => ({
	id: 'e1',
	type,
	label,
	fields
});

describe('research variants', () => {
	test('keeps the label first and adds type-specific forms', () => {
		expect(searchVariants(entity('username', '@Front_Watch'))).toEqual([
			'@Front_Watch',
			'Front_Watch',
			'front_watch',
			'@front_watch'
		]);
		expect(searchVariants(entity('domain', 'https://www.News.Example.org/a'))).toEqual([
			'https://www.News.Example.org/a',
			'news.example.org',
			'example.org',
			'https://www.news.example.org/a'
		]);
		expect(searchVariants(entity('person', 'Josef Huber'))).toEqual([
			'Josef Huber',
			'Huber Josef',
			'josef huber'
		]);
	});

	test('folds diacritics and umlauts without duplicating', () => {
		const variants = searchVariants(entity('person', 'Müller'));
		expect(variants).toContain('Mueller');
		const accents = searchVariants(entity('person', 'José'));
		expect(accents).toContain('Jose');
	});

	test('handles phone and email values and empty labels', () => {
		expect(searchVariants(entity('phone', '+49 30 12345678'))).toContain('493012345678');
		expect(searchVariants(entity('email', 'office@haulage.example'))).toEqual([
			'office@haulage.example',
			'office',
			'haulage.example'
		]);
		expect(searchVariants(entity('note', '   '))).toEqual([]);
	});

	test('stays bounded', () => {
		const variants = searchVariants(entity('url', 'https://www.sub.example.co.uk/path?x=1'), 3);
		expect(variants).toHaveLength(3);
	});
});

describe('research plan', () => {
	test('builds deterministic queries and manual targets for a person', () => {
		const plan = buildResearchPlan(entity('person', 'Jane Doe'));
		expect(plan).toEqual(buildResearchPlan(entity('person', 'Jane Doe')));
		expect(plan.variants[0]).toBe('Jane Doe');
		const google = plan.queries.find((row) => row.source === 'Google');
		expect(google?.query).toBe('"Jane Doe"');
		expect(google?.url).toBe('https://www.google.com/search?q=%22Jane%20Doe%22');
		expect(plan.queries.some((row) => row.source === 'Wikipedia')).toBe(true);
		expect(plan.queries.some((row) => row.source === 'LinkedIn' && row.access === 'limited')).toBe(
			true
		);
		expect(plan.targets.map((target) => target.labelKey)).toContain('osintResearchTargetRecords');
		expect(plan.targets.map((target) => target.labelKey)).toContain('osintResearchTargetWayback');
	});

	test('routes technical entities to their lookups', () => {
		const domain = buildResearchPlan(entity('domain', 'example.org'));
		expect(domain.queries.map((row) => row.source)).toEqual(
			expect.arrayContaining(['Google', 'Bing', 'DuckDuckGo', 'crt.sh', 'who.is', 'VirusTotal'])
		);
		expect(domain.queries.find((row) => row.source === 'crt.sh')?.url).toContain('example.org');

		const username = buildResearchPlan(entity('username', '@analyst'));
		expect(username.queries.find((row) => row.source === 'GitHub')?.url).toBe(
			'https://github.com/analyst'
		);
		expect(username.queries.find((row) => row.source === 'Telegram')?.url).toBe(
			'https://t.me/analyst'
		);

		const ip = buildResearchPlan(entity('ip', '203.0.113.9'));
		expect(ip.queries.map((row) => row.source)).toContain('Shodan');
		expect(ip.queries.every((row) => row.id && row.variant)).toBe(true);
	});

	test('uses coordinates on the map lookups and keeps unique URLs', () => {
		const plan = buildResearchPlan(entity('coordinates', '52.52, 13.405'));
		const maps = plan.queries.filter((row) => row.group === 'map');
		expect(maps.map((row) => row.source)).toEqual(
			expect.arrayContaining(['OpenStreetMap', 'Google Maps', 'Bing Maps'])
		);
		expect(new Set(plan.queries.map((row) => row.url)).size).toBe(plan.queries.length);
		expect(new Set(plan.queries.map((row) => row.id)).size).toBe(plan.queries.length);
	});
});

describe('research log', () => {
	const entry = (partial: Partial<ResearchEntry>): ResearchEntry => ({
		id: 'r1',
		targetId: 'e1',
		query: 'Jane Doe',
		source: 'Google',
		url: '',
		result: 'none',
		note: '',
		at: '2026-12-30T10:00:00.000Z',
		...partial
	});

	test('recognises the five results', () => {
		for (const value of ['hit', 'none', 'collision', 'blocked', 'disproven']) {
			expect(isResearchResult(value)).toBe(true);
		}
		expect(isResearchResult('maybe')).toBe(false);
	});

	test('finds an earlier attempt regardless of case and spacing', () => {
		const log = [
			entry({ id: 'r1', query: 'Jane  Doe', source: 'Google', result: 'none' }),
			entry({ id: 'r2', query: 'Other', source: 'Bing' })
		];
		expect(
			previousAttempt(log, { targetId: 'e1', query: 'jane doe', source: ' google ' })?.id
		).toBe('r1');
		expect(
			previousAttempt(log, { targetId: 'other', query: 'jane doe', source: 'google' })
		).toBeNull();
		expect(previousAttempt(log, { query: 'Other', source: 'Bing' })?.id).toBe('r2');
		expect(previousAttempt(log, { query: '', source: '' })).toBeNull();
	});
});

describe('research in the report', () => {
	const labels: ReportLabels = {
		generated: () => 'generated',
		entities: 'Entities',
		relations: 'Relations',
		evidence: 'Evidence',
		research: 'Research log',
		noEntities: 'No entities',
		noEvidence: 'No evidence',
		noResearch: 'No research',
		result: (result) => `RESULT:${result}`,
		type: (type) => type,
		relation: (relation) => relation,
		grade: (code) => code,
		ungraded: 'ungraded',
		fields: 'Fields',
		notes: 'Notes',
		links: 'Links',
		weakest: (code) => code,
		confidence: (percent) => `${percent}%`,
		chainNone: 'none',
		chainFrom: (from, to) => `${from} to ${to}`,
		verified: 'verified',
		notVerified: 'not verified'
	};

	const osintCase: OsintCase = {
		id: 'case-1',
		name: 'Case',
		description: '',
		entities: [
			{
				id: 'e1',
				type: 'person',
				label: 'Jane Doe',
				fields: {},
				notes: '',
				admiralty: null,
				provenance: [],
				createdAt: '2026-01-01T00:00:00.000Z',
				updatedAt: '2026-01-01T00:00:00.000Z'
			}
		],
		edges: [],
		positions: {},
		researchLog: [
			{
				id: 'r1',
				targetId: 'e1',
				query: '"Jane Doe"',
				source: 'Google',
				url: 'https://www.google.com/search?q=Jane',
				result: 'none',
				note: 'Only namesakes.',
				at: '2026-12-30T10:00:00.000Z'
			}
		],
		createdAt: '2026-01-01T00:00:00.000Z',
		updatedAt: '2026-01-01T00:00:00.000Z'
	};

	test('lists negative results with source, query, target and note', () => {
		const report = caseReport({ osintCase, evidence: [], labels, at: '2026-12-30T12:00:00.000Z' });
		expect(report).toContain('## Research log');
		expect(report).toContain('**RESULT:none**');
		expect(report).toContain('[Google](https://www.google.com/search?q=Jane)');
		expect(report).toContain('`"Jane Doe"`');
		expect(report).toContain('→ Jane Doe');
		expect(report).toContain('Only namesakes.');
	});

	test('says when nothing was logged', () => {
		const report = caseReport({
			osintCase: { ...osintCase, researchLog: [] },
			evidence: [],
			labels
		});
		expect(report).toContain('No research');
	});
});
