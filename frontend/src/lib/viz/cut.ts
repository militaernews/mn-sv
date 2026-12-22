/** Cuts what is searched out of a photo or a video on the page. Browser only. */
import { pixels, type Area } from './area.js';

export type Shown = HTMLImageElement | HTMLVideoElement;

/** The service compares tiny versions, so a larger upload would only take longer. */
const UPLOAD_EDGE = 1280;
const NOTE_EDGE = 320;

const sizeOf = (shown: Shown) =>
	shown instanceof HTMLVideoElement
		? { width: shown.videoWidth, height: shown.videoHeight }
		: { width: shown.naturalWidth, height: shown.naturalHeight };

function drawn(shown: Shown, area: Area, edge: number): HTMLCanvasElement | null {
	const { width, height } = sizeOf(shown);
	if (!width || !height) return null;
	const { x, y, w, h } = pixels(area, width, height);
	const scale = Math.min(1, edge / Math.max(w, h));
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(w * scale));
	canvas.height = Math.max(1, Math.round(h * scale));
	const context = canvas.getContext('2d');
	if (!context) return null;
	// A transparent picture would turn black as a JPEG.
	context.fillStyle = '#ffffff';
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.drawImage(shown, x, y, w, h, 0, 0, canvas.width, canvas.height);
	return canvas;
}

/** The cut-out as a JPEG to search with, or null when the picture cannot be read. */
export async function cutOut(shown: Shown, area: Area): Promise<Blob | null> {
	const canvas = drawn(shown, area, UPLOAD_EDGE);
	if (!canvas) return null;
	return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
}

/** A small version to remember a search by. Its fingerprint hardly differs, so the search can
 *  be repeated with it. */
export function note(shown: Shown, area: Area, edge = NOTE_EDGE): string {
	return drawn(shown, area, edge)?.toDataURL('image/webp', 0.75) ?? '';
}
