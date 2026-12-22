/** The photo or video frame that is being placed. It never leaves the browser, except to the
 *  AI provider a reader chose, when they ask for it. */
import { m } from '#lib/paraglide/messages.js';
import { loadImage } from '#lib/saveFile.js';
import { COLOURS } from './board.js';
import type { LngLat } from './measure.js';
import { readPhoto, type PhotoFacts } from './photo.js';
import { stage } from './stage.svelte.js';

/** The same thing in the photo and on the map. */
export interface Pair {
	id: number;
	/** Share of the photo's width and height. */
	spot: [number, number];
	at: LngLat | null;
}
export const MOST_PAIRS = 9;
/** White is hard to see on a photo. */
export const pairColour = (id: number) => COLOURS[(id - 1) % (COLOURS.length - 1)];

class Photo {
	name = $state('');
	url = $state('');
	image = $state.raw<HTMLImageElement | null>(null);
	facts = $state.raw<PhotoFacts | null>(null);
	pairs = $state.raw<Pair[]>([]);
	/** The pair whose place on the map is being asked for. */
	waiting = $derived(stage.asking?.pair ?? 0);

	/** False when the browser cannot show the file. */
	async open(file: Blob, name: string): Promise<boolean> {
		const url = URL.createObjectURL(file);
		const image = await loadImage(url);
		if (!image) {
			URL.revokeObjectURL(url);
			return false;
		}
		this.close();
		this.facts = readPhoto(new Uint8Array(await file.slice(0, 1_600_000).arrayBuffer()));
		this.name = name;
		this.url = url;
		this.image = image;
		return true;
	}

	close() {
		if (this.waiting) stage.asking = null;
		if (this.url) URL.revokeObjectURL(this.url);
		if (stage.beside?.kind === 'photo') stage.beside = null;
		this.name = this.url = '';
		this.image = this.facts = null;
		this.pairs = [];
	}

	/** A tap on the photo: a new number, or a better spot for the one that still has no place. */
	mark(spot: [number, number]) {
		const open = this.pairs.find((pair) => !pair.at);
		if (open) {
			this.pairs = this.pairs.map((pair) => (pair === open ? { ...pair, spot } : pair));
			this.ask(open.id);
			return;
		}
		if (this.pairs.length >= MOST_PAIRS) return;
		const id = this.pairs.length + 1;
		this.pairs = [...this.pairs, { id, spot, at: null }];
		this.ask(id);
	}

	ask(id: number) {
		stage.take('select');
		stage.asking = {
			by: 'photo',
			pair: id,
			text: m.geoPairMap({ number: id }),
			answer: (at) => {
				stage.asking = null;
				this.pairs = this.pairs.map((pair) => (pair.id === id ? { ...pair, at } : pair));
			}
		};
	}

	remove(id: number) {
		if (this.waiting) stage.asking = null;
		// The numbers stay without a gap, in the photo as on the map.
		this.pairs = this.pairs
			.filter((pair) => pair.id !== id)
			.map((pair, i) => ({ ...pair, id: i + 1 }));
	}
}

export const photo = new Photo();
