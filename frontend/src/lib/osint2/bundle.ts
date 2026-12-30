/** Moving a case between browsers: export and a defensive import.
 *
 * An imported file is untrusted input. Every entity, relation, grade and
 * position is validated and anything malformed is dropped (or the whole file
 * is rejected), so a bad bundle can never leave a case half-broken. */
import { readAdmiralty } from './admiralty.js';
import { isResearchResult } from './research.js';
import { ENTITY_TYPES, RELATION_TYPES } from './types.js';
import type {
	CaseBundle,
	EvidenceArtifact,
	EvidenceKind,
	EntityType,
	OsintCase,
	OsintEdge,
	OsintEntity,
	Provenance,
	ProvenanceKind,
	RelationType,
	ResearchEntry,
	ResearchResult
} from './types.js';

export class BundleError extends Error {
	constructor(readonly code: 'not-json' | 'wrong-format' | 'wrong-version' | 'no-case') {
		super(code);
	}
}

export function bundleOf(osintCase: OsintCase, evidence?: EvidenceArtifact[]): CaseBundle {
	return {
		format: 'mn-osint2',
		version: 1,
		exportedAt: new Date().toISOString(),
		osintCase,
		...(evidence ? { evidence } : {})
	};
}

export function bundleJson(osintCase: OsintCase, evidence?: EvidenceArtifact[]): string {
	return JSON.stringify(bundleOf(osintCase, evidence), null, '\t');
}

const text = (value: unknown, fallback = ''): string =>
	typeof value === 'string' ? value : fallback;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function readProvenance(value: unknown): Provenance[] {
	if (!Array.isArray(value)) return [];
	const kinds: ProvenanceKind[] = ['manual', 'transform', 'capture', 'research', 'import', 'chain'];
	return value.flatMap((item) => {
		if (!isRecord(item)) return [];
		const kind = kinds.includes(item.kind as ProvenanceKind)
			? (item.kind as ProvenanceKind)
			: 'manual';
		return [
			{
				kind,
				label: text(item.label, kind),
				...(typeof item.detail === 'string' ? { detail: item.detail } : {}),
				...(typeof item.confidence === 'number' && Number.isFinite(item.confidence)
					? { confidence: Math.min(1, Math.max(0, item.confidence)) }
					: {}),
				at: text(item.at, new Date(0).toISOString())
			}
		];
	});
}

function readEntity(value: unknown): OsintEntity | null {
	if (!isRecord(value)) return null;
	const id = text(value.id).trim();
	const label = text(value.label).trim();
	const type = ENTITY_TYPES.includes(value.type as EntityType) ? (value.type as EntityType) : null;
	if (!id || !label || !type) return null;
	const fields: Record<string, string> = {};
	if (isRecord(value.fields)) {
		for (const [key, field] of Object.entries(value.fields)) {
			if (typeof field === 'string' || typeof field === 'number') fields[key] = String(field);
		}
	}
	const now = new Date().toISOString();
	return {
		id,
		type,
		label,
		fields,
		notes: text(value.notes),
		admiralty: readAdmiralty(value.admiralty),
		provenance: readProvenance(value.provenance),
		createdAt: text(value.createdAt, now),
		updatedAt: text(value.updatedAt, now)
	};
}

function readEdge(value: unknown, entities: Set<string>): OsintEdge | null {
	if (!isRecord(value)) return null;
	const from = text(value.from);
	const to = text(value.to);
	if (!entities.has(from) || !entities.has(to)) return null;
	const relation = RELATION_TYPES.includes(value.relation as RelationType)
		? (value.relation as RelationType)
		: 'related';
	const confidence =
		typeof value.confidence === 'number' && Number.isFinite(value.confidence)
			? Math.min(1, Math.max(0, value.confidence))
			: 0.7;
	return {
		id: text(value.id) || `edge-${from}-${to}`,
		from,
		to,
		relation,
		confidence,
		notes: text(value.notes),
		provenance: readProvenance(value.provenance),
		createdAt: text(value.createdAt, new Date().toISOString())
	};
}

const EVIDENCE_KINDS: EvidenceKind[] = [
	'entity',
	'edge',
	'capture',
	'chain',
	'research',
	'note',
	'import'
];

