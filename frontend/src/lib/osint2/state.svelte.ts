/** The osint2 workspace state: cases, the open graph, and its evidence chain.
 *
 * One store for the whole tool, in the style of the other app stores here.
 * Every change is saved locally (IndexedDB, debounced) and the meaningful ones
 * are sealed into the evidence chain, so the graph and its proof never drift
 * apart. Writes to the chain are queued: the hash of a record depends on the
 * one before it, and two parallel writes would fork it.
 */
import {
	buildEvidence,
	lastSha,
	nextSeq,
	payloadFor,
	type ChainCheck,
	type EvidenceDraft
} from './evidence.js';
import { findEntity, newId, type ProofPath } from './graph.js';
import { isResearchResult } from './research.js';
import type { CaseSeed } from './example.js';
import { noteText } from './wording.js';
import * as storage from './storage.js';
import type {
	AdmiraltyGrade,
	CaseSummary,
	EvidenceArtifact,
	EvidenceKind,
	Finding,
	OsintCase,
	OsintEdge,
	OsintEntity,
	Point,
	Provenance,
	RelationType,
	ResearchEntry,
	ResearchResult
} from './types.js';

export interface NewEntity {
	type: OsintEntity['type'];
	label: string;
	fields?: Record<string, string>;
	notes?: string;
	admiralty?: AdmiraltyGrade | null;
	provenance?: Provenance[];
}

export interface NewEdge {
	from: string;
	to: string;
	relation: RelationType;
	confidence?: number;
	notes?: string;
	provenance?: Provenance[];
}

const now = () => new Date().toISOString();

function emptyCase(name: string): OsintCase {
	const stamp = now();
	return {
		id: newId('case'),
		name,
		description: '',
		entities: [],
		edges: [],
		positions: {},
		researchLog: [],
		createdAt: stamp,
		updatedAt: stamp
	};
}

function provenance(
	kind: Provenance['kind'],
	label: string,
	detail?: string,
	confidence?: number
): Provenance {
	return {
		kind,
		label,
		...(detail ? { detail } : {}),
		...(confidence !== undefined ? { confidence } : {}),
		at: now()
	};
}

class OsintStore {
	ready = $state(false);
	/** True when IndexedDB was refused and the case only lives in memory. */
	degraded = $state(false);
	cases = $state<CaseSummary[]>([]);
	active = $state<OsintCase | null>(null);
	evidence = $state<EvidenceArtifact[]>([]);
	/** Last chain check, cleared whenever the chain grows. */
	chainCheck = $state<ChainCheck | null>(null);
	/** Last proof chain looked at, offered to the report. */
	lastChain = $state<ProofPath | null>(null);
	selectedId = $state<string | null>(null);
	/** The two ends of the proof chain, kept while other panels are open. */
	chainFrom = $state('');
	chainTo = $state('');

	#queue: Promise<void> = Promise.resolve();
	#saveTimer: ReturnType<typeof setTimeout> | undefined;
	#loaded = false;

	/** Read the stored cases once and open the newest. */
	async load(): Promise<void> {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		this.cases = await storage.listCases();
		this.degraded = storage.isStorageDegraded();
		this.ready = true;
		const first = this.cases[0];
		if (first) await this.open(first.id);
	}

	async refreshCases(): Promise<void> {
		this.cases = await storage.listCases();
		this.degraded = storage.isStorageDegraded();
	}

	async open(id: string): Promise<void> {
		// A change made a moment ago still belongs to the case that is being left.
		await this.#saveNow();
		const found = await storage.readCase(id);
		if (!found) return;
		this.active = found;
		this.selectedId = found.entities[0]?.id ?? null;
		this.evidence = await storage.listEvidence(id);
		this.chainCheck = null;
		this.lastChain = null;
		this.chainFrom = '';
		this.chainTo = '';
		this.degraded = storage.isStorageDegraded();
	}

	async create(name: string): Promise<OsintCase> {
		const trimmed = name.trim();
		const created = emptyCase(trimmed || 'New case');
		await storage.writeCase(created);
		await this.refreshCases();
		await this.open(created.id);
		return created;
	}

