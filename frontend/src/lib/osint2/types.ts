/** OSINT workspace: entities, relations, Admiralty grading and the evidence chain.
 *
 * Adapted from the Ghostint OSINT tracker, rebuilt around what this repo already
 * has: Svelte 5, IndexedDB in the browser, and a small server endpoint for page
 * captures. Everything here is plain data, so it can be stored, hashed and
 * imported without a database. */

export type EntityType =
	| 'person'
	| 'organization'
	| 'username'
	| 'email'
	| 'phone'
	| 'domain'
	| 'url'
	| 'ip'
	| 'asn'
	| 'location'
	| 'coordinates'
	| 'hash'
	| 'crypto'
	| 'iban'
	| 'document'
	| 'event'
	| 'note';

export const ENTITY_TYPES: EntityType[] = [
	'person',
	'organization',
	'username',
	'email',
	'phone',
	'domain',
	'url',
	'ip',
	'asn',
	'location',
	'coordinates',
	'hash',
	'crypto',
	'iban',
	'document',
	'event',
	'note'
];

export const ENTITY_COLORS: Record<EntityType, string> = {
	person: '#f59e0b',
	organization: '#0ea5e9',
	username: '#8b5cf6',
	email: '#f59e0b',
	phone: '#a855f7',
	domain: '#0ea5e9',
	url: '#38bdf8',
	ip: '#ef4444',
	asn: '#fb7185',
	location: '#10b981',
	coordinates: '#14b8a6',
	hash: '#a3e635',
	crypto: '#fbbf24',
	iban: '#34d399',
	document: '#94a3b8',
	event: '#a78bfa',
	note: '#64748b'
};

/** Extra fields offered per type. Free-form pairs can always be added. */
export const ENTITY_FIELDS: Record<EntityType, { key: string; label: string }[]> = {
	person: [
		{ key: 'dob', label: 'Date of birth' },
		{ key: 'nationality', label: 'Nationality' },
		{ key: 'occupation', label: 'Occupation' },
		{ key: 'address', label: 'Address' },
		{ key: 'aliases', label: 'Aliases' }
	],
	organization: [
		{ key: 'industry', label: 'Industry' },
		{ key: 'website', label: 'Website' },
		{ key: 'founded', label: 'Founded' },
		{ key: 'country', label: 'Country' },
		{ key: 'employees', label: 'Employees' }
	],
	username: [
		{ key: 'platform', label: 'Platform' },
		{ key: 'realName', label: 'Real name' },
		{ key: 'url', label: 'Profile URL' },
		{ key: 'followers', label: 'Followers' }
	],
	email: [
		{ key: 'provider', label: 'Provider' },
		{ key: 'breach', label: 'Breach' },
		{ key: 'firstName', label: 'First name' },
		{ key: 'lastName', label: 'Last name' }
	],
	phone: [
		{ key: 'carrier', label: 'Carrier' },
		{ key: 'country', label: 'Country' },
		{ key: 'location', label: 'Location' },
		{ key: 'type', label: 'Type' }
	],
	domain: [
		{ key: 'registrar', label: 'Registrar' },
		{ key: 'created', label: 'Created' },
		{ key: 'expires', label: 'Expires' },
		{ key: 'registrant', label: 'Registrant' },
		{ key: 'nameservers', label: 'Nameservers' }
	],
	url: [
		{ key: 'status', label: 'HTTP status' },
		{ key: 'server', label: 'Server' },
		{ key: 'ip', label: 'Resolved IP' },
		{ key: 'title', label: 'Page title' }
	],
	ip: [
		{ key: 'asn', label: 'ASN' },
		{ key: 'isp', label: 'ISP' },
		{ key: 'country', label: 'Country' },
		{ key: 'city', label: 'City' },
		{ key: 'org', label: 'Organization' }
	],
	asn: [
		{ key: 'number', label: 'AS number' },
		{ key: 'holder', label: 'AS holder' },
		{ key: 'country', label: 'Country' },
		{ key: 'prefixes', label: 'Prefixes' }
	],
	location: [
		{ key: 'address', label: 'Address' },
		{ key: 'lat', label: 'Latitude' },
		{ key: 'lng', label: 'Longitude' },
		{ key: 'country', label: 'Country' },
		{ key: 'city', label: 'City' }
	],
	coordinates: [
		{ key: 'lat', label: 'Latitude' },
		{ key: 'lng', label: 'Longitude' },
		{ key: 'accuracy', label: 'Accuracy (m)' },
		{ key: 'address', label: 'Address' },
		{ key: 'source', label: 'Coordinate source' }
	],
	hash: [
		{ key: 'algorithm', label: 'Algorithm' },
		{ key: 'value', label: 'Hash value' },
		{ key: 'fileType', label: 'File type' },
		{ key: 'source', label: 'Source' }
	],
	crypto: [
		{ key: 'blockchain', label: 'Blockchain' },
		{ key: 'balance', label: 'Balance' },
		{ key: 'txCount', label: 'Transactions' },
		{ key: 'firstSeen', label: 'First seen' }
	],
	iban: [
		{ key: 'bank', label: 'Bank name' },
		{ key: 'bic', label: 'BIC / SWIFT' },
		{ key: 'country', label: 'Country' },
		{ key: 'holder', label: 'Account holder' }
	],
	document: [
		{ key: 'kind', label: 'Kind' },
		{ key: 'issuedBy', label: 'Issued by' },
		{ key: 'date', label: 'Date' },
		{ key: 'reference', label: 'Reference' }
	],
	event: [
		{ key: 'date', label: 'Date' },
		{ key: 'place', label: 'Place' },
		{ key: 'kind', label: 'Kind' },
		{ key: 'people', label: 'Participants' },
		{ key: 'source', label: 'Source' }
	],
	note: []
};

