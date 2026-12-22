/**
 * The open chart with undo and redo, and all charts kept in this browser. Every change is
 * saved on its own; there is no "save" to forget. Two open tabs only ever write their own
 * chart, so they do not overwrite each other.
 */
import { EXAMPLES, FIRST } from './examples.js';
import { begin, record, redo, undo } from './history.js';
import { cleanDoc, fromVersion4, hasData, newDoc, type ChartDoc } from './model.js';

const KEY = 'mn:charts:v1';
const MOST = 40;

export interface SavedChart {
	id: string;
	/** Last change, in milliseconds. */
	at: number;
	doc: ChartDoc;
	/** An example nobody has changed yet: open, but not one of the reader's charts. */
	untouched?: boolean;
}

interface Stored {
	open: string;
	list: SavedChart[];
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function read(): Stored {
	try {
		const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		const list = (Array.isArray(raw?.list) ? raw.list : []).flatMap((entry: SavedChart) => {
			const doc = cleanDoc(entry?.doc);
			return doc && typeof entry.id === 'string'
				? [
						{
							id: entry.id,
							at: Number(entry.at) || 0,
							doc,
							...(entry.untouched && { untouched: true })
						}
					]
				: [];
		});
		return { open: String(raw?.open ?? ''), list };
	} catch {
		return { open: '', list: [] };
	}
}

function write(stored: Stored) {
	try {
		localStorage.setItem(KEY, JSON.stringify(stored));
	} catch {
		// Private mode or full storage: the chart stays open, it is just not kept.
	}
}

/** Charts made with the tool before the rebuild. */
function readOld(): SavedChart[] {
	try {
		const old = fromVersion4(JSON.parse(localStorage.getItem('chartDataV4') ?? 'null'));
		if (!old) return [];
		const at = Date.now();
		return [old.open, old.other]
			.filter((doc) => doc !== null)
			.map((doc, i) => ({ id: newId(), at: at - i, doc }));
	} catch {
		return [];
	}
}

/** Phones start with the square picture: its text is larger where the screen is narrow. */
export const usualFormat = () => (matchMedia('(max-width: 40rem)').matches ? 'square' : 'wide');

const byAge = (a: SavedChart, b: SavedChart) => b.at - a.at;

class Charts {
	#history = $state.raw(begin(newDoc()));
	#id = $state('');
	#all = $state.raw<SavedChart[]>([]);
	#timer: ReturnType<typeof setTimeout> | undefined;
	#dirty = false;
	/** The stored charts have been read; before that there is nothing to show. */
	ready = $state(false);

	doc = $derived(this.#history.present);
	canUndo = $derived(this.#history.past.length > 0);
	canRedo = $derived(this.#history.future.length > 0);
	/** The reader's own charts, the latest first. */
	list = $derived(this.#all.filter((entry) => !entry.untouched && hasData(entry.doc)).sort(byAge));
	get openId() {
		return this.#id;
	}

	load() {
		if (this.ready) return;
		let { open, list } = read();
		if (!list.length) {
			list = readOld();
			open = list[0]?.id ?? '';
		}
		const current = list.find((entry) => entry.id === open) ?? [...list].sort(byAge)[0];
		this.#all = list;
		if (current) this.#show(current);
		else this.start(newDoc({ ...FIRST, format: usualFormat() }), true);
		this.ready = true;
	}

	#show(entry: SavedChart) {
		this.#id = entry.id;
		this.#history = begin(entry.doc);
	}

	#commit() {
		this.#dirty = true;
		clearTimeout(this.#timer);
		// One write per pause in typing; leaving the page writes at once.
		this.#timer = setTimeout(() => this.flush(), 350);
	}

	/** Writes the open chart into the list, next to what other tabs have saved meanwhile. */
	flush() {
		if (!this.#dirty) return;
		this.#dirty = false;
		clearTimeout(this.#timer);
		const entry: SavedChart = { id: this.#id, at: Date.now(), doc: this.doc };
		const others = read().list.filter((item) => item.id !== entry.id);
		this.#all = [entry, ...others.sort(byAge)].slice(0, MOST);
		write({ open: entry.id, list: this.#all });
	}

	/** Changes the chart. Changes with the same key in a row are undone together. */
	change(patch: Partial<ChartDoc>, key = '') {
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

	/** Opens a new chart; the one before stays in the list. */
	start(doc: ChartDoc, untouched = false) {
		this.flush();
		const entry: SavedChart = { id: newId(), at: Date.now(), doc, ...(untouched && { untouched }) };
		const kept = read().list.filter((item) => !item.untouched && hasData(item.doc));
		this.#all = [entry, ...(this.ready ? kept : this.#all)].slice(0, MOST);
		write({ open: entry.id, list: this.#all });
		this.#show(entry);
	}

	open(id: string) {
		this.flush();
		const entry = this.#all.find((item) => item.id === id);
		if (!entry) return;
		write({ open: id, list: read().list });
		this.#show(entry);
	}

	/** Deletes a chart and returns the way back. */
	remove(id: string): () => void {
		this.flush();
		const entry = this.#all.find((item) => item.id === id);
		const wasOpen = id === this.#id;
		const list = read().list.filter((item) => item.id !== id);
		this.#all = list;
		write({ open: wasOpen ? (list[0]?.id ?? '') : this.#id, list });
		if (wasOpen) {
			const next = [...list].sort(byAge).find((item) => hasData(item.doc));
			if (next) this.#show(next);
			else this.start(newDoc({ ...FIRST, format: usualFormat() }), true);
		}
		return () => {
			if (!entry) return;
			this.#all = [entry, ...read().list.filter((item) => item.id !== id)];
			write({ open: wasOpen ? id : this.#id, list: this.#all });
			if (wasOpen) this.#show(entry);
		};
	}

	/** Another tab saved something. */
	refresh() {
		if (this.#dirty) return;
		const mine = this.#all.find((item) => item.id === this.#id);
		const others = read().list.filter((item) => item.id !== this.#id);
		this.#all = mine ? [mine, ...others] : others;
	}
}

export const charts = new Charts();
export { EXAMPLES };
