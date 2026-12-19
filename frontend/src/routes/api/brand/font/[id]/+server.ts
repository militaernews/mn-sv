import { error } from '@sveltejs/kit';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { decompress } from 'wawoff2';
import type { RequestHandler } from './$types';

/** The brand fonts ship as woff2 for the site; the editor's opentype.js needs the raw TTF. */
const FONTS = {
	hp: 'HPSimplified.woff2',
	blackout: 'BlackedOut-Regular.woff2',
	noto: 'NotoSans-Regular.woff2'
} as const;

export const GET: RequestHandler = async ({ params }) => {
	const file = FONTS[params.id as keyof typeof FONTS];
	if (!file) error(404, 'Unknown font');
	// The files never change while the server runs: unpack each one once.
	let ttf = decoded.get(file);
	if (!ttf) {
		try {
			const bytes = await readFile(resolve(process.cwd(), 'frontend/static/fonts', file));
			const unpacked = await decompress(bytes);
			ttf = unpacked;
			decoded.set(file, unpacked);
		} catch {
			error(500, 'Brand font could not be loaded');
		}
	}
	if (!ttf) error(500, 'Brand font could not be loaded');
	return new Response(ttf as BodyInit, {
		headers: {
			'content-type': 'font/ttf',
			'cache-control': 'public, max-age=86400'
		}
	});
};

/** Raw TTF per font file, decompressed once. */
const decoded = new Map<string, Uint8Array>();
