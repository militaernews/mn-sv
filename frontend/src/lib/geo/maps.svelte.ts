/** The open map and all maps kept in this browser. */
import { Shelf, type Kept } from '#lib/shelf.svelte.js';
import { cleanBoard, filled, fromOldPoints, newBoard, withOldLegend, type Board } from './board.js';

export type SavedMap = Kept<Board>;

const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');

export const maps = new Shelf<Board>({
	key: 'mn:maps:v1',
	most: 40,
	clean: cleanBoard,
	filled,
	first: () => newBoard(),
	blank: () => newBoard(),
	// Points and legend from the tool before the rebuild; they stay where they were as well.
	old: () => {
		const board = fromOldPoints(stored('mapCircles'));
		return board ? [withOldLegend(board, stored('mapLegendTexts'))] : [];
	}
});
