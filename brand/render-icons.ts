/** PNG companions for the generated SVG logos (favicons, app icon, social preview)
 * and 2000×2000 masters for every tool logo. */
import sharp from 'sharp';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** Square master size for the per-tool PNGs, next to each logo's SVG. */
const MASTER = 2000;

const icon = await readFile(resolve('frontend/static/icon.svg'));
await sharp(icon).resize(180, 180).png().toFile(resolve('frontend/static/icon.png'));
await sharp(icon).resize(64, 64).png().toFile(resolve('frontend/static/favicon.png'));

const social = await readFile(resolve('frontend/static/img/mn-social.svg'));
await sharp(social).png().toFile(resolve('frontend/static/img/mn-social.png'));

// One 2000×2000 transparent PNG per tool logo, kept with its master.
const logos = resolve('brand/logos');
let masters = 0;
for (const entry of await readdir(logos, { withFileTypes: true })) {
	if (!entry.isDirectory()) continue;
	const svg = await readFile(resolve(logos, entry.name, 'logo.svg'));
	await sharp(svg, { density: 300 })
		.resize(MASTER, MASTER, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
		.png()
		.toFile(resolve(logos, entry.name, `${entry.name}-${MASTER}.png`));
	masters += 1;
}

console.log(`Rendered icon.png, favicon.png, mn-social.png and ${masters} logo masters`);
