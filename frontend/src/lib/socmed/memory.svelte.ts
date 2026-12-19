/**
 * What the socmed toolkit remembers in the browser.
 *
 * Field values (names, handles, coordinates) are research subjects, so they live in
 * sessionStorage only and are gone when the tab closes. Values are shared by field label
 * within one page: typing an account name once fills every "Account Name" field there.
 * Harmless preferences (quick-search platform, last opened page) use localStorage.
 */

const FIELDS_KEY = 'mn-sv:socmed:fields';
const PLATFORM_KEY = 'mn-sv:socmed:platform';
const LAST_PAGE_KEY = 'mn-sv:socmed:last-page';

function storage(kind: 'local' | 'session'): Storage | null {
	try {
		return kind === 'local' ? localStorage : sessionStorage;
	} catch {
		return null; // storage blocked or not in a browser
	}
}

function read(kind: 'local' | 'session', key: string): string | null {
	try {
		return storage(kind)?.getItem(key) ?? null;
	} catch {
		return null;
	}
}

function write(kind: 'local' | 'session', key: string, value: string | null) {
	try {
		if (value === null) storage(kind)?.removeItem(key);
		else storage(kind)?.setItem(key, value);
	} catch {
		// not remembered, still works
	}
}

export const fieldKey = (pageId: string, placeholder: string) =>
	`${pageId.toLowerCase()}|${placeholder.trim().toLowerCase().replace(/:$/, '')}`;

class FieldMemory {
	values = $state<Record<string, string>>({});
	#loaded = false;

	/** Load once in the browser; the server render always starts empty. */
	load() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		try {
			const parsed = JSON.parse(read('session', FIELDS_KEY) ?? '{}') as unknown;
			if (parsed && typeof parsed === 'object') {
				for (const [key, value] of Object.entries(parsed)) {
					if (typeof value === 'string') this.values[key] = value;
				}
			}
		} catch {
			// ignore malformed storage
		}
		// A pending write must not be lost when the page goes away.
		window.addEventListener('pagehide', () => this.#flush());
	}

	get(pageId: string, placeholder: string): string {
		return this.values[fieldKey(pageId, placeholder)] ?? '';
	}

	set(pageId: string, placeholder: string, value: string) {
		const key = fieldKey(pageId, placeholder);
		if (value) this.values[key] = value;
		else delete this.values[key];
		this.#save();
	}

	/** Does this page have any remembered value? */
	has(pageId: string): boolean {
		const prefix = `${pageId.toLowerCase()}|`;
		return Object.keys(this.values).some((key) => key.startsWith(prefix));
	}

	clear(pageId: string) {
		const prefix = `${pageId.toLowerCase()}|`;
		for (const key of Object.keys(this.values)) {
			if (key.startsWith(prefix)) delete this.values[key];
		}
		this.#save();
	}

	#saveTimer: ReturnType<typeof setTimeout> | null = null;

	#save() {
		// One write per pause instead of one per keystroke; the values themselves
		// update immediately.
		if (this.#saveTimer) clearTimeout(this.#saveTimer);
		this.#saveTimer = setTimeout(() => {
			this.#saveTimer = null;
			this.#write();
		}, 300);
	}

	#flush() {
		if (!this.#saveTimer) return;
		clearTimeout(this.#saveTimer);
		this.#saveTimer = null;
		this.#write();
	}

	#write() {
		const entries = Object.entries(this.values).filter(([, value]) => value);
		write(
			'session',
			FIELDS_KEY,
			entries.length ? JSON.stringify(Object.fromEntries(entries)) : null
		);
	}
}

export const fieldMemory = new FieldMemory();

export const readPlatform = () => read('local', PLATFORM_KEY);
export const rememberPlatform = (id: string) => write('local', PLATFORM_KEY, id);
export const readLastPage = () => read('local', LAST_PAGE_KEY);
export const rememberLastPage = (id: string) => write('local', LAST_PAGE_KEY, id);
