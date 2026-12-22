/**
 * What the socmed toolkit remembers in the browser.
 *
 * What somebody types here (names, accounts, places) is the subject of their research, and
 * so are the addresses they open. Both live in sessionStorage only and are gone when the tab
 * closes. localStorage keeps harmless things: which searches are starred or used often, the
 * platform of the quick search and the last opened page.
 */
import { FACT_KINDS, readFacts, type FactKind, type Facts } from './facts.js';
import { toolContext, type ToolHit } from './search.js';

const FACTS_KEY = 'mn:socmed-facts:v1';
const LOG_KEY = 'mn:socmed-log:v1';
const TOOLS_KEY = 'mn:socmed-tools:v1';
const PLATFORM_KEY = 'mn-sv:socmed:platform';
const LAST_PAGE_KEY = 'mn-sv:socmed:last-page';
const MAX_LOG = 200;
const MAX_RECENT = 12;

function read(kind: 'local' | 'session', key: string): string | null {
	try {
		return (kind === 'local' ? localStorage : sessionStorage).getItem(key);
	} catch {
		return null; // storage blocked or not in a browser
	}
}

function write(kind: 'local' | 'session', key: string, value: string | null) {
	try {
		const store = kind === 'local' ? localStorage : sessionStorage;
		if (value === null) store.removeItem(key);
		else store.setItem(key, value);
	} catch {
		// not remembered, still works
	}
}

function readJson(kind: 'local' | 'session', key: string): Record<string, unknown> {
	try {
		const value: unknown = JSON.parse(read(kind, key) ?? '{}');
		return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	} catch {
		return {};
	}
}

const texts = (value: unknown): string[] =>
	Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

export interface FactState {
	query: string;
	facts: Facts;
}

/** What somebody knows about their subject, shared by all searches on all pages. */
class FactStore {
	/** The text of the quick search. */
	query = $state('');
	facts = $state.raw<Facts>({});
	/** The kinds that came from the quick search, so a new text can replace them. */
	#fromQuery: FactKind[] = [];
	#loaded = false;
	#timer: ReturnType<typeof setTimeout> | undefined;

	/** Load once in the browser; the server render always starts empty. */
	load() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		const saved = readJson('session', FACTS_KEY);
		if (typeof saved.query === 'string') this.query = saved.query;
		const facts = (saved.facts ?? {}) as Record<string, unknown>;
		this.facts = Object.fromEntries(
			FACT_KINDS.flatMap((kind) =>
				typeof facts[kind] === 'string' && facts[kind] ? [[kind, facts[kind]]] : []
			)
		);
		this.#fromQuery = FACT_KINDS.filter((kind) => texts(saved.fromQuery).includes(kind));
		// A pending write must not be lost when the page goes away.
		window.addEventListener('pagehide', () => this.#write());
	}

	/** The quick search was edited: read it anew. */
	ask(text: string) {
		this.query = text;
		const facts = { ...this.facts };
		for (const kind of this.#fromQuery) delete facts[kind];
		const reading = readFacts(text);
		this.facts = { ...facts, ...reading };
		this.#fromQuery = FACT_KINDS.filter((kind) => reading[kind]);
		this.#save();
	}

	set(kind: FactKind, value: string) {
		const facts = { ...this.facts };
		if (value.trim()) facts[kind] = value;
		else delete facts[kind];
		this.facts = facts;
		this.#fromQuery = this.#fromQuery.filter((item) => item !== kind);
		this.#save();
	}

	get empty() {
		return Object.keys(this.facts).length === 0;
	}

	/** Forgets everything typed; returns what it was, for "undo". */
	clear(): FactState {
		const before = { query: this.query, facts: this.facts };
		this.restore({ query: '', facts: {} });
		return before;
	}

	restore({ query, facts }: FactState) {
		this.query = query;
		this.facts = facts;
		this.#fromQuery = FACT_KINDS.filter((kind) => readFacts(query)[kind] === facts[kind]);
		this.#save();
	}

	// One write per pause instead of one per keystroke.
	#save() {
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => this.#write(), 300);
	}

	#write() {
		clearTimeout(this.#timer);
		const { query, facts } = this;
		write(
			'session',
			FACTS_KEY,
			query || !this.empty ? JSON.stringify({ query, facts, fromQuery: this.#fromQuery }) : null
		);
	}
}
export const known = new FactStore();

export interface LogEntry {
	/** Id of the search, see `allTools`. */
	id: string;
	label: string;
	context: string;
	url: string;
	at: number;
}

/** The searches opened in this tab, newest first: a record for the research notes. */
class SearchLog {
	entries = $state.raw<LogEntry[]>([]);
	#loaded = false;

	load() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		const saved = readJson('session', LOG_KEY).entries;
		if (!Array.isArray(saved)) return;
		this.entries = saved.filter(
			(entry): entry is LogEntry =>
				typeof entry?.url === 'string' &&
				typeof entry.id === 'string' &&
				typeof entry.label === 'string' &&
				typeof entry.at === 'number'
		);
	}

	add(entry: Omit<LogEntry, 'at'>) {
		// Opening the same address again moves it to the top instead of listing it twice.
		const rest = this.entries.filter((item) => item.url !== entry.url);
		this.set([{ ...entry, at: Date.now() }, ...rest].slice(0, MAX_LOG));
	}

	has(url: string) {
		return this.entries.some((entry) => entry.url === url);
	}

	set(entries: LogEntry[]) {
		this.entries = entries;
		write('session', LOG_KEY, entries.length ? JSON.stringify({ entries }) : null);
	}
}
export const searchLog = new SearchLog();

/** Starred and recently used searches, by id. */
class ToolMemory {
	starred = $state.raw<string[]>([]);
	recent = $state.raw<string[]>([]);
	#loaded = false;

	load() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		const saved = readJson('local', TOOLS_KEY);
		this.starred = texts(saved.starred);
		this.recent = texts(saved.recent).slice(0, MAX_RECENT);
	}

	star(id: string) {
		this.load();
		this.starred = this.starred.includes(id)
			? this.starred.filter((item) => item !== id)
			: [...this.starred, id];
		this.#write();
	}

	used(id: string) {
		this.load();
		this.recent = [id, ...this.recent.filter((item) => item !== id)].slice(0, MAX_RECENT);
		this.#write();
	}

	#write() {
		write('local', TOOLS_KEY, JSON.stringify({ starred: this.starred, recent: this.recent }));
	}
}
export const toolMemory = new ToolMemory();

export const readPlatform = () => read('local', PLATFORM_KEY);
export const rememberPlatform = (id: string) => write('local', PLATFORM_KEY, id);
export const readLastPage = () => read('local', LAST_PAGE_KEY);
export const rememberLastPage = (id: string) => write('local', LAST_PAGE_KEY, id);

/** Notes that a search was opened: in the list of this tab and among the recently used. */
export function noteOpened(hit: ToolHit, url: string) {
	searchLog.add({ id: hit.id, label: hit.tool.label, context: toolContext(hit), url });
	toolMemory.used(hit.id);
}

/** Reads everything from the browser's storage; call it once a page is mounted. */
export function loadMemory() {
	known.load();
	searchLog.load();
	toolMemory.load();
}
