/**
 * Browser side of the export: draws the same map once more, larger and off the screen, paints
 * the drawing and the frame over it and hands over the file.
 */
import type { Map as MapLibre, StyleSpecification } from 'maplibre-gl';
import { loadMaplibre } from '#lib/maplibre.js';
import { loadPictureFonts, useFont } from '#lib/pictureText.js';
import { recordCanvas, toBlob } from '#lib/saveFile.js';
import type { LngLat } from './measure.js';
import { giveSigns } from './planeIcon.js';
import type { Box, Dot, Mark } from './scene.js';

export function paint(context: CanvasRenderingContext2D, marks: Mark[]) {
	for (const mark of marks) {
		context.save();
		context.globalAlpha *= mark.kind === 'path' ? (mark.opacity ?? 1) : 1;
		if (mark.kind === 'text') {
			useFont(context, mark.size, mark.weight, mark.family);
			context.fillStyle = mark.fill;
			context.textAlign = mark.anchor === 'middle' ? 'center' : (mark.anchor ?? 'start');
			context.fillText(mark.text, mark.x, mark.y);
		} else {
			if (mark.at) {
				context.translate(mark.at.x, mark.at.y);
				context.scale(mark.at.scale, mark.at.scale);
			}
			const path = new Path2D(mark.d);
			if (mark.fill) {
				context.save();
				context.globalAlpha *= mark.fillOpacity ?? 1;
				context.fillStyle = mark.fill;
				context.fill(path);
				context.restore();
			}
			if (mark.stroke) {
				context.strokeStyle = mark.stroke;
				context.lineWidth = mark.width ?? 1;
				context.lineJoin = context.lineCap = 'round';
				if (mark.dash) context.setLineDash(mark.dash);
				context.stroke(path);
			}
		}
		context.restore();
	}
}

export interface Shot {
	style: StyleSpecification;
	/** Size of the map on the page. */
	size: { w: number; h: number };
	camera: { lat: number; lng: number; zoom: number; bearing: number; pitch: number };
}

const settled = (map: MapLibre, longest: number) =>
	new Promise<void>((resolve) => {
		// A missing tile must not keep the picture waiting forever.
		const timer = setTimeout(resolve, longest);
		map.once('idle', () => {
			clearTimeout(timer);
			resolve();
		});
	});

/** The same view once more, out of sight; `use` gets it when everything has loaded. */
export async function withMap<T>(
	{ style, size, camera }: Shot,
	ratio: number,
	use: (map: MapLibre) => T | Promise<T>
): Promise<T> {
	const lib = await loadMaplibre();
	const holder = document.createElement('div');
	holder.setAttribute('aria-hidden', 'true');
	holder.style.cssText = `position:fixed;left:-20000px;top:0;width:${size.w}px;height:${size.h}px`;
	document.body.append(holder);
	let map: MapLibre | undefined;
	try {
		map = new lib.Map({
			container: holder,
			style,
			center: [camera.lng, camera.lat],
			zoom: camera.zoom,
			bearing: camera.bearing,
			pitch: camera.pitch,
			maxPitch: 78,
			interactive: false,
			attributionControl: false,
			renderWorldCopies: false,
			fadeDuration: 0,
			pixelRatio: ratio,
			maxCanvasSize: [8192, 8192],
			canvasContextAttributes: { preserveDrawingBuffer: true }
		});
		giveSigns(map);
		await settled(map, 25_000);
		return await use(map);
	} finally {
		map?.remove();
		holder.remove();
	}
}

export interface PictureJob extends Shot {
	/** The part of the page's map that goes into the picture. */
	crop: Box;
	width: number;
	height: number;
	/** The drawing in the page's own coordinates. */
	drawing: Mark[];
	/** Title, legend and the rest, measured from the corner of the picture. */
	frame: Mark[];
	brand: { image: HTMLImageElement; boxes: Box[]; opacity: number } | null;
}

function studio(width: number, height: number) {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('No canvas');
	return { canvas, context };
}

function finish(context: CanvasRenderingContext2D, job: PictureJob, scale: number) {
	context.setTransform(scale, 0, 0, scale, 0, 0);
	paint(context, job.frame);
	if (job.brand) {
		context.globalAlpha = job.brand.opacity;
		for (const { x, y, w, h } of job.brand.boxes) context.drawImage(job.brand.image, x, y, w, h);
		context.globalAlpha = 1;
	}
}

export async function toPicture(job: PictureJob): Promise<Blob> {
	await loadPictureFonts();
	const { crop, width, height } = job;
	const scale = width / crop.w;
	return withMap(job, scale, (map) => {
		const { canvas, context } = studio(width, height);
		const source = map.getCanvas();
		// The browser may have had to draw the map smaller than asked.
		const real = source.width / job.size.w;
		context.imageSmoothingQuality = 'high';
		context.drawImage(
			source,
			crop.x * real,
			crop.y * real,
			crop.w * real,
			crop.h * real,
			0,
			0,
			width,
			height
		);
		context.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
		paint(context, job.drawing);
		finish(context, job, scale);
		return toBlob(canvas);
	});
}

const FLIGHT = 4200;
const HOLD = 3000;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

export interface FlightJob extends PictureJob {
	/** Middle of the picture, where the flight ends. */
	target: LngLat;
	/** The drawing for a camera in flight. */
	draw: (project: (point: LngLat) => Dot | null) => Mark[];
}

/** A few seconds of video: the camera comes down to the place, then the drawing appears. */
export async function toFlight(job: FlightJob, progress: (share: number) => void): Promise<Blob> {
	await loadPictureFonts();
	const { crop, width, height, target, camera } = job;
	const scale = width / crop.w;
	const start = Math.max(1.2, camera.zoom - 4.5);
	const shot: Shot = {
		style: job.style,
		size: { w: crop.w, h: crop.h },
		camera: { ...camera, lng: target[0], lat: target[1] }
	};
	return withMap(shot, scale, async (map) => {
		// Every height is loaded before the camera rolls, so no tile pops up in the video.
		for (let zoom = camera.zoom; zoom > start - 0.5; zoom -= 0.75) {
			map.jumpTo({ zoom: Math.max(start, zoom) });
			await settled(map, 6_000);
			progress(((camera.zoom - zoom) / (camera.zoom - start + 0.5)) * 0.4);
		}
		const { canvas, context } = studio(width, height);
		const frame = (time: number) => {
			const share = ease(Math.min(1, Math.max(0, (time - 300) / FLIGHT)));
			map.jumpTo({ zoom: start + (camera.zoom - start) * share });
			map.redraw();
			context.setTransform(1, 0, 0, 1, 0, 0);
			context.drawImage(map.getCanvas(), 0, 0, width, height);
			const shown = Math.min(1, Math.max(0, (time - 300 - FLIGHT * 0.8) / 700));
			if (shown > 0) {
				context.setTransform(scale, 0, 0, scale, 0, 0);
				context.globalAlpha = shown;
				paint(
					context,
					job.draw((point) => {
						const { x, y } = map.project(point);
						return [x, y];
					})
				);
				context.globalAlpha = 1;
			}
			finish(context, job, scale);
		};
		return recordCanvas(canvas, 300 + FLIGHT + HOLD, frame, (share) => progress(0.4 + share * 0.6));
	});
}
