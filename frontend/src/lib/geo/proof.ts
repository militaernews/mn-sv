/** The proof picture: photo and map next to each other, the same things with the same number. */
import type { StyleSpecification } from 'maplibre-gl';
import { loadPictureFonts, useFont } from '#lib/pictureText.js';
import { toBlob } from '#lib/saveFile.js';
import { withMap } from './export.js';
import { fitCamera, type LngLat } from './measure.js';
import { inkOn, type Box } from './scene.js';

const GAP = 8;
const FOOT = 92;

/** Wide photos go above the map, upright ones beside it, so that both stay large. */
export function proofBoxes(w: number, h: number) {
	const wide = w / h > 1.15;
	const side = wide
		? { w: 1400, h: Math.round((1400 * h) / w) }
		: { w: Math.round((1150 * w) / h), h: 1150 };
	const picture: Box = { x: 0, y: 0, ...side };
	const map: Box = wide ? { x: 0, y: side.h + GAP, ...side } : { x: side.w + GAP, y: 0, ...side };
	const width = wide ? side.w : side.w * 2 + GAP;
	const height = (wide ? side.h * 2 + GAP : side.h) + FOOT;
	return { width, height, picture, map, foot: { x: 0, y: height - FOOT, w: width, h: FOOT } };
}

export interface Proof {
	image: HTMLImageElement;
	pairs: { id: number; spot: [number, number]; at: LngLat; colour: string }[];
	style: StyleSpecification;
	bearing: number;
	title: string;
	/** Coordinates and sources, below the pictures. */
	line: string;
	credit: string;
	brand: { image: HTMLImageElement; aspect: number; opacity: number } | null;
}

export async function toProof({ image, pairs, style, bearing, title, line, credit, brand }: Proof) {
	await loadPictureFonts();
	const { width, height, picture, map, foot } = proofBoxes(image.naturalWidth, image.naturalHeight);
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('No canvas');
	context.fillStyle = '#0a1a30';
	context.fillRect(0, 0, width, height);
	context.imageSmoothingQuality = 'high';
	context.drawImage(image, picture.x, picture.y, picture.w, picture.h);

	const dot = (x: number, y: number, id: number, colour: string) => {
		context.beginPath();
		context.arc(x, y, 21, 0, 2 * Math.PI);
		context.fillStyle = colour;
		context.fill();
		context.lineWidth = 4;
		context.strokeStyle = '#ffffff';
		context.stroke();
		context.fillStyle = inkOn(colour);
		useFont(context, 23, 800, 'title');
		context.textAlign = 'center';
		context.fillText(String(id), x, y + 8);
	};

	// Half the size with twice the pixels: the map's own texts stay readable.
	const size = { w: map.w / 2, h: map.h / 2 };
	const room = 0.7;
	const camera = fitCamera(
		pairs.map(({ at }) => at),
		size.w * room,
		size.h * room,
		bearing
	);
	await withMap({ style, size, camera: { ...camera, bearing, pitch: 0 } }, 2, (live) => {
		context.drawImage(live.getCanvas(), map.x, map.y, map.w, map.h);
		for (const { id, at, colour } of pairs) {
			const { x, y } = live.project(at);
			dot(map.x + x * 2, map.y + y * 2, id, colour);
		}
	});
	for (const { id, spot, colour } of pairs)
		dot(picture.x + spot[0] * picture.w, picture.y + spot[1] * picture.h, id, colour);

	context.textAlign = 'left';
	context.fillStyle = '#ffffff';
	useFont(context, 30, 800, 'title');
	const brandWidth = brand ? 44 * brand.aspect + 56 : 28;
	const room2 = width - brandWidth - 28;
	context.fillText(title || line, 28, foot.y + 42, room2);
	context.fillStyle = '#b9cbe0';
	useFont(context, 20, 500, 'text');
	context.fillText([title && line, credit].filter(Boolean).join('  ·  '), 28, foot.y + 72, room2);
	if (brand) {
		context.globalAlpha = brand.opacity;
		const w = 44 * brand.aspect;
		context.drawImage(brand.image, width - w - 28, foot.y + (FOOT - 44) / 2, w, 44);
	}
	return toBlob(canvas);
}
