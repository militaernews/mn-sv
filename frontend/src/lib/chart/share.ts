/**
 * A chart as text for a link. It travels behind the "#", so the server never sees the
 * figures; compression keeps a normal table well below the length limits of messengers.
 */
import { cleanDoc, type ChartDoc } from './model.js';

const pipe = async (bytes: Uint8Array<ArrayBuffer>, through: GenericTransformStream) =>
	new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());

/** The document with everything left out that is the default anyway. */
const slim = (doc: ChartDoc) =>
	Object.fromEntries(
		Object.entries(doc).filter(([, value]) => value !== '' && value !== 0 && value !== null)
	);

export async function encodeChart(doc: ChartDoc): Promise<string> {
	const json = new TextEncoder().encode(JSON.stringify(slim(doc)));
	const packed = await pipe(json, new CompressionStream('deflate-raw'));
	let binary = '';
	for (const byte of packed) binary += String.fromCharCode(byte);
	return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** The chart from a link, or null when the text is damaged or something else. */
export async function decodeChart(code: string): Promise<ChartDoc | null> {
	try {
		const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
		const packed = Uint8Array.from(binary, (char) => char.charCodeAt(0));
		const json = await pipe(packed, new DecompressionStream('deflate-raw'));
		return cleanDoc(JSON.parse(new TextDecoder().decode(json)));
	} catch {
		return null;
	}
}

/** `/chart#c=…` */
export const chartFromHash = (hash: string) => /^#c=([\w-]+)$/.exec(hash)?.[1] ?? null;
