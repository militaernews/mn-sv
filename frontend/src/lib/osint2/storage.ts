/** Local-first storage for the osint2 workspace: IndexedDB, in the browser.
 *
 * Cases and their evidence records live here and nowhere else - no account,
 * no upload, no server round trip. IndexedDB is used instead of
 * `localStorage` because a case grows with every capture and every sealed
 * evidence record, and the ~5 MB origin quota of `localStorage` would start
 * rejecting writes exactly when a case gets serious.
 *
 * When IndexedDB is refused (a locked-down private window), the store falls
 * back to memory for the session and says so, rather than losing writes
 * silently: the UI shows the degraded state and the analyst can still export.
 */
import type { CaseSummary, EvidenceArtifact, OsintCase } from './types.js';

export const DB_NAME = 'mn-osint2';
const DB_VERSION = 1;
const CASES = 'cases';
const EVIDENCE = 'evidence';

let dbPromise: Promise<IDBDatabase> | null = null;
let degraded = false;
/** Session fallback when IndexedDB is unavailable. Never written to disk. */
const memory = {
	cases: new Map<string, OsintCase>(),
	evidence: new Map<string, EvidenceArtifact>()
};

export function isStorageDegraded(): boolean {
	return degraded;
}

function markDegraded(cause: unknown) {
	if (!degraded) {
		degraded = true;
		console.warn('osint2: IndexedDB unavailable, keeping the case in memory only', cause);
	}
}

function openDatabase(): Promise<IDBDatabase> {
	if (dbPromise) return dbPromise;
	dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
		if (typeof indexedDB === 'undefined') {
			reject(new Error('IndexedDB unavailable'));
			return;
		}
		const request = indexedDB.open(DB_NAME, DB_VERSION);
		request.onupgradeneeded = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains(CASES)) db.createObjectStore(CASES, { keyPath: 'id' });
			if (!db.objectStoreNames.contains(EVIDENCE)) {
				db.createObjectStore(EVIDENCE, { keyPath: 'id' }).createIndex('caseId', 'caseId');
			}
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? new Error('IndexedDB refused'));
		request.onblocked = () => reject(new Error('IndexedDB blocked by another tab'));
	});
	return dbPromise;
}

/** Close the connection so a test or a reload can reopen it. */
export function closeDatabase(): void {
	void dbPromise?.then((db) => db.close()).catch(() => {});
	dbPromise = null;
}

function asPromise<T>(request: IDBRequest<T>): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
	});
}

function whenDone(transaction: IDBTransaction): Promise<void> {
	return new Promise<void>((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onerror = () =>
			reject(transaction.error ?? new Error('IndexedDB transaction failed'));
		transaction.onabort = () =>
			reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
	});
}

/** Cases newest first, each with its counts, for the case switcher. */
export async function listCases(): Promise<CaseSummary[]> {
	try {
		const db = await openDatabase();
		const transaction = db.transaction(CASES, 'readonly');
		const rows = await asPromise(
			transaction.objectStore(CASES).getAll() as IDBRequest<OsintCase[]>
		);
		const evidence = await listAllEvidence(db);
		const counts = new Map<string, number>();
		for (const item of evidence) counts.set(item.caseId, (counts.get(item.caseId) ?? 0) + 1);
		return rows
			.map((row) => ({
				id: row.id,
				name: row.name,
				entities: row.entities?.length ?? 0,
				edges: row.edges?.length ?? 0,
				evidence: counts.get(row.id) ?? 0,
				updatedAt: row.updatedAt
			}))
			.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
	} catch (cause) {
		markDegraded(cause);
		return [...memory.cases.values()]
			.map((row) => ({
				id: row.id,
				name: row.name,
				entities: row.entities.length,
				edges: row.edges.length,
				evidence: [...memory.evidence.values()].filter((item) => item.caseId === row.id).length,
				updatedAt: row.updatedAt
			}))
			.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
	}
}

async function listAllEvidence(db: IDBDatabase): Promise<EvidenceArtifact[]> {
	const transaction = db.transaction(EVIDENCE, 'readonly');
	return asPromise(transaction.objectStore(EVIDENCE).getAll() as IDBRequest<EvidenceArtifact[]>);
}

export async function readCase(id: string): Promise<OsintCase | null> {
	try {
		const db = await openDatabase();
		const transaction = db.transaction(CASES, 'readonly');
		const row = await asPromise(
			transaction.objectStore(CASES).get(id) as IDBRequest<OsintCase | undefined>
		);
		return row ?? null;
	} catch (cause) {
		markDegraded(cause);
		return memory.cases.get(id) ?? null;
	}
}

/** Returns false when the write could not be kept. */
export async function writeCase(osintCase: OsintCase): Promise<boolean> {
	try {
		const db = await openDatabase();
		const transaction = db.transaction(CASES, 'readwrite');
		transaction.objectStore(CASES).put(osintCase);
		await whenDone(transaction);
		return true;
	} catch (cause) {
		markDegraded(cause);
		memory.cases.set(osintCase.id, osintCase);
		return false;
	}
}

export async function removeCase(id: string): Promise<void> {
	try {
		const db = await openDatabase();
		const transaction = db.transaction([CASES, EVIDENCE], 'readwrite');
		transaction.objectStore(CASES).delete(id);
		const index = transaction.objectStore(EVIDENCE).index('caseId');
		const keys = await asPromise(index.getAllKeys(id) as IDBRequest<IDBValidKey[]>);
		for (const key of keys) transaction.objectStore(EVIDENCE).delete(key);
		await whenDone(transaction);
	} catch (cause) {
		markDegraded(cause);
		memory.cases.delete(id);
		for (const [key, item] of memory.evidence) if (item.caseId === id) memory.evidence.delete(key);
	}
}

/** Evidence of one case, oldest first: the order the chain was sealed in. */
export async function listEvidence(caseId: string): Promise<EvidenceArtifact[]> {
	try {
		const db = await openDatabase();
		const transaction = db.transaction(EVIDENCE, 'readonly');
		const index = transaction.objectStore(EVIDENCE).index('caseId');
		const rows = await asPromise(index.getAll(caseId) as IDBRequest<EvidenceArtifact[]>);
		return rows.sort((a, b) => a.seq - b.seq);
	} catch (cause) {
		markDegraded(cause);
		return [...memory.evidence.values()]
			.filter((item) => item.caseId === caseId)
			.sort((a, b) => a.seq - b.seq);
	}
}

export async function writeEvidence(artifact: EvidenceArtifact): Promise<boolean> {
	try {
		const db = await openDatabase();
		const transaction = db.transaction(EVIDENCE, 'readwrite');
		transaction.objectStore(EVIDENCE).put(artifact);
		await whenDone(transaction);
		return true;
	} catch (cause) {
		markDegraded(cause);
		memory.evidence.set(artifact.id, artifact);
		return false;
	}
}

export async function writeEvidenceMany(artifacts: EvidenceArtifact[]): Promise<void> {
	if (artifacts.length === 0) return;
	try {
		const db = await openDatabase();
		const transaction = db.transaction(EVIDENCE, 'readwrite');
		for (const artifact of artifacts) transaction.objectStore(EVIDENCE).put(artifact);
		await whenDone(transaction);
	} catch (cause) {
		markDegraded(cause);
		for (const artifact of artifacts) memory.evidence.set(artifact.id, artifact);
	}
}
