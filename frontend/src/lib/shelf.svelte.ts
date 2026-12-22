/**
 * One open document with undo and redo, and all documents of its kind kept in this browser.
 * Every change is saved on its own; there is no "save" to forget. Two open tabs only ever
 * write their own document, so they do not overwrite each other. Used by chart and geo.
 */
import { begin, record, redo, undo } from './history.js';

export interface Kept<T> {
	id: string;
	/** Last change, in milliseconds. */
	at: number;
	doc: T;
	/** An example nobody has changed yet: open, but not one of the reader's own. */
	untouched?: boolean;
}

interface Stored<T> {
	open: string;
	list: Kept<T>[];
}

export interface ShelfOptions<T> {
	/** Where the documents live in the browser's storage. */
	key: string;
	most: number;
	/** Checks what was stored; null drops it. */
	clean: (raw: unknown) => T | null;
	/** Whether there is anything worth keeping in a document. */
	filled: (doc: T) => boolean;
	/** What a newcomer sees. */
	first: () => T;
	blank: () => T;
	/** Documents from an older version of the tool, read once while the shelf is empty. */
	old?: () => T[];
}

/** Two copies of a document differ in the ids of their parts only. */
const content = (doc: unknown) =>
	JSON.stringify(doc, (key, value) => (key === 'id' ? undefined : value));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export class Shelf<T extends object> {
	#options: ShelfOptions<T>;
	#history = $state.raw() as ReturnType<typeof begin<T>>;
	#id = $state('');
	#all = $state.raw<Kept<T>[]>([]);
	#timer: ReturnType<typeof setTimeout> | undefined;
	#dirty = false;
	/** The stored documents have been read; before that there is nothing to show. */
	ready = $state(false);

	constructor(options: ShelfOptions<T>) {
		this.#options = options;
		this.#history = begin(options.blank());
	}

	doc = $derived(this.#history.present);
	canUndo = $derived(this.#history.past.length > 0);
	canRedo = $derived(this.#history.future.length > 0);
	/** The reader's own documents, the latest first. */
	list = $derived(
		this.#all
			.filter((entry) => !entry.untouched && this.#options.filled(entry.doc))
			.sort(this.#byAge)
	);
	get openId() {
		return this.#id;
	}

	#byAge(a: Kept<T>, b: Kept<T>) {
		return b.at - a.at;
	}

	#read(): Stored<T> {
		try {
			const raw = JSON.parse(localStorage.getItem(this.#options.key) ?? 'null');
			const list = (Array.isArray(raw?.list) ? raw.list : []).flatMap((entry: Kept<T>) => {
				const doc = this.#options.clean(entry?.doc);
				if (!doc || typeof entry.id !== 'string') return [];
				const at = Number(entry.at) || 0;
				return [{ id: entry.id, at, doc, ...(entry.untouched && { untouched: true }) }];
			});
			return { open: String(raw?.open ?? ''), list };
		} catch {
			return { open: '', list: [] };
		}
	}

	#write(stored: Stored<T>) {
		try {
			localStorage.setItem(this.#options.key, JSON.stringify(stored));
		} catch {
			// Private mode or full storage: the document stays open, it is just not kept.
		}
	}

	#readOld(): Kept<T>[] {
		try {
			const at = Date.now();
			return (this.#options.old?.() ?? []).map((doc, i) => ({ id: newId(), at: at - i, doc }));
		} catch {
			return [];
		}
	}

	load() {
		if (this.ready) return;
		let { open, list } = this.#read();
		if (!list.length) {
			list = this.#readOld();
			open = list[0]?.id ?? '';
			// Kept at once: a link opened on this first visit must not push them out.
			if (list.length) this.#write({ open, list });
		}
		const current = list.find((entry) => entry.id === open) ?? [...list].sort(this.#byAge)[0];
		this.#all = list;
		if (current) this.#show(current);
		else this.start(this.#options.first(), true);
		this.ready = true;
	}

	#show(entry: Kept<T>) {
		this.#id = entry.id;
		this.#history = begin(entry.doc);
	}

	#commit() {
		this.#dirty = true;
		clearTimeout(this.#timer);
		// One write per pause in typing; leaving the page writes at once.
		this.#timer = setTimeout(() => this.flush(), 350);
	}

	/** Writes the open document into the list, next to what other tabs have saved meanwhile. */
	flush() {
		if (!this.#dirty) return;
		this.#dirty = false;
		clearTimeout(this.#timer);
		const entry: Kept<T> = { id: this.#id, at: Date.now(), doc: this.doc };
		const others = this.#read().list.filter((item) => item.id !== entry.id);
		this.#all = [entry, ...others.sort(this.#byAge)].slice(0, this.#options.most);
		this.#write({ open: entry.id, list: this.#all });
	}

	/** Changes the document. Changes with the same key in a row are undone together. */
	change(patch: Partial<T>, key = '') {
		const next = record(this.#history, { ...this.doc, ...patch }, key);
		if (next === this.#history) return;
		this.#history = next;
		this.#commit();
	}

	undo() {
		if (!this.canUndo) return;
		this.#history = undo(this.#history);
		this.#commit();
	}

	redo() {
		if (!this.canRedo) return;
		this.#history = redo(this.#history);
		this.#commit();
	}

	/** Opens a new document; the one before stays in the list. */
	start(doc: T, untouched = false) {
		this.flush();
		const entry: Kept<T> = { id: newId(), at: Date.now(), doc, ...(untouched && { untouched }) };
		const kept = this.#read().list.filter(
			(item) => !item.untouched && this.#options.filled(item.doc)
		);
		this.#all = [entry, ...(this.ready ? kept : this.#all)].slice(0, this.#options.most);
		this.#write({ open: entry.id, list: this.#all });
		this.#show(entry);
	}

	/** Opens a document from a link. One that is already here opens again instead of becoming a
	 *  second copy. Returns whether it is new. */
	receive(doc: T): boolean {
		this.refresh();
		const known = this.#all.find((item) => content(item.doc) === content(doc));
		if (known) this.open(known.id);
		else this.start(doc);
		return !known;
	}

	open(id: string) {
		this.flush();
		const entry = this.#all.find((item) => item.id === id);
		if (!entry) return;
		this.#write({ open: id, list: this.#read().list });
		this.#show(entry);
	}

	/** Deletes a document and returns the way back. */
	remove(id: string): () => void {
		this.flush();
		const entry = this.#all.find((item) => item.id === id);
		const wasOpen = id === this.#id;
		const list = this.#read().list.filter((item) => item.id !== id);
		this.#all = list;
		this.#write({ open: wasOpen ? (list[0]?.id ?? '') : this.#id, list });
		if (wasOpen) {
			const next = [...list].sort(this.#byAge).find((item) => this.#options.filled(item.doc));
			if (next) this.#show(next);
			else this.start(this.#options.first(), true);
		}
		return () => {
			if (!entry) return;
			this.#all = [entry, ...this.#read().list.filter((item) => item.id !== id)];
			this.#write({ open: wasOpen ? id : this.#id, list: this.#all });
			if (wasOpen) this.#show(entry);
		};
	}

	/** Another tab saved something. */
	refresh() {
		if (this.#dirty) return;
		const mine = this.#all.find((item) => item.id === this.#id);
		const others = this.#read().list.filter((item) => item.id !== this.#id);
		this.#all = mine ? [mine, ...others] : others;
	}
}
