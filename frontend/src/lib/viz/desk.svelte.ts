/** What is being searched and what came back. It outlives the page, so going to a post or a
 *  guide and back shows the same results. */
import { WHOLE, isWhole, type Area } from './area.js';
import { cutOut, note, type Shown } from './cut.js';
import { past } from './past.svelte.js';
import { wordsId, type PastSearch } from './past.js';
import {
	LOOSE,
	MAX_WORDS,
	kindOf,
	oldest,
	postedAt,
	troubleOf,
	type Mode,
	type Trouble
} from './search.js';
import { proxyThumbs, type SearchHit } from './SearchHit.js';
import { haptic } from './telegram.js';

export interface Picture {
	id: string;
	kind: 'photo' | 'video';
	name: string;
	url: string;
}

/** The search the results on screen belong to. */
export interface Asked {
	mode: Mode;
	/** The words, or the name of the picture. */
	text: string;
	/** The searched part of the picture, to look at next to a result. */
	shot: string;
	within: string;
	loose: boolean;
}

/** The picture of this tab, so that a reload does not lose it. */
const KEEP = 'mn:viz-picture:v1';
const KEEP_EDGE = 1000;

class Desk {
	/** What stands in the search field. */
	words = $state('');
	/** The words being searched, or searched last; empty with a picture. */
	query = $state('');
	/** The collection to search; empty for all of them. */
	within = $state('');
	/** Also accept copies that somebody edited. */
	loose = $state(false);

	picture = $state.raw<Picture | null>(null);
	area = $state.raw<Area>(WHOLE);

	asked = $state.raw<Asked | null>(null);
	hits = $state.raw<SearchHit[]>([]);
	busy = $state(false);
	trouble = $state<Trouble | null>(null);

	/** The photo or video on the page. */
	#shown: Shown | null = null;
	#running: AbortController | null = null;
	#shot = '';

	/** Opens a photo or video; the search starts as soon as the page can show it. */
	open(file: Blob, name: string) {
		const kind = file.type.startsWith('video/') ? 'video' : 'photo';
		this.#show({ id: crypto.randomUUID(), kind, name, url: URL.createObjectURL(file) });
	}

	/** Searches with the picture of a result, to go from one picture to the next. */
	openHit(url: string, name: string) {
		this.#show({ id: url, kind: 'photo', name, url });
	}

