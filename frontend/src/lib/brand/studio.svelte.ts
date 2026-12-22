/** The state of the brand page: the asset that is being adjusted, what it stands on, and the
 *  files made from it. Everything is drawn in this browser. */
import type opentype from 'opentype.js';
import { BRAND_ASSETS, type BrandAsset } from '../brandAssets.js';
import {
	brandFileName,
	parseBrandFont,
	renderBrandSvg,
	type BrandInput
} from '../brandTemplate.js';
import { contrast } from '../chart/colour.js';
import { begin, record, redo, undo } from '../history.js';
import { embedded, loadImage, toBlob } from '../saveFile.js';
import { changesOf, defaultsOf, isPoster, type Draft, type FontId, type Options } from './draft.js';
import { contrastOn, inside, spanOf, spanOfPixels, type Span, type Spot } from './ground.js';
import { zip, type ZipFile } from './zip.js';

export const GROUNDS = ['dark', 'light', 'transparent', 'colour', 'photo'] as const;
export type Ground = (typeof GROUNDS)[number];
/** The page backgrounds of the two themes. */
export const GROUND_COLOURS = { dark: '#06142a', light: '#eef5fb' } as const;

/** Most pixels on the longer side of a photo that is saved with a logo. */
const LONGEST_SIDE = 4096;
/** The radar disc behind the text of the posters. */
const DISC = '#0d2648';

export interface Photo {
	url: string;
	image: HTMLImageElement;
	name: string;
	/** Height by width. */
	ratio: number;
	/** A small copy that is measured. */
	pixels: ImageData;
}

/** A part of the artwork and how well it stands out. */
export interface Part {
	text: string;
	contrast: number;
}

interface Artwork {
	href: string;
	width: number;
	height: number;
}

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

function base64(buffer: ArrayBuffer): string {
	const bytes = new Uint8Array(buffer);
	let binary = '';
	for (let at = 0; at < bytes.length; at += 0x8000)
		binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
	return btoa(binary);
}

/** Text is drawn as outlines, so no web font is needed. */
async function drawn(svg: string): Promise<HTMLImageElement> {
	const image = await loadImage(svgUrl(svg));
	if (!image) throw new Error('The artwork cannot be drawn');
	return image;
}

function canvasOf(width: number, height: number) {
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(width));
	canvas.height = Math.max(1, Math.round(height));
	const context = canvas.getContext('2d');
	if (!context) throw new Error('Canvas is not available');
	return { canvas, context };
}

