/** Browser side of the export: paints the shapes onto a canvas and hands over the file. */
import { fontOf, loadPictureFonts } from '#lib/pictureText.js';
import { loadImage, recordCanvas, toBlob } from '#lib/saveFile.js';
import { PICTURE } from './colour.js';
import { morph, pathOf, type Mark } from './marks.js';
import type { Scene } from './scene.js';
import type { Watermark } from './svg.js';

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

/** A canvas with everything ready to paint one frame after the other. */
async function studio(scene: Scene, watermark: Watermark | null, scale: number) {
	await loadPictureFonts();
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
	return toBlob(canvas);
}

const DRAWING = 1800;
const HOLD = 2700;

/** Records the chart while it draws itself, then holds the finished picture. */
export async function toVideo(
	scene: Scene,
	watermark: Watermark | null,
	progress: (share: number) => void
): Promise<Blob> {
	const { canvas, frame } = await studio(scene, watermark, 1);
	return recordCanvas(
		canvas,
		DRAWING + HOLD,
		(time) => frame(morph(null, scene.marks, Math.min(1, Math.max(0, (time - 200) / DRAWING)))),
		progress
	);
}
