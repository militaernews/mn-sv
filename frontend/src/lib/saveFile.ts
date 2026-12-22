/** Hands files over to the reader and records canvases as video. Browser only. */

/** "Russian Losses in Kharkiv" → "russian-losses-in-kharkiv.png" */
export const fileName = (title: string, extension: string, fallback: string) =>
	`${
		title
			.normalize('NFKD')
			.replace(/\p{M}/gu, '')
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]+/gu, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 60) || fallback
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

/** A loaded picture, or null: without its watermark a picture is still right. */
export async function loadImage(src: string): Promise<HTMLImageElement | null> {
	const image = new Image();
	image.src = src;
	try {
		await image.decode();
		return image;
	} catch {
		return null;
	}
}

export const toBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
	new Promise((resolve, reject) =>
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png')
	);

/** A file opened elsewhere cannot follow links to this site, so its picture travels inside. */
export async function embedded(src: string | Blob): Promise<string> {
	if (typeof src === 'string' && src.startsWith('data:')) return src;
	const blob = typeof src === 'string' ? await (await fetch(src)).blob() : src;
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});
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

/** Records a canvas for `length` milliseconds while `frame` paints it. */
export async function recordCanvas(
	canvas: HTMLCanvasElement,
	length: number,
	frame: (time: number) => void,
	progress: (share: number) => void
): Promise<Blob> {
	const type = videoType();
	if (!type) throw new Error('No recorder');
	frame(0);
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
			const time = Math.min(length, performance.now() - began);
			frame(time);
			progress(time / length);
			if (time < length) requestAnimationFrame(tick);
			else resolve();
		};
		requestAnimationFrame(tick);
	});
	recorder.stop();
	await finished;
	return new Blob(chunks, { type: type.split(';')[0] });
}
