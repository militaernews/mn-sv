/** Browser side of the export: paints the shapes onto a canvas and hands over the file. */
import { ensureExportFonts } from '#lib/exportFonts.js';
import { PICTURE } from './colour.js';
import { FONTS, morph, pathOf, type Family, type Mark } from './marks.js';
import type { Measure, Scene } from './scene.js';
import type { Watermark } from './svg.js';

let ruler: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();

const fontOf = (size: number, weight: number, family: Family) =>
	`${weight} ${size}px ${FONTS[family]}`;

/** Real text widths from the browser, measured once per text and font. */
export const canvasMeasure: Measure = (text, size, weight, family) => {
	ruler ??= document.createElement('canvas').getContext('2d');
	if (!ruler) return text.length * size * 0.55;
	const key = `${family}${weight}${text}`;
	let width = widths.get(key);
	if (width === undefined) {
		ruler.font = fontOf(100, weight, family);
		width = ruler.measureText(text).width / 100;
		if (widths.size > 5000) widths.clear();
		widths.set(key, width);
	}
	return width * size;
};

/** Loads the picture's fonts; widths measured with a stand-in font are thrown away. */
export async function loadChartFonts() {
	await ensureExportFonts();
	widths.clear();
}

function paint(context: CanvasRenderingContext2D, marks: Mark[]) {
	for (const mark of marks) {
		if (mark.opacity <= 0) continue;
		context.globalAlpha = mark.opacity;
		if (mark.kind === 'text') {
			context.font = fontOf(mark.size, mark.weight, mark.family);
			context.fillStyle = mark.fill;
			context.textAlign = mark.anchor === 'middle' ? 'center' : mark.anchor;
			context.save();
			context.translate(mark.x, mark.y);
			if (mark.rotate) context.rotate((mark.rotate * Math.PI) / 180);
			context.fillText(mark.text, 0, 0);
			context.restore();
			continue;
		}
		const outline = pathOf(mark);
		if (!outline) continue;
		const path = new Path2D(outline);
		if (mark.kind === 'line') {
			context.strokeStyle = mark.stroke;
			context.lineWidth = mark.width;
			context.lineJoin = 'round';
			context.lineCap = 'round';
			context.stroke(path);
			continue;
		}
		context.fillStyle = mark.fill;
		context.fill(path);
		if (mark.kind === 'dot' && mark.ringWidth) {
			context.strokeStyle = mark.ring;
			context.lineWidth = mark.ringWidth;
			context.stroke(path);
		}
	}
	context.globalAlpha = 1;
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
	const image = new Image();
	image.src = src;
	try {
		await image.decode();
		return image;
	} catch {
		// Without the watermark the picture is still right.
		return null;
	}
}

/** A canvas with everything ready to paint one frame after the other. */
async function studio(scene: Scene, watermark: Watermark | null, scale: number) {
	await loadChartFonts();
	const image = watermark && scene.watermarks.length ? await loadImage(watermark.src) : null;
	const canvas = document.createElement('canvas');
	// Video encoders want even sizes.
	canvas.width = Math.round((scene.width * scale) / 2) * 2;
	canvas.height = Math.round((scene.height * scale) / 2) * 2;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('No canvas');
	const frame = (marks: Mark[]) => {
		context.setTransform(scale, 0, 0, scale, 0, 0);
		context.fillStyle = PICTURE.background;
		context.fillRect(0, 0, scene.width, scene.height);
		paint(context, marks);
		if (!image || !watermark) return;
		context.globalAlpha = watermark.opacity;
		for (const { x, y, w, h } of scene.watermarks) context.drawImage(image, x, y, w, h);
		context.globalAlpha = 1;
	};
	return { canvas, frame };
}

export async function toPng(scene: Scene, watermark: Watermark | null): Promise<Blob> {
	const { canvas, frame } = await studio(scene, watermark, 2);
	frame(scene.marks);
	return new Promise((resolve, reject) =>
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png')
	);
}

const VIDEO_TYPES = [
	'video/mp4;codecs=avc1.640028',
	'video/mp4;codecs=avc1',
	'video/mp4',
	'video/webm;codecs=vp9',
	'video/webm'
];

/** The format this browser can record, MP4 first because messengers play it in the chat. */
export const videoType = () =>
	typeof MediaRecorder === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype)
		? null
		: (VIDEO_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null);

const DRAWING = 1800;
const HOLD = 2700;

/** Records the chart while it draws itself, then holds the finished picture. */
export async function toVideo(
	scene: Scene,
	watermark: Watermark | null,
	progress: (share: number) => void
): Promise<Blob> {
	const type = videoType();
	if (!type) throw new Error('No recorder');
	const { canvas, frame } = await studio(scene, watermark, 1);
	frame(morph(null, scene.marks, 0));
	const recorder = new MediaRecorder(canvas.captureStream(30), {
		mimeType: type,
		videoBitsPerSecond: 8_000_000
	});
	const chunks: Blob[] = [];
	recorder.ondataavailable = ({ data }) => data.size && chunks.push(data);
	const finished = new Promise<void>((resolve, reject) => {
		recorder.onstop = () => resolve();
		recorder.onerror = () => reject(new Error('Recording failed'));
	});
	recorder.start(250);
	const began = performance.now();
	await new Promise<void>((resolve) => {
		const tick = () => {
			const time = performance.now() - began;
			frame(morph(null, scene.marks, Math.min(1, Math.max(0, (time - 200) / DRAWING))));
			progress(Math.min(1, time / (DRAWING + HOLD)));
			if (time < DRAWING + HOLD) requestAnimationFrame(tick);
			else resolve();
		};
		requestAnimationFrame(tick);
	});
	recorder.stop();
	await finished;
	return new Blob(chunks, { type: type.split(';')[0] });
}

/** A file opened elsewhere cannot follow links to this site, so its picture travels inside. */
export async function embedded(src: string): Promise<string> {
	if (src.startsWith('data:')) return src;
	const blob = await (await fetch(src)).blob();
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});
}

/** "Russian Losses in Kharkiv" → "russian-losses-in-kharkiv.png" */
export const fileName = (title: string, extension: string) =>
	`${
		title
			.normalize('NFKD')
			.replace(/\p{M}/gu, '')
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]+/gu, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 60) || 'chart'
	}.${extension}`;

export function saveFile(blob: Blob, name: string) {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = name;
	link.click();
	// Phones ask where to save first, so the file has to stay reachable for a while.
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
