import { describe, expect, test } from 'bun:test';
import {
	buildEvidence,
	canonicalJson,
	lastSha,
	nextSeq,
	payloadFor,
	verifyChain,
	type EvidenceDraft
} from '#lib/osint2/evidence.js';
import { shortHash } from '#lib/osint2/hash.js';
import type { EvidenceArtifact } from '#lib/osint2/types.js';

const draft = (seq: number, prevSha: string, payload = `record ${seq}`): EvidenceDraft => ({
	caseId: 'case-1',
	seq,
	kind: 'note',
	title: `Record ${seq}`,
	target: 'note',
	payload,
	prevSha,
	admiralty: null,
	capturedAt: `2026-01-0${seq}T10:00:00.000Z`
});

describe('canonical JSON', () => {
	test('sorts keys and drops undefined', () => {
		expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
		expect(canonicalJson({ a: 1, gone: undefined })).toBe('{"a":1}');
	});

	test('keeps array order', () => {
		expect(canonicalJson([3, 1, 2])).toBe('[3,1,2]');
	});
});

describe('sealed evidence', () => {
	test('can be stored although the grade comes from a reactive object', async () => {
		const admiralty = new Proxy({ source: 'B', credibility: 2 } as const, {});
		expect(() => structuredClone(admiralty)).toThrow();
		const artifact = await buildEvidence({ ...draft(1, ''), admiralty });
		expect(structuredClone(artifact).admiralty).toEqual({ source: 'B', credibility: 2 });
		expect(await verifyChain([artifact])).toEqual({ ok: true, count: 1 });
	});

	test('builds a record with an id and a 128 hex hash', async () => {
		const artifact = await buildEvidence(draft(1, ''));
		expect(artifact.id).toBe('case-1:1');
		expect(artifact.sha512).toMatch(/^[0-9a-f]{128}$/);
		expect(artifact.prevSha).toBe('');
	});

	test('the same content always hashes the same', async () => {
		const one = await buildEvidence(draft(1, ''));
		const two = await buildEvidence(draft(1, ''));
		expect(one.sha512).toBe(two.sha512);
	});

	test('any changed field changes the hash', async () => {
		const base = await buildEvidence(draft(1, ''));
		expect((await buildEvidence(draft(1, '', 'other payload'))).sha512).not.toBe(base.sha512);
		expect((await buildEvidence(draft(2, ''))).sha512).not.toBe(base.sha512);
	});

	test('field order in the draft does not matter', async () => {
		const a: EvidenceDraft = { ...draft(1, ''), admiralty: { source: 'B', credibility: 2 } };
		const b: EvidenceDraft = JSON.parse(
			JSON.stringify({ admiralty: { credibility: 2, source: 'B' }, ...a })
		);
		expect((await buildEvidence(a)).sha512).toBe((await buildEvidence(b)).sha512);
	});

	test('a payload is a readable canonical snapshot', () => {
		expect(payloadFor('entity', { label: 'Jane', type: 'person' })).toBe(
			'{"data":{"label":"Jane","type":"person"},"kind":"entity"}'
		);
	});

	test('sequence and previous hash follow the chain', async () => {
		const one = await buildEvidence(draft(1, ''));
		const two = await buildEvidence(draft(2, one.sha512));
		expect(nextSeq([two, one])).toBe(3);
		expect(nextSeq([])).toBe(1);
		expect(lastSha([two, one])).toBe(two.sha512);
		expect(lastSha([])).toBe('');
	});

	test('short hashes keep both ends', () => {
		const hash = 'a'.repeat(60) + 'b'.repeat(60) + 'c'.repeat(8);
		expect(shortHash(hash)).toBe(`${'a'.repeat(8)}…${'c'.repeat(8)}`);
		expect(shortHash('abc')).toBe('abc');
	});
});

describe('chain verification', () => {
	const chain = async (): Promise<EvidenceArtifact[]> => {
		const one = await buildEvidence(draft(1, ''));
		const two = await buildEvidence(draft(2, one.sha512));
		const three = await buildEvidence(draft(3, two.sha512));
		return [one, two, three];
	};

	test('an untouched chain verifies', async () => {
		expect(await verifyChain(await chain())).toEqual({ ok: true, count: 3 });
		expect(await verifyChain([])).toEqual({ ok: true, count: 0 });
	});

	test('a removed record breaks the link', async () => {
		const records = await chain();
		const result = await verifyChain([records[0], records[2]]);
		expect(result).toEqual({ ok: false, seq: 3, reason: 'order' });
	});

	test('an edited record breaks its own hash', async () => {
		const records = await chain();
		records[1] = { ...records[1], payload: 'tampered' };
		expect(await verifyChain(records)).toEqual({ ok: false, seq: 2, reason: 'hash' });
	});

	test('a duplicated record breaks the order', async () => {
		const records = await chain();
		expect(await verifyChain([records[0], records[1], records[1]])).toEqual({
			ok: false,
			seq: 2,
			reason: 'order'
		});
	});

	test('a record from another chain breaks the link', async () => {
		const records = await chain();
		const foreign = await buildEvidence(draft(2, 'something else'));
		expect(await verifyChain([records[0], foreign, records[2]])).toEqual({
			ok: false,
			seq: 2,
			reason: 'link'
		});
	});
});
