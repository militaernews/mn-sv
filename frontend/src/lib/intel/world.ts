/**
 * Country outlines by ISO code: Natural Earth 110m (public domain), rounded to two decimals.
 * Borders as the United Nations recognise them: Crimea belongs to Ukraine, North Cyprus to
 * Cyprus and Somaliland to Somalia.
 */
import raw from './world.json';

export interface CountryShape {
	code: string;
	/** Polygon rings as [longitude, latitude] pairs. */
	rings: [number, number][][];
}

export const WORLD = raw as CountryShape[];