/* ------------------------------------------------------------------ *
 * Admiralty (NATO) grading: source reliability A–F × information
 * credibility 1–6. The analyst sets it; it is never computed.
 * ------------------------------------------------------------------ */

export type AdmiraltySource = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type AdmiraltyCredibility = 1 | 2 | 3 | 4 | 5 | 6;

export interface AdmiraltyGrade {
	source: AdmiraltySource;
	credibility: AdmiraltyCredibility;
}

export type RelationType =
	| 'related'
	| 'owns'
	| 'operates'
	| 'communicates'
	| 'hosts'
	| 'uses'
	| 'member'
	| 'alias'
	| 'located'
	| 'family'
	| 'resides'
	| 'works'
	| 'mentioned'
	| 'paid'
	| 'sameAs'
	| 'evidence';

export const RELATION_TYPES: RelationType[] = [
	'related',
	'owns',
	'operates',
	'communicates',
	'hosts',
	'uses',
	'member',
	'alias',
	'located',
	'family',
	'resides',
	'works',
	'mentioned',
	'paid',
	'sameAs',
	'evidence'
];

export const RELATION_COLORS: Record<RelationType, string> = {
	related: '#64748b',
	owns: '#f59e0b',
	operates: '#0ea5e9',
	communicates: '#8b5cf6',
	hosts: '#22d3ee',
	uses: '#a3e635',
	member: '#f472b6',
	alias: '#fb7185',
	located: '#10b981',
	family: '#f97316',
	resides: '#14b8a6',
	works: '#eab308',
	mentioned: '#94a3b8',
	paid: '#22c55e',
	sameAs: '#a855f7',
	evidence: '#ef4444'
};

/** Where a fact came from. Every entity and every relation carries its own list. */
export type ProvenanceKind = 'manual' | 'transform' | 'capture' | 'research' | 'import' | 'chain';

