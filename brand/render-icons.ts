/** PNG companions for the generated SVG logos (favicons, app icon, social preview). */
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const icon = await readFile(resolve('static/icon.svg'));
await sharp(icon).resize(180, 180).png().toFile(resolve('static/icon.png'));
await sharp(icon).resize(64, 64).png().toFile(resolve('static/favicon.png'));

const social = await readFile(resolve('static/img/mn-social.svg'));
await sharp(social).png().toFile(resolve('static/img/mn-social.png'));

console.log('Rendered icon.png, favicon.png and mn-social.png');