export class Studio {
	#history = $state.raw(
		begin<Draft>({ asset: BRAND_ASSETS[0].id, options: defaultsOf(BRAND_ASSETS[0]) })
	);
	readonly draft = $derived(this.#history.present);
	readonly options = $derived(this.draft.options);
	readonly asset = $derived(
		BRAND_ASSETS.find((asset) => asset.id === this.draft.asset) ?? BRAND_ASSETS[0]
	);
	readonly changed = $derived(Object.keys(changesOf(this.draft)).length > 0);
	readonly canUndo = $derived(this.#history.past.length > 0);
	readonly canRedo = $derived(this.#history.future.length > 0);

	/** Quick changes of the same field count as one step. */
	change(patch: Partial<Options>, key = Object.keys(patch).join()) {
		const { asset, options } = this.draft;
		if (patch.font) void this.#loadFont(patch.font);
		this.#history = record(this.#history, { asset, options: { ...options, ...patch } }, key);
	}
	open(draft: Draft) {
		this.#history = record(this.#history, draft);
		void this.#prepare(this.asset, draft.options);
	}
	/** Another asset starts the way it ships; undo brings the last draft back. */
	pick(asset: BrandAsset) {
		if (asset.id !== this.draft.asset) this.open({ asset: asset.id, options: defaultsOf(asset) });
	}
	reset() {
		this.open({ asset: this.draft.asset, options: defaultsOf(this.asset) });
	}
	undo() {
		this.#history = undo(this.#history);
		void this.#prepare(this.asset, this.options);
	}
	redo() {
		this.#history = redo(this.#history);
		void this.#prepare(this.asset, this.options);
	}

	// ── Fonts and pictures, loaded once and used for previews and files.

	#fontData = $state.raw<Partial<Record<FontId, ArrayBuffer>>>({});
	/** The parsed fonts. */
	faces = $state.raw<Partial<Record<FontId, opentype.Font>>>({});
	#artwork = $state.raw<Record<string, Artwork>>({});
	#pending = new Map<string, Promise<unknown>>();
	/** An own watermark for the posters, as a data URL. */
	watermarkData = $state('');

	/** Runs a download once; a failed one is tried again next time. */
	#once(key: string, load: () => Promise<unknown>) {
		let pending = this.#pending.get(key);
		if (!pending) {
			pending = load().catch(() => this.#pending.delete(key));
			this.#pending.set(key, pending);
		}
		return pending;
	}

	#loadFont(id: FontId) {
		return this.#once(id, async () => {
			// The server unpacks the shipped woff2: the font reader needs the raw letters.
			const response = await fetch(`/api/brand/font/${id}`);
			if (!response.ok) throw new Error('Font not available');
			const buffer = await response.arrayBuffer();
			const face = await parseBrandFont(buffer);
			// Only now: two fonts load at the same time, and neither may drop the other.
			this.#fontData = { ...this.#fontData, [id]: buffer };
			this.faces = { ...this.faces, [id]: face };
		});
	}

	#loadArtwork({ src, width, height }: BrandAsset) {
		if (!src) return Promise.resolve();
		return this.#once(src, async () => {
			// Travels inside the exported file, so that one stands on its own.
			const href = await embedded(src);
			const image = await loadImage(href);
			if (!image) throw new Error('Picture not available');
			const loaded = {
				href,
				width: image.naturalWidth || width,
				height: image.naturalHeight || height
			};
			this.#artwork = { ...this.#artwork, [src]: loaded };
		});
	}

	#prepare(asset: BrandAsset, options: Options) {
		return asset.variant === 'image' ? this.#loadArtwork(asset) : this.#loadFont(options.font);
	}

	/** Loads the fonts of the wordmarks and posters in the list. A draft from a link is where
	 *  the history begins. */
	start(draft?: Draft | null) {
		if (draft) this.#history = begin(draft);
		void this.#loadFont('hp');
		void this.#loadFont('blackout');
		void this.#prepare(this.asset, this.options);
	}

	// ── The artwork

	#input(
		asset: BrandAsset,
		options: Options,
		{ editable = false, outputWidth }: { editable?: boolean; outputWidth?: number } = {}
	): BrandInput | null {
		const base = { ...options, variant: asset.variant, outputWidth };
		if (asset.variant === 'image') {
			const artwork = this.#artwork[asset.src ?? ''];
			return artwork
				? {
						...base,
						imageHref: artwork.href,
						imageWidth: artwork.width,
						imageHeight: artwork.height
					}
				: null;
		}
		const font = this.#fontData[options.font];
		return {
			...base,
			watermarkData: options.watermark === 'custom' ? this.watermarkData : undefined,
			typeface: this.faces[options.font],
			outlineText: !editable,
			...(editable && font ? { fontData: base64(font), fontMime: 'font/ttf' } : {})
		};
	}

	/** The asset as a picture, or an empty text while its parts are still loading. */
	picture(asset: BrandAsset, options: Options): string {
		const input = this.#input(asset, options);
		return input ? svgUrl(renderBrandSvg(input)) : '';
	}
	readonly #svg = $derived.by(() => {
		const input = this.#input(this.asset, this.options);
		return input ? renderBrandSvg(input) : '';
	});
	readonly preview = $derived(this.#svg && svgUrl(this.#svg));

	/** Height by width of what is being adjusted. */
	readonly ratio = $derived.by(() => {
		const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(this.#svg);
		return box ? Number(box[2]) / Number(box[1]) : this.asset.height / this.asset.width;
	});

	// ── What it stands on

	ground = $state<Ground>('dark');
	colour = $state('#facc15');
	photo = $state.raw<Photo | null>(null);
	#spot = $state.raw<Spot>({ x: 0.5, y: 0.5, width: 0.4 });
	/** Where the asset sits on the photo. */
	readonly spot = $derived(
		this.photo ? inside(this.#spot, this.ratio, this.photo.ratio) : this.#spot
	);
	place(spot: Partial<Spot>) {
		this.#spot = { ...this.spot, ...spot };
	}

	/** Opens a photo for the preview. It stays in this browser. */
	async usePhoto(file: Blob, name: string) {
		const url = URL.createObjectURL(file);
		const image = await loadImage(url);
		if (!image?.naturalWidth) {
			URL.revokeObjectURL(url);
			throw new Error('Not a picture');
		}
		const width = Math.min(320, image.naturalWidth);
		const ratio = image.naturalHeight / image.naturalWidth;
		const { canvas, context } = canvasOf(width, width * ratio);
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
		this.dropPhoto();
		this.photo = { url, image, name, ratio, pixels };
		this.ground = 'photo';
	}
	dropPhoto() {
		if (this.photo) URL.revokeObjectURL(this.photo.url);
		this.photo = null;
	}

	/** How dark and light it is behind the asset; null when nobody can know. */
	readonly behind = $derived.by((): Span | null => {
		const { background } = this.options;
		if (background !== 'transparent') return spanOf(background);
		if (this.ground === 'transparent') return null;
		if (this.ground === 'colour') return spanOf(this.colour);
		if (this.ground !== 'photo') return spanOf(GROUND_COLOURS[this.ground]);
		if (!this.photo) return null;
		const { pixels, ratio } = this.photo;
		const { x, y, width } = this.spot;
		const wide = Math.max(1, Math.round(width * pixels.width));
		const tall = Math.max(1, Math.round(((width * this.ratio) / ratio) * pixels.height));
		const within = (at: number, most: number) => Math.min(most, Math.max(0, Math.round(at)));
		const left = within(x * pixels.width - wide / 2, pixels.width - wide);
		const top = within(y * pixels.height - tall / 2, pixels.height - tall);
		const data = new Uint8ClampedArray(wide * tall * 4);
		for (let line = 0; line < tall; line++) {
			const from = ((top + line) * pixels.width + left) * 4;
			data.set(pixels.data.subarray(from, from + wide * 4), line * wide * 4);
		}
		return spanOfPixels(data);
	});

	/** The parts that have to be read, with their weakest contrast. Empty for pictures that
	 *  bring their own background, null when the background is unknown. */
	readonly parts = $derived.by((): Part[] | null => {
		const { asset, options, behind } = this;
		if (asset.variant === 'image') return [];
		if (isPoster(asset)) {
			const outside = this.#runsOver() && options.background !== 'transparent';
			const read = (hex: string) =>
				Math.min(contrast(hex, DISC), outside ? contrast(hex, options.background) : Infinity);
			return [
				{ text: `${options.line1} ${options.line2}`.trim(), contrast: read(options.textColor) },
				{ text: options.subline.trim(), contrast: read(options.accent) }
			].filter((part) => part.text);
		}
		return (
			behind &&
			[
				{ text: options.line1.trim(), contrast: contrastOn(options.textColor, behind) },
				{ text: options.line2.trim(), contrast: contrastOn(options.secondaryColor, behind) }
			].filter((part) => part.text)
		);
	});

	/** Whether the text of a poster is wider than the radar behind it. */
	#runsOver() {
		const { line1, line2, subline, font } = this.options;
		const face = this.faces[font];
		if (!face) return false;
		const wide = this.asset.variant === 'wide';
		const radius = (wide ? 900 : 1080) * 0.46;
		const size = wide ? 180 : 130;
		const reach = 2 * Math.sqrt(radius ** 2 - (size * 1.05) ** 2);
		return (
			Math.max(face.getAdvanceWidth(line1, size), face.getAdvanceWidth(line2, size)) > reach ||
			face.getAdvanceWidth(subline, wide ? 34 : 30) > reach * 0.8
		);
	}

	/** Letters of the draft that its font does not have. */
	readonly missing = $derived.by(() => {
		const { line1, line2, subline, font } = this.options;
		return this.asset.text ? this.missingIn(font, line1 + line2 + subline) : [];
	});
	missingIn(font: FontId, text: string): string[] {
		const face = this.faces[font];
		if (!face) return [];
		return [...new Set(Array.from(text))].filter(
			(letter) => letter.trim() && face.charToGlyphIndex(letter) === 0
		);
	}

	// ── Files

	async svgFile(asset = this.asset, options = this.options): Promise<Blob> {
		await this.#prepare(asset, options);
		const input = this.#input(asset, options, { editable: true });
		if (!input) throw new Error('Asset is not available');
		return new Blob([renderBrandSvg(input)], { type: 'image/svg+xml' });
	}

	async pngFile(width: number, asset = this.asset, options = this.options): Promise<Blob> {
		await this.#prepare(asset, options);
		const input = this.#input(asset, options, { outputWidth: width });
		if (!input) throw new Error('Asset is not available');
		try {
			const image = await drawn(renderBrandSvg(input));
			const { canvas, context } = canvasOf(
				width,
				(width * image.naturalHeight) / image.naturalWidth
			);
			context.drawImage(image, 0, 0, canvas.width, canvas.height);
			return await toBlob(canvas);
		} catch {
			return this.#pngFromServer(input, width, options.font);
		}
	}

	/** For browsers that cannot draw it. */
	async #pngFromServer(input: BrandInput, width: number, font: FontId): Promise<Blob> {
		const { typeface: _face, fontData: _data, outlineText: _outline, ...body } = input;
		const response = await fetch('/api/brand/render', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...body, font, size: width })
		});
		if (!response.ok) throw new Error(`Render failed (${response.status})`);
		const { pngUrl } = (await response.json()) as { pngUrl: string };
		return (await fetch(pngUrl)).blob();
	}

	/** The photo with the asset on it. Drawn anew, so nothing the camera wrote into the file,
	 *  such as the place, gets into the new one. */
	async photoFile(): Promise<{ blob: Blob; name: string }> {
		if (!this.photo) throw new Error('No photo');
		const { image, name } = this.photo;
		const fit = Math.min(1, LONGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
		const { canvas, context } = canvasOf(image.naturalWidth * fit, image.naturalHeight * fit);
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		await this.#prepare(this.asset, this.options);
		const width = this.spot.width * canvas.width;
		const input = this.#input(this.asset, this.options, { outputWidth: Math.ceil(width) });
		if (!input) throw new Error('Asset is not available');
		const height = width * this.ratio;
		context.drawImage(
			await drawn(renderBrandSvg(input)),
			this.spot.x * canvas.width - width / 2,
			this.spot.y * canvas.height - height / 2,
			width,
			height
		);
		const blob = await toBlob(canvas);
		return { blob, name: `${name.replace(/\.[^.]+$/, '') || 'photo'}-militaernews.png` };
	}

	/** Several assets as they ship, in one ZIP. */
	async zipFile(
		assets: readonly BrandAsset[],
		format: 'svg' | 'png',
		width: number,
		progress: (done: number) => void
	): Promise<Blob> {
		const files: ZipFile[] = [];
		for (const asset of assets) {
			const options = defaultsOf(asset);
			const blob =
				format === 'svg'
					? await this.svgFile(asset, options)
					: await this.pngFile(width, asset, options);
			files.push({
				name: brandFileName(asset.id, format, format === 'png' ? width : undefined),
				bytes: new Uint8Array(await blob.arrayBuffer())
			});
			progress(files.length);
		}
		return new Blob([zip(files)], { type: 'application/zip' });
	}
}