export interface Provenance {
	kind: ProvenanceKind;
	/** Human-readable origin: a transform id, the captured URL, an import name. */
	label: string;
	/** Optional extra detail, e.g. the source entity a finding came from. */
	detail?: string;
	/** Confidence of the origin, 0–1. Absent for a manual entry. */
	confidence?: number;
	/** ISO timestamp of when the fact was observed. */
	at: string;
}

export interface OsintEntity {
	id: string;
	type: EntityType;
	label: string;
	fields: Record<string, string>;
	notes: string;
	admiralty: AdmiraltyGrade | null;
	provenance: Provenance[];
	createdAt: string;
	updatedAt: string;
}

export interface OsintEdge {
	id: string;
	from: string;
	to: string;
	relation: RelationType;
	confidence: number;
	notes: string;
	provenance: Provenance[];
	createdAt: string;
}

export interface Point {
	x: number;
	y: number;
}

export type ResearchResult = 'hit' | 'none' | 'collision' | 'blocked' | 'disproven';

export const RESEARCH_RESULTS: ResearchResult[] = [
	'hit',
	'none',
	'collision',
	'blocked',
	'disproven'
];

/** One attempt of a deep research pass: what was asked, where, and what came back. */
export interface ResearchEntry {
	id: string;
	/** The anchor entity the check belongs to; empty when it belonged to the whole case. */
	targetId: string;
	query: string;
	source: string;
	url: string;
	result: ResearchResult;
	note: string;
	at: string;
	/** The entity made from a hit, so the same result is not added twice. */
	entityId?: string;
}

/** One investigation. Everything a case needs is in this object, so export is a copy. */
export interface OsintCase {
	id: string;
	name: string;
	description: string;
	entities: OsintEntity[];
	edges: OsintEdge[];
	/** Canvas positions the analyst moved, by entity id. */
	positions: Record<string, Point>;
	/** Every query and manual check of the case, including negative results. */
	researchLog: ResearchEntry[];
	createdAt: string;
	updatedAt: string;
}

/** A case as the list needs it, without loading every entity. */
export interface CaseSummary {
	id: string;
	name: string;
	entities: number;
	edges: number;
	evidence: number;
	updatedAt: string;
}

export type EvidenceKind = 'entity' | 'edge' | 'capture' | 'chain' | 'research' | 'note' | 'import';

/** One record of the local chain of custody.
 *
 * Records are append-only: `seq` counts up per case and `prevSha` links each
 * record to the one before it, so deleting or editing a record in the middle
 * breaks the chain at a checkable point. `sha512` covers everything else. */
export interface EvidenceArtifact {
	id: string;
	caseId: string;
	seq: number;
	kind: EvidenceKind;
	title: string;
	/** What it is about: an entity id, a captured URL, a chain of entity ids. */
	target: string;
	/** Canonical snapshot text the hash was taken over. */
	payload: string;
	prevSha: string;
	sha512: string;
	admiralty: AdmiraltyGrade | null;
	capturedAt: string;
}

/** What a transform proposes, before the analyst adds it to the graph. */
export interface Finding {
	/** Stable key inside one transform run, used to dedupe proposals. */
	key: string;
	type: EntityType;
	label: string;
	confidence: number;
	/** Message key of the note, translated by the UI (never stored raw). */
	noteKey: string;
	noteParams?: Record<string, string>;
	fields: Record<string, string>;
	/** A ready-made external link, when the finding is a profile or lookup. */
	url?: string;
	transformId: string;
}

/** Result of a page capture from the server endpoint. */
export interface CapturePage {
	finalUrl: string;
	title: string;
	status: number;
	contentType: string;
	html: string;
	text: string[];
	meta: Record<string, string>;
	links: string[];
	images: string[];
	bytes: number;
	elapsedMs: number;
	truncated: boolean;
	redirects: string[];
	capturedAt: string;
}

/** A bundle for moving a case (and optionally its evidence) to another browser. */
export interface CaseBundle {
	format: 'mn-osint2';
	version: 1;
	exportedAt: string;
	osintCase: OsintCase;
	evidence?: EvidenceArtifact[];
}