	/** Create a case that starts with these entities and relations, each of them sealed. */
	async createFrom(seed: CaseSeed, ask?: { from: string; to: string }): Promise<void> {
		await this.create(seed.name);
		const ids = new Map<string, string>();
		for (const { key, point, ...entity } of seed.entities) {
			const { id } = await this.addEntity(entity);
			ids.set(key, id);
			this.moveEntity(id, point);
		}
		for (const { from, to, ...edge } of seed.edges) {
			const [source, target] = [ids.get(from), ids.get(to)];
			if (source && target) await this.addEdge({ from: source, to: target, ...edge });
		}
		this.chainFrom = ids.get(ask?.from ?? '') ?? '';
		this.chainTo = ids.get(ask?.to ?? '') ?? '';
		this.selectedId = this.chainFrom || (this.active?.entities[0]?.id ?? null);
	}

	/** Delete a case with its evidence. Returns the way back. */
	async removeCase(id: string): Promise<() => Promise<void>> {
		// Records still being sealed would otherwise be written for a case that is gone.
		await this.#queue;
		if (this.active?.id === id) await this.#saveNow();
		const before = await storage.readCase(id);
		const evidence = await storage.listEvidence(id);
		await storage.removeCase(id);
		if (this.active?.id === id) {
			this.active = null;
			this.evidence = [];
			this.selectedId = null;
		}
		await this.refreshCases();
		const next = this.cases[0];
		if (!this.active && next) await this.open(next.id);
		return async () => {
			if (!before) return;
			await storage.writeCase(before);
			await storage.writeEvidenceMany(evidence);
			await this.refreshCases();
			await this.open(id);
		};
	}

	async rename(name: string): Promise<void> {
		if (!this.active) return;
		this.active.name = name.trim() || this.active.name;
		this.#touch();
		this.#scheduleSave();
	}

	async setDescription(description: string): Promise<void> {
		if (!this.active) return;
		this.active.description = description;
		this.#touch();
		this.#scheduleSave();
	}

	/* ---------------- Graph ---------------- */

	/** Add an entity, or merge into the one with the same type and label. */
	async addEntity(input: NewEntity): Promise<OsintEntity> {
		const active = this.#activeOrThrow();
		const label = input.label.trim();
		if (!label) throw new Error('empty label');
		const twin = findEntity(active.entities, input.type, label);
		if (twin) {
			const merged: OsintEntity = {
				...twin,
				fields: { ...twin.fields, ...(input.fields ?? {}) },
				notes: [twin.notes, input.notes].filter(Boolean).join('\n'),
				admiralty: input.admiralty ?? twin.admiralty,
				provenance: [...twin.provenance, ...(input.provenance ?? [])],
				updatedAt: now()
			};
			this.#replaceEntity(merged);
			this.selectedId = merged.id;
			this.#touch();
			this.#recordEntity(merged);
			return merged;
		}
		const stamp = now();
		const entity: OsintEntity = {
			id: newId('entity'),
			type: input.type,
			label,
			fields: input.fields ?? {},
			notes: input.notes ?? '',
			admiralty: input.admiralty ?? null,
			provenance: input.provenance ?? [provenance('manual', 'workspace')],
			createdAt: stamp,
			updatedAt: stamp
		};
		active.entities = [...active.entities, entity];
		this.selectedId = entity.id;
		this.#touch();
		this.#recordEntity(entity);
		return entity;
	}

	async updateEntity(
		id: string,
		patch: Partial<Omit<OsintEntity, 'id' | 'createdAt'>>
	): Promise<void> {
		const active = this.#activeOrThrow();
		const current = active.entities.find((entity) => entity.id === id);
		if (!current) return;
		const next: OsintEntity = { ...current, ...patch, id, updatedAt: now() };
		this.#replaceEntity(next);
		this.#touch();
		this.#recordEntity(next);
	}

	async setGrade(id: string, admiralty: AdmiraltyGrade | null): Promise<void> {
		await this.updateEntity(id, { admiralty });
	}