function readEvidence(value: unknown, caseId: string): EvidenceArtifact | null {
	if (!isRecord(value)) return null;
	const kind = EVIDENCE_KINDS.includes(value.kind as EvidenceKind)
		? (value.kind as EvidenceKind)
		: 'note';
	const sha512 = text(value.sha512);
	if (!/^[0-9a-f]{128}$/.test(sha512)) return null;
	return {
		id: text(value.id) || `${caseId}:${Number(value.seq) || 0}`,
		caseId,
		seq: Math.max(1, Math.floor(Number(value.seq) || 1)),
		kind,
		title: text(value.title, kind),
		target: text(value.target),
		payload: text(value.payload),
		prevSha: text(value.prevSha),
		sha512,
		admiralty: readAdmiralty(value.admiralty),
		capturedAt: text(value.capturedAt, new Date(0).toISOString())
	};
}

function readResearch(value: unknown, ids: Set<string>, index: number): ResearchEntry | null {
	if (!isRecord(value)) return null;
	const query = text(value.query).trim();
	if (!query) return null;
	const result: ResearchResult = isResearchResult(value.result) ? value.result : 'none';
	const requestedTarget = text(value.targetId);
	const entityId = text(value.entityId);
	return {
		id: text(value.id).trim() || `research-${index + 1}`,
		targetId: ids.has(requestedTarget) ? requestedTarget : '',
		query,
		source: text(value.source).trim() || query,
		url: text(value.url).trim(),
		result,
		note: text(value.note),
		at: text(value.at, new Date(0).toISOString()),
		...(ids.has(entityId) ? { entityId } : {})
	};
}

/** Validate one case object (from a bundle or from older storage). */
export function readCase(value: unknown): OsintCase | null {
	if (!isRecord(value)) return null;
	const id = text(value.id).trim();
	const name = text(value.name).trim();
	if (!id || !name) return null;
	const entities = (Array.isArray(value.entities) ? value.entities : [])
		.map(readEntity)
		.filter((entity): entity is OsintEntity => entity !== null);
	// Two entities with one id would make relations point at a random one.
	const unique = new Map<string, OsintEntity>();
	for (const entity of entities) if (!unique.has(entity.id)) unique.set(entity.id, entity);
	const ids = new Set(unique.keys());
	const edges = (Array.isArray(value.edges) ? value.edges : [])
		.map((edge) => readEdge(edge, ids))
		.filter((edge): edge is OsintEdge => edge !== null);
	const positions: OsintCase['positions'] = {};
	if (isRecord(value.positions)) {
		for (const [entityId, point] of Object.entries(value.positions)) {
			if (!ids.has(entityId) || !isRecord(point)) continue;
			const x = Number(point.x);
			const y = Number(point.y);
			if (Number.isFinite(x) && Number.isFinite(y)) positions[entityId] = { x, y };
		}
	}
	const rawResearch = Array.isArray(value.researchLog) ? value.researchLog : [];
	const researchLog: ResearchEntry[] = [];
	const researchIds = new Set<string>();
	for (const [index, item] of rawResearch.entries()) {
		const entry = readResearch(item, ids, index);
		if (!entry || researchIds.has(entry.id)) continue;
		researchIds.add(entry.id);
		researchLog.push(entry);
	}
	return {
		id,
		name,
		description: text(value.description),
		entities: [...unique.values()],
		edges,
		positions,
		researchLog,
		createdAt: text(value.createdAt, new Date().toISOString()),
		updatedAt: text(value.updatedAt, new Date().toISOString())
	};
}

export interface ReadBundleResult {
	osintCase: OsintCase;
	evidence: EvidenceArtifact[];
	exportedAt: string;
}

/** Parse an exported file. Throws `BundleError` with a code the UI can translate. */
export function readBundle(source: string): ReadBundleResult {
	let value: unknown;
	try {
		value = JSON.parse(source);
	} catch {
		throw new BundleError('not-json');
	}
	if (!isRecord(value) || value.format !== 'mn-osint2') throw new BundleError('wrong-format');
	if (Number(value.version) !== 1) throw new BundleError('wrong-version');
	const osintCase = readCase(value.osintCase);
	if (!osintCase) throw new BundleError('no-case');
	const evidence = (Array.isArray(value.evidence) ? value.evidence : [])
		.map((item) => readEvidence(item, osintCase.id))
		.filter((item): item is EvidenceArtifact => item !== null);
	return {
		osintCase,
		evidence,
		exportedAt: text(value.exportedAt, new Date().toISOString())
	};
}
