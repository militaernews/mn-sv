/** The open chart and all charts kept in this browser. */
import { Shelf, type Kept } from '#lib/shelf.svelte.js';
import { EXAMPLES, FIRST } from './examples.js';
import { cleanDoc, fromVersion4, hasData, newDoc, type ChartDoc } from './model.js';

export type SavedChart = Kept<ChartDoc>;

/** Phones start with the square picture: its text is larger where the screen is narrow. */
export const usualFormat = () => (matchMedia('(max-width: 40rem)').matches ? 'square' : 'wide');

export const charts = new Shelf<ChartDoc>({
	key: 'mn:charts:v1',
	most: 40,
	clean: cleanDoc,
	filled: hasData,
	first: () => newDoc({ ...FIRST, format: usualFormat() }),
	blank: () => newDoc(),
	old: () => {
		const old = fromVersion4(JSON.parse(localStorage.getItem('chartDataV4') ?? 'null'));
		return old ? [old.open, old.other].filter((doc) => doc !== null) : [];
	}
});
export { EXAMPLES };