	/** Remove an entity with its relations. Returns the way back; both are sealed. */
	async removeEntity(id: string): Promise<() => void> {
		const active = this.#activeOrThrow();
		const removed = active.entities.find((entity) => entity.id === id);
		const relations = active.edges.filter((edge) => edge.from === id || edge.to === id);
		const position = active.positions[id];
		active.entities = active.entities.filter((entity) => entity.id !== id);
		active.edges = active.edges.filter((edge) => edge.from !== id && edge.to !== id);
		delete active.positions[id];
		if (this.selectedId === id) this.selectedId = active.entities[0]?.id ?? null;
		if (this.chainFrom === id) this.chainFrom = '';
		if (this.chainTo === id) this.chainTo = '';
		this.#touch();
		if (!removed) return () => {};
		this.#record('note', `Removed entity ${removed.label}`, id, {
			removed: { id, type: removed.type, label: removed.label }
		});
		return () => {
			const open = this.active;
			if (open?.id !== active.id || open.entities.some((entity) => entity.id === id)) return;
			const known = new Set([id, ...open.entities.map((entity) => entity.id)]);
			open.entities = [...open.entities, removed];
			const back = relations.filter((edge) => known.has(edge.from) && known.has(edge.to));
			open.edges = [...open.edges, ...back];
			if (position) open.positions = { ...open.positions, [id]: position };
			this.selectedId = id;
			this.#touch();
			this.#recordEntity(removed);
			for (const edge of back) this.#recordEdge(edge);
		};
	}

	async addEdge(input: NewEdge): Promise<OsintEdge | null> {
		const active = this.#activeOrThrow();
		if (input.from === input.to) return null;
		const twin = active.edges.find(
			(edge) => edge.from === input.from && edge.to === input.to && edge.relation === input.relation
		);
		if (twin) return twin;
		const edge: OsintEdge = {
			id: newId('edge'),
			from: input.from,
			to: input.to,
			relation: input.relation,
			confidence: Math.min(1, Math.max(0, input.confidence ?? 0.7)),
			notes: input.notes ?? '',
			provenance: input.provenance ?? [provenance('manual', 'workspace')],
			createdAt: now()
		};
		active.edges = [...active.edges, edge];
		this.#touch();
		this.#recordEdge(edge);
		return edge;
	}

	async updateEdge(
		id: string,
		patch: Partial<Pick<OsintEdge, 'relation' | 'confidence' | 'notes'>>
	): Promise<void> {
		const active = this.#activeOrThrow();
		const current = active.edges.find((edge) => edge.id === id);
		if (!current) return;
		const next = { ...current, ...patch };
		active.edges = active.edges.map((edge) => (edge.id === id ? next : edge));
		this.#touch();
		this.#recordEdge(next);
	}

	async removeEdge(id: string): Promise<void> {
		const active = this.#activeOrThrow();
		const removed = active.edges.find((edge) => edge.id === id);
		active.edges = active.edges.filter((edge) => edge.id !== id);
		this.#touch();
		if (removed) {
			this.#record('note', `Removed relation ${removed.relation}`, id, { removed });
		}
	}

	/** Persist a node the analyst dragged. Not evidence: the position says
	 *  nothing about the facts, so it does not enter the chain. */
	moveEntity(id: string, point: Point): void {
		if (!this.active) return;
		this.active.positions = { ...this.active.positions, [id]: point };
		this.#touch();
		this.#scheduleSave();
	}

	/** Add a transform proposal and link it to where it came from. */
	async addFinding(sourceId: string, finding: Finding): Promise<OsintEntity> {
		const source = this.#activeOrThrow().entities.find((entity) => entity.id === sourceId);
		const note = noteText(finding);
		const entity = await this.addEntity({
			type: finding.type,
			label: finding.label,
			fields: finding.fields,
			notes: note,
			provenance: [provenance('transform', finding.transformId, source?.label, finding.confidence)]
		});
		if (sourceId) {
			await this.addEdge({
				from: sourceId,
				to: entity.id,
				relation: 'related',
				confidence: finding.confidence,
				provenance: [
					provenance('transform', finding.transformId, source?.label, finding.confidence)
				]
			});
		}
		return entity;
	}

	/** Add several findings from a pasted text, with no source entity. */
	async addFindings(findings: Finding[]): Promise<number> {
		let added = 0;
		for (const finding of findings) {
			await this.addEntity({
				type: finding.type,
				label: finding.label,
				fields: finding.fields,
				notes: noteText(finding),
				provenance: [provenance('transform', finding.transformId, undefined, finding.confidence)]
			});
			added++;
		}
		return added;
	}

	/* ---------------- Evidence ---------------- */

	async recordCapture(
		title: string,
		target: string,
		capture: unknown,
		admiralty: AdmiraltyGrade | null = null
	): Promise<void> {
		await this.#record('capture', title, target, capture, admiralty);
	}

	async recordChain(title: string, target: string, chain: unknown): Promise<void> {
		await this.#record('chain', title, target, chain);
	}

	async recordNote(title: string, data: unknown): Promise<void> {
		await this.#record('note', title, 'note', data);
	}

	/** Append one research attempt, including its negative result, and seal it. */
	async recordResearch(input: {
		targetId: string;
		query: string;
		source: string;
		url?: string;
		result: ResearchResult;
		note?: string;
	}): Promise<ResearchEntry | null> {
		const active = this.#activeOrThrow();
		const query = input.query.trim();
		if (!query) return null;
		const entry: ResearchEntry = {
			id: newId('research'),
			targetId: input.targetId,
			query,
			source: input.source.trim(),
			url: input.url?.trim() ?? '',
			result: isResearchResult(input.result) ? input.result : 'none',
			note: input.note?.trim() ?? '',
			at: now()
		};
		active.researchLog = [...(active.researchLog ?? []), entry];
		this.#touch();
		await this.#record(
			'research',
			`Research ${entry.result}: ${entry.query}`,
			entry.targetId || 'case',
			entry
		);
		return entry;
	}

	/** Turn a logged hit into an entity with a provenance link to the anchor. */
	async addResearchEntity(entryId: string): Promise<OsintEntity | null> {
		const active = this.#activeOrThrow();
		const entry = (active.researchLog ?? []).find((item) => item.id === entryId);
		if (!entry) return null;
		const existing = entry.entityId
			? active.entities.find((entity) => entity.id === entry.entityId)
			: undefined;
		if (existing) return existing;
		const anchor = active.entities.find((entity) => entity.id === entry.targetId);
		const url = entry.url.trim();
		const entity = await this.addEntity({
			type: url ? 'url' : 'document',
			label: url || entry.source || entry.query,
			notes: [entry.source, entry.query, entry.note].filter(Boolean).join('\n'),
			provenance: [
				provenance('research', entry.source || 'research', anchor?.label || entry.query, 0.5)
			]
		});
		if (anchor) {
			await this.addEdge({
				from: entity.id,
				to: anchor.id,
				relation: 'evidence',
				confidence: 0.6,
				notes: entry.query,
				provenance: [provenance('research', entry.source || 'research', entry.query, 0.6)]
			});
		}
		active.researchLog = (active.researchLog ?? []).map((item) =>
			item.id === entry.id ? { ...item, entityId: entity.id } : item
		);
		this.#touch();
		return entity;
	}

	/** Check every record and its link to the previous one. */
	async verifyEvidence(): Promise<ChainCheck> {
		const { verifyChain } = await import('./evidence.js');
		this.chainCheck = await verifyChain(this.evidence);
		return this.chainCheck;
	}

	/* ---------------- Import / export ---------------- */

	async exportActive(withEvidence: boolean): Promise<string> {
		const { bundleJson } = await import('./bundle.js');
		const active = this.#activeOrThrow();
		return withEvidence ? bundleJson(active, this.evidence) : bundleJson(active);
	}

	async importBundle(source: string): Promise<{ entities: number; evidence: number }> {
		const { readBundle } = await import('./bundle.js');
		const bundle = readBundle(source);
		let osintCase = bundle.osintCase;
		let evidence = bundle.evidence;
		const exists = this.cases.some((item) => item.id === osintCase.id);
		if (exists) {
			// A copy under a new id: every hash was bound to the old case id, so
			// the copy's chain is re-sealed. The exported original keeps its hashes.
			const importedId = `${osintCase.id}-import-${Date.now().toString(36)}`;
			osintCase = { ...osintCase, id: importedId };
			const resealed: EvidenceArtifact[] = [];
			for (const item of [...evidence].sort((a, b) => a.seq - b.seq)) {
				const draft: EvidenceDraft = {
					caseId: importedId,
					seq: item.seq,
					kind: item.kind,
					title: item.title,
					target: item.target,
					payload: item.payload,
					prevSha: lastSha(resealed),
					admiralty: item.admiralty,
					capturedAt: item.capturedAt
				};
				resealed.push(await buildEvidence(draft));
			}
			evidence = resealed;
		}
		await storage.writeCase(osintCase);
		await storage.writeEvidenceMany(evidence);
		await this.refreshCases();
		await this.open(osintCase.id);
		return { entities: osintCase.entities.length, evidence: evidence.length };
	}

	/** Write pending changes now (called on pagehide). */
	flush(): void {
		void this.#saveNow();
	}

	/* ---------------- Interior ---------------- */

	async #saveNow(): Promise<void> {
		if (this.#saveTimer === undefined) return;
		clearTimeout(this.#saveTimer);
		this.#saveTimer = undefined;
		if (this.active) await storage.writeCase($state.snapshot(this.active));
	}

	#activeOrThrow(): OsintCase {
		if (!this.active) throw new Error('No case is open');
		return this.active;
	}

	#replaceEntity(entity: OsintEntity): void {
		const active = this.#activeOrThrow();
		active.entities = active.entities.map((item) => (item.id === entity.id ? entity : item));
	}

	#touch(): void {
		if (!this.active) return;
		this.active.updatedAt = now();
		this.#scheduleSave();
		this.#syncSummary();
	}

	#scheduleSave(): void {
		if (this.#saveTimer) clearTimeout(this.#saveTimer);
		this.#saveTimer = setTimeout(() => this.flush(), 250);
	}

	#syncSummary(): void {
		const active = this.active;
		if (!active) return;
		const summary: CaseSummary = {
			id: active.id,
			name: active.name,
			entities: active.entities.length,
			edges: active.edges.length,
			evidence: this.evidence.length,
			updatedAt: active.updatedAt
		};
		this.cases = [summary, ...this.cases.filter((item) => item.id !== active.id)].sort((a, b) =>
			b.updatedAt.localeCompare(a.updatedAt)
		);
	}

	#recordEntity(entity: OsintEntity): void {
		this.#record('entity', `${entity.label} · ${entity.type}`, entity.id, entity, entity.admiralty);
	}

	#recordEdge(edge: OsintEdge): void {
		const active = this.active;
		const from = active?.entities.find((entity) => entity.id === edge.from)?.label ?? edge.from;
		const to = active?.entities.find((entity) => entity.id === edge.to)?.label ?? edge.to;
		this.#record('edge', `${from} → ${to} · ${edge.relation}`, edge.id, edge);
	}

	/** Seal one record. The case id is captured now, not read later: the
	 *  analyst may switch cases while the hash queue is still running. */
	#record(
		kind: EvidenceKind,
		title: string,
		target: string,
		data: unknown,
		admiralty: AdmiraltyGrade | null = null
	): Promise<void> {
		const caseId = this.active?.id;
		if (!caseId) return Promise.resolve();
		const run = async () => {
			const artifacts =
				caseId === this.active?.id ? this.evidence : await storage.listEvidence(caseId);
			const artifact = await buildEvidence({
				caseId,
				seq: nextSeq(artifacts),
				kind,
				title,
				target,
				payload: payloadFor(kind, data),
				prevSha: lastSha(artifacts),
				admiralty
			});
			await storage.writeEvidence(artifact);
			if (this.active?.id === caseId) {
				this.evidence = [...this.evidence, artifact];
				this.chainCheck = null;
			}
			this.#syncSummary();
		};
		this.#queue = this.#queue.then(run, run);
		return this.#queue;
	}
}

export const osint = new OsintStore();
