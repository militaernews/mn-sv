/** Simplified Natural Earth 110m country outlines (public domain), rounded to 2 decimals. */
import raw from './world.json';

export interface CountryShape {
	name: string;
	/** Polygon rings as [lon, lat] pairs. */
	rings: [number, number][][];
}

export const WORLD = raw as CountryShape[];