	#show(picture: Picture, area: Area = WHOLE) {
		this.#forgetPicture();
		this.#running?.abort();
		this.words = this.query = '';
		this.trouble = null;
		this.asked = null;
		this.hits = [];
		this.busy = true;
		this.area = area;
		this.picture = picture;
	}

	/** The page shows the picture now, so it can be read. Coming back to a finished search
	 *  leaves its results alone. */
	ready(shown: Shown) {
		this.#shown = shown;
		if (this.busy || !this.asked) void this.look();
	}

	/** The browser cannot read the file. */
	unreadable() {
		this.#forgetPicture();
		this.busy = false;
		this.trouble = 'file';
		haptic('error');
	}

	/** Takes the picture away and starts over. */
	clear() {
		this.#running?.abort();
		this.#forgetPicture();
		this.words = this.query = '';
		this.asked = null;
		this.hits = [];
		this.busy = false;
		this.trouble = null;
	}

	#forgetPicture() {
		if (this.picture?.url.startsWith('blob:')) URL.revokeObjectURL(this.picture.url);
		if (this.#shot) URL.revokeObjectURL(this.#shot);
		this.#shot = '';
		this.#shown = null;
		this.picture = null;
		keep(null);
	}

	/** Searches with the chosen part of the picture. */
	async look() {
		const [shown, picture, area] = [this.#shown, this.picture, this.area];
		if (!shown || !picture) return;
		const blob = await cutOut(shown, area);
		if (picture !== this.picture || area !== this.area) return;
		if (!blob) return this.unreadable();
		const shot = URL.createObjectURL(blob);
		const body = new FormData();
		body.append('file', blob, 'picture.jpg');
		const asked: Asked = {
			mode: 'picture',
			text: picture.name,
			shot,
			within: this.within,
			loose: this.loose
		};
		if (!(await this.#ask(asked, { body }))) return URL.revokeObjectURL(shot);
		if (this.#shot) URL.revokeObjectURL(this.#shot);
		this.#shot = shot;
		const same = this.hits.filter((hit) => kindOf(hit.score, 'picture') === 'same');
		const first = oldest(same);
		past.add({
			id: picture.id,
			at: Date.now(),
			text: picture.name,
			picture: note(shown, area),
			within: this.within,
			found: this.hits.length,
			...(first && { first: postedAt(first) })
		});
		// Of a video only the searched moment is kept.
		const whole = isWhole(area) || picture.kind === 'video';
		keep({
			name: picture.name,
			url: note(shown, picture.kind === 'video' ? area : WHOLE, KEEP_EDGE),
			area: whole ? WHOLE : area,
			within: this.within
		});
	}

	/** Searches for the words in the field. */
	async say(words = this.words) {
		const text = words.trim().slice(0, MAX_WORDS);
		if (!text) return;
		if (this.picture) {
			// The answers so far belong to the picture, not to the words.
			this.#forgetPicture();
			this.asked = null;
			this.hits = [];
		}
		this.words = this.query = text;
		const asked: Asked = { mode: 'words', text, shot: '', within: this.within, loose: false };
		const sent = {
			body: JSON.stringify({ q: text }),
			headers: { 'content-type': 'application/json' }
		};
		if (!(await this.#ask(asked, sent))) return;
		past.add({
			id: wordsId(text),
			at: Date.now(),
			text,
			within: this.within,
			found: this.hits.length
		});
	}

	/** The same search once more, after a problem or with another setting. */
	again() {
		return this.picture ? this.look() : this.say(this.query);
	}

	repeat(entry: PastSearch) {
		this.within = entry.within;
		if (!entry.picture) return this.say(entry.text);
		this.#show({ id: entry.id, kind: 'photo', name: entry.text, url: entry.picture });
	}

	/** Brings back the picture of this tab after a reload; a collection named in the address
	 *  counts more than the one searched before. */
	restore(within: string): boolean {
		const kept = readKept();
		if (!kept) return false;
		this.within = within || kept.within;
		this.#show(
			{ id: crypto.randomUUID(), kind: 'photo', name: kept.name, url: kept.url },
			kept.area
		);
		return true;
	}

	/** Answers false when the search failed or another one took its place. */
	async #ask(asked: Asked, sent: RequestInit): Promise<boolean> {
		this.#running?.abort();
		const running = (this.#running = new AbortController());
		this.busy = true;
		this.trouble = null;
		const query = new URLSearchParams();
		if (asked.within) query.set('collection', asked.within);
		if (asked.loose) query.set('max_distance', String(LOOSE));
		const kind = asked.mode === 'words' ? 'text' : 'image';
		try {
			const response = await fetch(`/viz/api/search/${kind}?${query}`, {
				method: 'POST',
				signal: running.signal,
				...sent
			});
			if (!response.ok) throw troubleOf(response.status);
			const hits = proxyThumbs(await response.json());
			if (running.signal.aborted) return false;
			this.hits = hits;
			this.asked = asked;
			haptic(hits.length ? 'success' : 'medium');
			return true;
		} catch (problem) {
			if (running.signal.aborted) return false;
			const known = typeof problem === 'string' ? (problem as Trouble) : null;
			this.trouble = known ?? (navigator.onLine ? 'down' : 'offline');
			haptic('error');
			return false;
		} finally {
			if (this.#running === running) this.busy = false;
		}
	}
}

interface KeptPicture {
	name: string;
	url: string;
	area: Area;
	within: string;
}

function keep(picture: KeptPicture | null) {
	try {
		if (picture?.url) sessionStorage.setItem(KEEP, JSON.stringify(picture));
		else sessionStorage.removeItem(KEEP);
	} catch {
		// Without the note a reload starts over, nothing more.
	}
}

function readKept(): KeptPicture | null {
	try {
		const kept = JSON.parse(sessionStorage.getItem(KEEP) ?? 'null');
		return kept?.url?.startsWith('data:image/') ? kept : null;
	} catch {
		return null;
	}
}

export const desk = new Desk();
