/** Past searches of this browser. */
import { cleanPast, fromOld, remember, type PastSearch } from './past.js';

const KEY = 'mn:viz-searches:v1';
/** The page before this one: its list moves over, the rest were only notes of the last visit. */
const OLD_LIST = 'search_history_v3';
const OLD_NOTES = [
	'last_uploaded_image',
	'last_search_results_v2',
	'search_inputs_v1',
	'welcome_tutorial_seen_v1'
];

const parsed = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');

function read(): PastSearch[] {
	try {
		return cleanPast(parsed(KEY));
	} catch {
		return [];
	}
}

class Past {
	list = $state.raw<PastSearch[]>([]);
	#loaded = false;

	ensureLoaded() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.reload();
		try {
			const old = fromOld(parsed(OLD_LIST));
			if (old.length && !this.list.length) this.#keep(old);
			for (const key of [OLD_LIST, ...OLD_NOTES]) localStorage.removeItem(key);
		} catch {
			// Blocked or unreadable storage: the list simply starts empty.
		}
	}

	/** Reads the entry again after the settings removed it or brought it back. */
	reload() {
		this.list = read();
		this.#loaded = true;
	}

	add(entry: PastSearch) {
		this.ensureLoaded();
		this.#keep(remember(this.list, entry));
	}

	remove(id: string) {
		this.#keep(this.list.filter((entry) => entry.id !== id));
	}

	/** Replaces the whole list, for "Clear" and for taking that back. */
	set(list: PastSearch[]) {
		this.#keep(list);
	}

	#keep(list: PastSearch[]) {
		this.list = list;
		// Pictures take room. When there is none left, the oldest searches go first.
		for (let count = list.length; ; count = Math.floor(count / 2)) {
			try {
				localStorage.setItem(KEY, JSON.stringify(list.slice(0, count)));
				return;
			} catch {
				if (!count) return;
			}
		}
	}
}

export const past = new Past();
