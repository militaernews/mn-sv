/** PNG companions for the generated SVG logos (favicons, app icon, social preview). */
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const icon = await readFile(resolve('frontend/static/icon.svg'));
await sharp(icon).resize(180, 180).png().toFile(resolve('frontend/static/icon.png'));
await sharp(icon).resize(64, 64).png().toFile(resolve('frontend/static/favicon.png'));

const social = await readFile(resolve('frontend/static/img/mn-social.svg'));
await sharp(social).png().toFile(resolve('frontend/static/img/mn-social.png'));

console.log('Rendered icon.png, favicon.png and mn-social.png');
