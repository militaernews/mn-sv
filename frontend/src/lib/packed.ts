/**
 * A document as text for a link. It travels behind the "#", so the server never sees the
 * content; compression keeps normal documents well below the length limits of messengers.
 */
const pipe = async (bytes: Uint8Array<ArrayBuffer>, through: GenericTransformStream) =>
	new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());

export async function pack(value: unknown): Promise<string> {
	const json = new TextEncoder().encode(JSON.stringify(value));
	const packed = await pipe(json, new CompressionStream('deflate-raw'));
	let binary = '';
	for (const byte of packed) binary += String.fromCharCode(byte);
	return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** What was packed, or null when the text is damaged or something else. */
export async function unpack(code: string): Promise<unknown> {
	try {
		const binary = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
		const packed = Uint8Array.from(binary, (char) => char.charCodeAt(0));
		const json = await pipe(packed, new DecompressionStream('deflate-raw'));
		return JSON.parse(new TextDecoder().decode(json));
	} catch {
		return null;
	}
}
