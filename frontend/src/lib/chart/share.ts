/** A chart as a link: `/chart#c=…` */
import { pack, unpack } from '#lib/packed.js';
import { cleanDoc, type ChartDoc } from './model.js';

/** The document with everything left out that is the default anyway. */
const slim = (doc: ChartDoc) =>
	Object.fromEntries(
		Object.entries(doc).filter(([, value]) => value !== '' && value !== 0 && value !== null)
	);

export const encodeChart = (doc: ChartDoc): Promise<string> => pack(slim(doc));

export const decodeChart = async (code: string): Promise<ChartDoc | null> =>
	cleanDoc(await unpack(code));

export const chartFromHash = (hash: string) => /^#c=([\w-]+)$/.exec(hash)?.[1] ?? null;
