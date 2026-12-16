/** 1200×600 social preview PNGs for the pages in brand/og, rendered from their SVGs. */
import sharp from 'sharp';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('brand/og');
const target = resolve('frontend/static/img/og');

let rendered = 0;
for (const entry of await readdir(source)) {
	if (!entry.endsWith('.svg')) continue;
	const svg = await readFile(resolve(source, entry));
	await sharp(svg)
		.resize(1200, 600)
		.png()
		.toFile(resolve(target, `${entry.slice(0, -4)}.png`));
	rendered += 1;
}

console.log(`Rendered ${rendered} OG banners to ${target}`);
