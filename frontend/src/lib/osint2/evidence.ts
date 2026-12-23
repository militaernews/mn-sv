/** The local chain of custody: append-only evidence records linked by hash.
 *
 * Every record carries the SHA-512 of its own content and the hash of the
 * record before it. A verification pass therefore catches both an edited
 * record and a removed one: the first breaks its own hash, the second breaks
 * the `prevSha` link of its successor. */
import { sha512 } from './hash.js';
import type { AdmiraltyGrade, EvidenceArtifact, EvidenceKind } from './types.js';

/** Deterministic JSON: object keys sorted, `undefined` dropped. Two runs over
 *  the same data produce the same bytes, which is what makes a hash checkable. */
export function canonicalJson(value: unknown): string {
	return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(sortValue);
	if (value && typeof value === 'object') {
		const record = value as Record<string, unknown>;
		return Object.fromEntries(
			Object.keys(record)
				.filter((key) => record[key] !== undefined)
				.sort()
				.map((key) => [key, sortValue(record[key])])
		);
	}
	return value;
}

export type EvidenceDraft = Omit<EvidenceArtifact, 'id' | 'sha512' | 'capturedAt'> & {
	capturedAt?: string;
};

export function evidenceId(caseId: string, seq: number): string {
	return `${caseId}:${seq}`;
}

/** The exact text a record's hash is taken over. Exported so a verifier can
 *  recompute it from the stored record without guessing the field order. */
export function hashInput(artifact: EvidenceDraft | EvidenceArtifact): string {
	return canonicalJson({
		caseId: artifact.caseId,
		seq: artifact.seq,
		kind: artifact.kind,
		title: artifact.title,
		target: artifact.target,
		payload: artifact.payload,
		prevSha: artifact.prevSha,
		admiralty: artifact.admiralty,
		capturedAt: artifact.capturedAt
	});
}

/** The next free position in a case's chain. */
export function nextSeq(artifacts: EvidenceArtifact[]): number {
	return artifacts.reduce((max, item) => Math.max(max, item.seq), 0) + 1;
}

/** The hash of the newest record, or '' when the chain is empty. */
export function lastSha(artifacts: EvidenceArtifact[]): string {
	const last = [...artifacts].sort((a, b) => a.seq - b.seq).at(-1);
	return last?.sha512 ?? '';
}

/** Build one sealed record. The caller supplies the previous hash, so the
 *  whole chain is decided by the order the records are written in. */
export async function buildEvidence(draft: EvidenceDraft): Promise<EvidenceArtifact> {
	const capturedAt = draft.capturedAt ?? new Date().toISOString();
	// A copy of the grade: the page hands over a reactive object, which IndexedDB refuses to
	// store. The record would then be missing after a reload and break the chain.
	const admiralty = draft.admiralty && {
		source: draft.admiralty.source,
		credibility: draft.admiralty.credibility
	};
	const complete: EvidenceDraft = { ...draft, admiralty, capturedAt };
	return {
		...complete,
		// Spread last so the optional field is narrowed to the value just set.
		capturedAt,
		id: evidenceId(complete.caseId, complete.seq),
		sha512: await sha512(hashInput(complete))
	};
}

export type ChainCheck =
	{ ok: true; count: number } | { ok: false; seq: number; reason: 'order' | 'link' | 'hash' };

/** Verify every record and the links between them. Stops at the first fault,
 *  which is the record to look at: everything after it inherits the doubt. */
export async function verifyChain(artifacts: EvidenceArtifact[]): Promise<ChainCheck> {
	const ordered = [...artifacts].sort((a, b) => a.seq - b.seq);
	let previous = '';
	for (const [index, artifact] of ordered.entries()) {
		if (artifact.seq !== index + 1) return { ok: false, seq: artifact.seq, reason: 'order' };
		if (artifact.prevSha !== previous) return { ok: false, seq: artifact.seq, reason: 'link' };
		if ((await sha512(hashInput(artifact))) !== artifact.sha512) {
			return { ok: false, seq: artifact.seq, reason: 'hash' };
		}
		previous = artifact.sha512;
	}
	return { ok: true, count: ordered.length };
}

/** A readable snapshot for one record, stored as its payload. */
export function payloadFor(kind: EvidenceKind, data: unknown): string {
	return canonicalJson({ kind, data });
}
