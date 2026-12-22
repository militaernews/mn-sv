<script lang="ts">
	/** The finished picture on top of the live map: what is inside the frame gets saved. */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import {
		DEFAULT_CHART_WATERMARK,
		normalizeChartWatermark,
		watermarkAspect,
		watermarkSrc
	} from '#lib/brandWatermark.js';
	import type { CountryShape } from '#lib/intel/world.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { canvasMeasure, loadPictureFonts, roughMeasure } from '#lib/pictureText.js';
	import { fileName, loadImage, saveFile, videoType } from '#lib/saveFile.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { toFlight, toPicture, type PictureJob } from './export.js';
	import MarkShapes from './MarkShapes.svelte';
	import { maps } from './maps.svelte.js';
	import type { LngLat } from './measure.js';
	import { FORMATS, layoutPicture, type PictureInput } from './picture.js';
	import { drawItems, type Box } from './scene.js';
	import { stage } from './stage.svelte.js';
	import { ICONS } from './symbols.js';

	let { crop }: { crop: Box } = $props();
	const overview = $derived(maps.doc.overview);

	let fonts = $state(false);
	let world = $state.raw<CountryShape[] | null>(null);
	onMount(() => {
		loadPictureFonts().then(() => (fonts = true));
	});
	$effect(() => {
		if (overview && !world) import('#lib/intel/world.js').then((file) => (world = file.WORLD));
	});

	const brand = $derived(
		page.data?.watermark ? normalizeChartWatermark(page.data.watermark) : DEFAULT_CHART_WATERMARK
	);
	const src = $derived(watermarkSrc(brand.asset, 'tight'));
	const measure = $derived(fonts ? canvasMeasure : roughMeasure);

	const place = (x: number, y: number): LngLat => {
		const { lng, lat } = stage.map!.unproject([x, y]);
		return [lng, lat];
	};
	const input = $derived.by((): PictureInput => {
		const { camera, map } = stage;
		const middle = map ? place(crop.x + crop.w / 2, crop.y + crop.h / 2) : [camera.lng, camera.lat];
		const span = (crop.w * 360) / (512 * 2 ** camera.zoom);
		return {
			w: crop.w,
			h: crop.h,
			board: maps.doc,
			k: stage.scale,
			locale: localeState.value,
			measure,
			icons: ICONS,
			scale: camera.pitch < 1 ? { lat: middle[1], zoom: camera.zoom } : null,
			bearing: camera.bearing,
			credit: stage.credit,
			watermark: src
				? { corners: brand.positions, aspect: watermarkAspect(brand.asset, 'tight') }
				: null,
			// A view of half the world needs no map that shows where it is.
			overview:
				overview && world && span < 45 ? { world, lng: middle[0], lat: middle[1], span } : null
		};
	});
	const parts = $derived(layoutPicture(input));

	async function job(sharp: boolean): Promise<PictureJob> {
		const { width, height } = FORMATS[stage.picture];
		const style = stage.style(localeState.value, sharp);
		if (!style || !stage.map) throw new Error('The map is still loading');
		const image = src && parts.brands.length ? await loadImage(src) : null;
		const drawn = drawItems(maps.doc.items, {
			project: stage.project,
			icons: ICONS,
			measure,
			locale: localeState.value,
			k: stage.scale,
			within: crop
		});
		return {
			style,
			size: stage.size,
			camera: stage.camera,
			crop,
			width,
			height,
			drawing: [...stage.guide, ...drawn.flatMap(({ marks }) => marks)],
			frame: parts.marks,
			brand: image && { image, boxes: parts.brands, opacity: brand.opacity }
		};
	}

	const title = () => maps.doc.title || maps.doc.items.find((item) => item.name)?.name || '';

	export async function save() {
		const width = FORMATS[stage.picture].width;
		saveFile(await toPicture(await job(width / crop.w > 1.4)), fileName(title(), 'png', 'map'));
		toasts.show(m.chSaved());
	}
	/** Safari only allows copying when the promise is handed over inside the click. */
	export const copy = () =>
		navigator.clipboard.write([
			new ClipboardItem({ 'image/png': job(true).then((ready) => toPicture(ready)) })
		]);
	export async function share() {
		const file = new File([await toPicture(await job(true))], fileName(title(), 'png', 'map'), {
			type: 'image/png'
		});
		await navigator.share({ files: [file], title: title() || undefined });
	}
	export async function film(progress: (share: number) => void) {
		if (!videoType()) throw new Error('No recorder');
		const ready = await job(false);
		const locale = localeState.value;
		const video = await toFlight(
			{
				...ready,
				target: place(crop.x + crop.w / 2, crop.y + crop.h / 2),
				draw: (project) =>
					drawItems(maps.doc.items, {
						project,
						icons: ICONS,
						measure,
						locale,
						k: stage.scale,
						within: crop
					}).flatMap(({ marks }) => marks)
			},
			progress
		);
		saveFile(video, fileName(title(), video.type.includes('mp4') ? 'mp4' : 'webm', 'map'));
		toasts.show(m.chVideoSaved());
	}
</script>

<svg class="frame" aria-hidden="true" data-watermark={brand.asset}>
	<path
		class="outside"
		fill-rule="evenodd"
		d="M0 0H{stage.size.w}V{stage.size.h}H0ZM{crop.x} {crop.y}V{crop.y + crop.h}H{crop.x +
			crop.w}V{crop.y}Z"
	/>
	<g transform="translate({crop.x} {crop.y})">
		<MarkShapes marks={parts.marks} />
		{#if src}
			{#each parts.brands as box, i (i)}
				<image
					href={src}
					x={box.x}
					y={box.y}
					width={box.w}
					height={box.h}
					opacity={brand.opacity}
				/>
			{/each}
		{/if}
	</g>
	<rect x={crop.x} y={crop.y} width={crop.w} height={crop.h} />
</svg>

<style>
	.frame {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
		pointer-events: none;
		user-select: none;
	}
	.outside {
		fill: rgb(4 12 26 / 0.62);
	}
	rect {
		fill: none;
		stroke: #ffffff;
		stroke-width: 1.5;
	}
</style>
