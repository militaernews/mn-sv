<script lang="ts">
	import { onMount, tick } from 'svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import Watermark from '#lib/brand/Watermark.svelte';
	import CornerPicker from '#lib/brand/CornerPicker.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { getInitData } from '#lib/telegram.js';
	import {
		brandFileName,
		parseBrandFont,
		renderBrandSvg,
		type BrandInput,
		type PosterWatermark
	} from '#lib/brandTemplate.js';
	import type opentype from 'opentype.js';
	import { BRAND_ASSETS, BRAND_GROUPS, PNG_SIZES, type BrandAsset } from '#lib/brandAssets.js';
	import {
		DEFAULT_CHART_WATERMARK,
		DEFAULT_WATERMARK_POSITIONS,
		WATERMARK_ASSETS,
		watermarkAspect,
		watermarkSrc,
		type ChartWatermark,
		type WatermarkAsset,
		type WatermarkPosition
	} from '#lib/brandWatermark.js';
	import IconDownload from '~icons/lucide/download';
	import IconFileArchive from '~icons/lucide/file-archive';
	import IconImage from '~icons/lucide/image';
	import IconLayers from '~icons/lucide/layers';
	import IconPencil from '~icons/lucide/pencil';
	import IconRotate from '~icons/lucide/rotate-ccw';
	import IconSave from '~icons/lucide/save';
	import IconStamp from '~icons/lucide/stamp';

	const s = (key: string) =>
		(m as unknown as Record<string, (() => string) | undefined>)[key]?.() ?? '';

	// ── Fonts and images, loaded once and reused for previews and exports.

	type FontId = 'hp' | 'blackout' | 'noto';
	// The server unpacks the shipped woff2 into a TTF: opentype.js cannot parse woff2.
	const FONTS: Record<FontId, { file: string; mime: string }> = {
		hp: { file: '/api/brand/font/hp', mime: 'font/ttf' },
		blackout: { file: '/api/brand/font/blackout', mime: 'font/ttf' },
		noto: { file: '/api/brand/font/noto', mime: 'font/ttf' }
	};
	const fontCache = new Map<FontId, Promise<ArrayBuffer | null>>();
	let loadedFonts = $state<Partial<Record<FontId, ArrayBuffer>>>({});
	// Parsed lazily too: opentype.js is fetched with the first font, not with the page.
	let parsedFonts = $state<Partial<Record<FontId, opentype.Font>>>({});

	function loadFont(id: FontId): Promise<ArrayBuffer | null> {
		let pending = fontCache.get(id);
		if (!pending) {
			pending = fetch(FONTS[id].file)
				.then((response) => (response.ok ? response.arrayBuffer() : null))
				.then(async (buffer) => {
					if (buffer) {
						loadedFonts = { ...loadedFonts, [id]: buffer };
						parsedFonts = { ...parsedFonts, [id]: await parseBrandFont(buffer) };
					}
					return buffer;
				})
				.catch(() => null);
			fontCache.set(id, pending);
		}
		return pending;
	}

	interface LoadedImage {
		href: string;
		width: number;
		height: number;
	}
	const imageCache = new Map<string, Promise<LoadedImage | null>>();
	let loadedImages = $state<Record<string, LoadedImage>>({});

	/** Inline an image as a data URL so the exported SVG is self-contained. */
	function loadImage(asset: BrandAsset): Promise<LoadedImage | null> {
		const src = asset.src;
		if (!src) return Promise.resolve(null);
		let pending = imageCache.get(src);
		if (!pending) {
			pending = (async () => {
				try {
					const blob = await (await fetch(src)).blob();
					const href = await new Promise<string>((resolve, reject) => {
						const reader = new FileReader();
						reader.onload = () => resolve(String(reader.result ?? ''));
						reader.onerror = () => reject(reader.error);
						reader.readAsDataURL(blob);
					});
					const image = new Image();
					image.src = href;
					await image.decode();
					const loaded = {
						href,
						width: image.naturalWidth || asset.width,
						height: image.naturalHeight || asset.height
					};
					loadedImages = { ...loadedImages, [src]: loaded };
					return loaded;
				} catch {
					return null;
				}
			})();
			imageCache.set(src, pending);
		}
		return pending;
	}

	// ── Editor state for the selected asset.

	interface Options {
		line1: string;
		line2: string;
		subline: string;
		textColor: string;
		secondaryColor: string;
		accent: string;
		background: string;
		padding: number;
		scale: number;
		font: FontId;
		watermark: PosterWatermark;
		watermarkPositions: WatermarkPosition[];
		watermarkOpacity: number;
	}

	const SOLID_FALLBACK = '#06142a';

	function defaults(asset: BrandAsset): Options {
		return {
			line1: asset.text?.line1 ?? '',
			line2: asset.text?.line2 ?? '',
			subline: asset.text?.subline ?? '',
			textColor: asset.colours?.text ?? '#f2fbff',
			secondaryColor: asset.colours?.secondary ?? '#ffffff',
			accent: asset.colours?.accent ?? '#2ec5ff',
			background: asset.background ?? 'transparent',
			padding: 0,
			scale: 1,
			font: asset.variant === 'wordmark' ? 'hp' : 'blackout',
			watermark: 'mn',
			watermarkPositions: [...DEFAULT_WATERMARK_POSITIONS],
			watermarkOpacity: 1
		};
	}

	const PRESETS = [
		{ name: 'Green', value: '#00ff00' },
		{ name: 'White', value: '#ffffff' },
		{ name: 'Ice', value: '#9be7ff' },
		{ name: 'Accent', value: '#2ec5ff' },
		{ name: 'Navy', value: '#06142a' },
		{ name: 'Ink', value: '#0b1d33' },
		{ name: 'Forest', value: '#0a7f5b' },
		{ name: 'Yellow', value: '#facc15' },
		{ name: 'Red', value: '#ff7a6b' }
	];

	let selectedId = $state(BRAND_ASSETS[0].id);
	const selected = $derived(
		BRAND_ASSETS.find((asset) => asset.id === selectedId) ?? BRAND_ASSETS[0]
	);
	let options = $state<Options>(defaults(BRAND_ASSETS[0]));
	let previewBg = $state<'checker' | 'light' | 'dark'>('checker');
	let group = $state<'all' | BrandAsset['group']>('all');
	let pngSize = $state<number | 'custom'>(1024);
	let customSize = $state(4096);
	let customAllowed = $state(false);
	let watermarkData = $state('');
	let busy = $state(false);
	let failure = $state('');

	const isPoster = $derived(selected.variant === 'wide' || selected.variant === 'talk');
	const hasText = $derived(Boolean(selected.text));
	const exportWidth = $derived(
		pngSize === 'custom'
			? Math.min(8192, Math.max(16, Math.round(Number(customSize) || 1024)))
			: pngSize
	);

	const visibleAssets = $derived(
		group === 'all' ? BRAND_ASSETS : BRAND_ASSETS.filter((asset) => asset.group === group)
	);

	const label = (asset: BrandAsset) => asset.name ?? s(asset.labelKey ?? '');

	/** Build the template input; `editable` keeps <text> with an embedded font (SVG download). */
	function inputFor(
		asset: BrandAsset,
		opts: Options,
		{ editable = false, outputWidth }: { editable?: boolean; outputWidth?: number } = {}
	): BrandInput | null {
		const base: BrandInput = {
			variant: asset.variant,
			line1: opts.line1,
			line2: opts.line2,
			subline: opts.subline,
			accent: opts.accent,
			textColor: opts.textColor,
			secondaryColor: opts.secondaryColor,
			background: opts.background,
			padding: opts.padding,
			scale: opts.scale,
			outputWidth
		};
		if (asset.variant === 'image') {
			const image = asset.src ? loadedImages[asset.src] : undefined;
			if (!image) return null;
			return {
				...base,
				imageHref: image.href,
				imageWidth: image.width,
				imageHeight: image.height
			};
		}
		const fontBuffer = loadedFonts[opts.font];
		const poster =
			asset.variant === 'wordmark'
				? {}
				: {
						watermark: opts.watermark,
						watermarkData: opts.watermark === 'custom' ? watermarkData : undefined,
						watermarkPositions: opts.watermarkPositions,
						watermarkOpacity: opts.watermarkOpacity
					};
		return {
			...base,
			...poster,
			typeface: parsedFonts[opts.font],
			outlineText: !editable,
			...(editable && fontBuffer
				? { fontData: base64(fontBuffer), fontMime: FONTS[opts.font].mime }
				: {})
		};
	}

	function base64(buffer: ArrayBuffer): string {
		const bytes = new Uint8Array(buffer);
		let binary = '';
		for (let index = 0; index < bytes.length; index += 0x8000)
			binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
		return btoa(binary);
	}

	const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

	const previewSvg = $derived.by(() => {
		const input = inputFor(selected, options);
		return input ? renderBrandSvg(input) : '';
	});

	/** Thumbnails show each asset with its stock settings. */
	const thumbs = $derived.by(() => {
		const result: Record<string, string> = {};
		for (const asset of BRAND_ASSETS) {
			if (asset.variant === 'image') continue;
			const input = inputFor(asset, defaults(asset));
			if (input) result[asset.id] = svgUrl(renderBrandSvg(input));
		}
		return result;
	});

	function select(asset: BrandAsset) {
		selectedId = asset.id;
		options = defaults(asset);
		failure = '';
		if (asset.variant === 'image') void loadImage(asset);
		else void loadFont(options.font);
		if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches) {
			void tick().then(() =>
				document.getElementById('brand-editor')?.scrollIntoView({
					behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
						? 'auto'
						: 'smooth'
				})
			);
		}
	}

	/** Arrow keys move between asset cards; Tab still works as usual. */
	function onGridKey(event: KeyboardEvent) {
		const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
		if (!keys.includes(event.key)) return;
		const buttons = Array.from(
			(event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[data-asset]')
		);
		const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
		if (index < 0) return;
		event.preventDefault();
		const next =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? buttons.length - 1
					: event.key === 'ArrowRight' || event.key === 'ArrowDown'
						? Math.min(buttons.length - 1, index + 1)
						: Math.max(0, index - 1);
		buttons[next]?.focus();
	}

	// ── Downloads

	function save(blob: Blob, name: string) {
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = name;
		document.body.append(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1_000);
	}

	/** Rasterise in the browser; text is outlined, so no web fonts are needed. */
	async function rasterise(svg: string, width: number): Promise<Blob> {
		const image = new Image();
		image.src = svgUrl(svg);
		await image.decode();
		const ratio = image.naturalHeight / image.naturalWidth || 1;
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = Math.max(1, Math.round(width * ratio));
		const context = canvas.getContext('2d');
		if (!context) throw new Error('Canvas is not available');
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		return new Promise((resolve, reject) =>
			canvas.toBlob(
				(blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))),
				'image/png'
			)
		);
	}

	/** Server fallback: the render endpoint outlines the glyphs and rasterises with sharp. */
	async function serverPng(input: BrandInput, width: number, font: FontId): Promise<Blob> {
		const { typeface: _typeface, fontData: _data, outlineText: _outline, ...body } = input;
		const response = await fetch('/api/brand/render', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...body, font, size: width })
		});
		if (!response.ok) throw new Error(`Render failed (${response.status})`);
		const data = (await response.json()) as { pngUrl: string };
		return (await fetch(data.pngUrl)).blob();
	}

	async function prepare(asset: BrandAsset, opts: Options) {
		if (asset.variant === 'image') await loadImage(asset);
		else await loadFont(opts.font);
	}

	async function downloadSvg(asset: BrandAsset, opts: Options) {
		await prepare(asset, opts);
		const input = inputFor(asset, opts, { editable: true });
		if (!input) throw new Error('Asset is not available');
		save(
			new Blob([renderBrandSvg(input)], { type: 'image/svg+xml' }),
			brandFileName(asset.id, 'svg')
		);
	}

	async function downloadPng(asset: BrandAsset, opts: Options, width: number) {
		await prepare(asset, opts);
		const input = inputFor(asset, opts);
		if (!input) throw new Error('Asset is not available');
		let blob: Blob;
		try {
			blob = await rasterise(renderBrandSvg(input), width);
		} catch {
			blob = await serverPng(input, width, opts.font);
		}
		save(blob, brandFileName(asset.id, 'png', width));
	}

	async function run(task: () => Promise<void>) {
		busy = true;
		failure = '';
		try {
			await task();
		} catch (err) {
			console.error(err);
			failure = s('brandDownloadFailed');
		} finally {
			busy = false;
		}
	}

	let allFormat = $state<'svg' | 'png'>('svg');
	let allProgress = $state<{ done: number; total: number } | null>(null);

	async function downloadAll() {
		const assets = [...BRAND_ASSETS];
		allProgress = { done: 0, total: assets.length };
		await run(async () => {
			for (const asset of assets) {
				const opts = defaults(asset);
				if (allFormat === 'svg') await downloadSvg(asset, opts);
				else await downloadPng(asset, opts, exportWidth);
				allProgress = { done: (allProgress?.done ?? 0) + 1, total: assets.length };
				// Browsers drop downloads that are started in the same instant.
				await new Promise((resolve) => setTimeout(resolve, 250));
			}
		});
		allProgress = null;
	}

	function pickWatermark(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => (watermarkData = String(reader.result ?? ''));
		reader.readAsDataURL(file);
	}

	// ── Chart watermark setting

	let chartWatermark = $state<ChartWatermark>({ ...DEFAULT_CHART_WATERMARK });
	let savedWatermark = $state<ChartWatermark>({ ...DEFAULT_CHART_WATERMARK });
	let watermarkStatus = $state<'' | 'saving' | 'saved' | 'failed'>('');
	const watermarkDirty = $derived(
		JSON.stringify(chartWatermark) !== JSON.stringify(savedWatermark)
	);

	const WATERMARK_LABELS: Record<WatermarkAsset, string> = {
		wordmark: 'brandAssetWordmark',
		'wordmark-white': 'brandAssetWordmarkWhite',
		'wordmark-dark': 'brandAssetWordmarkDark',
		logo: 'brandWatermarkLogo',
		none: 'brandWatermarkNone'
	};
	const POSITION_LABELS: Record<WatermarkPosition, string> = {
		'top-left': 'brandPosTopLeft',
		'top-right': 'brandPosTopRight',
		'bottom-left': 'brandPosBottomLeft',
		'bottom-right': 'brandPosBottomRight'
	};

	async function saveChartWatermark() {
		watermarkStatus = 'saving';
		try {
			const response = await fetch('/api/brand/config', {
				method: 'PUT',
				headers: {
					'content-type': 'application/json',
					'x-telegram-init-data': getInitData()
				},
				body: JSON.stringify({ watermark: chartWatermark })
			});
			if (!response.ok) throw new Error(`Save failed (${response.status})`);
			const data = (await response.json()) as { watermark: ChartWatermark };
			savedWatermark = { ...data.watermark };
			chartWatermark = { ...data.watermark };
			watermarkStatus = 'saved';
		} catch {
			watermarkStatus = 'failed';
		}
	}

	onMount(async () => {
		void loadFont('hp');
		void loadFont('blackout');
		for (const asset of BRAND_ASSETS) if (asset.variant === 'image') void loadImage(asset);
		try {
			const response = await fetch('/api/brand/config', {
				headers: { 'x-telegram-init-data': getInitData() }
			});
			if (response.ok) {
				const data = (await response.json()) as { custom: boolean; watermark?: ChartWatermark };
				customAllowed = data.custom;
				if (data.watermark) {
					chartWatermark = { ...data.watermark };
					savedWatermark = { ...data.watermark };
				}
			}
		} catch {
			// Offline or no backend: the editor still works with the defaults.
		}
	});

	const masters = [
		{ name: 'mn-wide.xcf', description: 'Wide logo artwork' },
		{
			name: 'mn-talk-31-03-2023_font-hp-simplified-4.xcf',
			description: 'Talk graphic · HP Simplified'
		},
		{ name: 'BlackedOut-Regular.otf', description: 'BlackedOut regular typeface' }
	];

	const title = $derived(s('brandTitle'));
	const description = $derived(s('brandText'));
</script>

{#snippet swatches(value: string, setValue: (colour: string) => void, name: string)}
	<div class="mt-1 flex flex-wrap items-center gap-1.5">
		{#each PRESETS as preset (preset.value)}
			<button
				type="button"
				class="swatch"
				style:background={preset.value}
				aria-label="{name}: {preset.name}"
				aria-pressed={value.toLowerCase() === preset.value}
				onclick={() => setValue(preset.value)}
			></button>
		{/each}
		<label class="swatch-custom" title={s('brandCustomColour')}>
			<span class="sr-only">{name}: {s('brandCustomColour')}</span>
			<input
				type="color"
				{value}
				oninput={(event) => setValue((event.currentTarget as HTMLInputElement).value)}
			/>
		</label>
	</div>
{/snippet}

{#key localeState.value}
	<SeoHead {title} {description} path="/brand" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 py-10 sm:px-6 sm:py-12">
		<div use:reveal={{ y: 18 }}>
			<h1 class="text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{title}
			</h1>
			<p class="mt-2 max-w-2xl text-[var(--muted)]">{description}</p>
		</div>

		<div class="mt-8 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
			<!-- ── Editor -->
			<section
				id="brand-editor"
				aria-labelledby="brand-editor-title"
				class="panel min-w-0 scroll-mt-20 lg:sticky lg:top-20 lg:self-start"
				use:reveal={{ y: 18, delay: 60 }}
			>
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div class="min-w-0">
						<h2
							id="brand-editor-title"
							class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
						>
							<IconPencil class="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
							{s('brandEdit')}
						</h2>
						<p class="truncate text-sm font-semibold text-[var(--muted)]" aria-live="polite">
							{label(selected)}
						</p>
					</div>
					<button
						type="button"
						class="btn btn-ghost btn-sm"
						onclick={() => (options = defaults(selected))}
					>
						<IconRotate class="size-4" aria-hidden="true" />
						{s('brandReset')}
					</button>
				</div>

				<div
					class="preview mt-4 surface-{previewBg}"
					role="img"
					aria-label="{s('brandPreview')}: {label(selected)}"
				>
					{#if previewSvg}
						<img src={svgUrl(previewSvg)} alt="" class="max-h-72 w-auto max-w-full" />
					{:else}
						<span class="loading loading-md loading-spinner text-[var(--muted)]"></span>
					{/if}
				</div>
				<fieldset class="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
					<legend class="sr-only">{s('brandPreviewOn')}</legend>
					<span aria-hidden="true">{s('brandPreviewOn')}:</span>
					{#each [['checker', 'brandBgChecker'], ['light', 'brandBgLight'], ['dark', 'brandBgDark']] as [id, key] (id)}
						<label class="pill" class:pill-on={previewBg === id}>
							<input
								type="radio"
								class="sr-only"
								name="preview-bg"
								value={id}
								bind:group={previewBg}
							/>
							{s(key)}
						</label>
					{/each}
				</fieldset>

				<div class="mt-5 grid gap-4 sm:grid-cols-2">
					{#if hasText}
						<fieldset class="sm:col-span-2">
							<legend class="field-label">{s('brandTextSection')}</legend>
							<div class="grid gap-3 sm:grid-cols-2">
								<label class="text-sm font-semibold">
									{s('brandLine1')}
									<input class="input mt-1 w-full" bind:value={options.line1} maxlength="40" />
								</label>
								<label class="text-sm font-semibold">
									{s('brandLine2')}
									<input class="input mt-1 w-full" bind:value={options.line2} maxlength="40" />
								</label>
								{#if isPoster}
									<label class="text-sm font-semibold sm:col-span-2">
										{s('brandSubline')}
										<input class="input mt-1 w-full" bind:value={options.subline} maxlength="80" />
									</label>
									<label class="text-sm font-semibold sm:col-span-2">
										{s('brandFont')}
										<select
											class="select mt-1 w-full"
											bind:value={options.font}
											onchange={() => loadFont(options.font)}
										>
											<option value="blackout">{s('brandFontBlackout')}</option>
											<option value="hp">{s('brandFontHp')}</option>
											<option value="noto">{s('brandFontNoto')}</option>
										</select>
									</label>
								{/if}
							</div>
						</fieldset>

						<fieldset class="sm:col-span-2">
							<legend class="field-label">{s('brandColours')}</legend>
							<div class="grid gap-3 sm:grid-cols-2">
								<div>
									<span class="text-sm font-semibold">{s('brandTextColour')}</span>
									{@render swatches(
										options.textColor,
										(colour) => (options.textColor = colour),
										s('brandTextColour')
									)}
								</div>
								{#if selected.variant === 'wordmark'}
									<div>
										<span class="text-sm font-semibold">{s('brandSecondColour')}</span>
										{@render swatches(
											options.secondaryColor,
											(colour) => (options.secondaryColor = colour),
											s('brandSecondColour')
										)}
									</div>
								{:else}
									<div>
										<span class="text-sm font-semibold">{s('brandAccent')}</span>
										{@render swatches(
											options.accent,
											(colour) => (options.accent = colour),
											s('brandAccent')
										)}
									</div>
								{/if}
							</div>
						</fieldset>
					{/if}

					<fieldset class="sm:col-span-2">
						<legend class="field-label">{s('brandBackground')}</legend>
						<div class="flex flex-wrap gap-2">
							<label class="pill" class:pill-on={options.background === 'transparent'}>
								<input
									type="radio"
									class="sr-only"
									name="background"
									checked={options.background === 'transparent'}
									onchange={() => (options.background = 'transparent')}
								/>
								{s('brandTransparent')}
							</label>
							<label class="pill" class:pill-on={options.background !== 'transparent'}>
								<input
									type="radio"
									class="sr-only"
									name="background"
									checked={options.background !== 'transparent'}
									onchange={() => (options.background = selected.background ?? SOLID_FALLBACK)}
								/>
								{s('brandSolid')}
							</label>
						</div>
						{#if options.background !== 'transparent'}
							{@render swatches(
								options.background,
								(colour) => (options.background = colour),
								s('brandBackground')
							)}
						{/if}
					</fieldset>

					<label class="text-sm font-semibold">
						{s('brandScale')} · {Math.round(options.scale * 100)} %
						<input
							type="range"
							class="range mt-2 w-full range-sm"
							min="0.25"
							max="2"
							step="0.05"
							bind:value={options.scale}
						/>
					</label>
					<label class="text-sm font-semibold">
						{s('brandPadding')} · {Math.round(options.padding * 100)} %
						<input
							type="range"
							class="range mt-2 w-full range-sm"
							min="0"
							max="0.5"
							step="0.01"
							bind:value={options.padding}
						/>
					</label>

					{#if isPoster}
						<fieldset class="sm:col-span-2">
							<legend class="field-label">{s('brandWatermark')}</legend>
							<div class="grid gap-3 sm:grid-cols-3">
								<label class="text-sm font-semibold">
									{s('brandWatermark')}
									<select class="select mt-1 w-full" bind:value={options.watermark}>
										<option value="mn">{s('brandWatermarkDefault')}</option>
										<option value="mn-white">{s('brandWatermarkWhite')}</option>
										<option value="mn-dark">{s('brandWatermarkDark')}</option>
										<option value="none">{s('brandWatermarkNone')}</option>
										{#if customAllowed}
											<option value="custom">{s('brandWatermarkCustom')}</option>
										{/if}
									</select>
								</label>
								<div class="text-sm font-semibold">
									{s('brandCorners')}
									<CornerPicker
										bind:value={options.watermarkPositions}
										label={s('brandCorners')}
										labelFor={(position) => s(POSITION_LABELS[position])}
										disabled={options.watermark === 'none'}
									/>
								</div>
								<label class="text-sm font-semibold">
									{s('brandOpacity')} · {Math.round(options.watermarkOpacity * 100)} %
									<input
										type="range"
										class="range mt-3 w-full range-sm"
										min="0.1"
										max="1"
										step="0.05"
										bind:value={options.watermarkOpacity}
										disabled={options.watermark === 'none'}
									/>
								</label>
							</div>
							{#if options.watermark === 'custom'}
								<input
									class="file-input mt-3 w-full"
									type="file"
									aria-label={s('brandWatermarkCustom')}
									accept="image/png,image/jpeg,image/webp,image/svg+xml"
									onchange={pickWatermark}
								/>
							{/if}
						</fieldset>
					{/if}
				</div>

				<div class="mt-5 border-t border-[var(--line)] pt-4">
					<fieldset class="flex flex-wrap items-center gap-2">
						<legend class="field-label">{s('brandPngSize')}</legend>
						{#each PNG_SIZES as size (size)}
							<label class="pill" class:pill-on={pngSize === size}>
								<input
									type="radio"
									class="sr-only"
									name="png-size"
									value={size}
									bind:group={pngSize}
								/>
								{size}
							</label>
						{/each}
						<label class="pill" class:pill-on={pngSize === 'custom'}>
							<input
								type="radio"
								class="sr-only"
								name="png-size"
								value="custom"
								bind:group={pngSize}
							/>
							{s('brandCustomSize')}
						</label>
						{#if pngSize === 'custom'}
							<label class="flex items-center gap-1 text-sm">
								<span class="sr-only">{s('brandCustomWidth')}</span>
								<input
									type="number"
									class="input w-24 input-sm"
									min="16"
									max="8192"
									step="1"
									bind:value={customSize}
								/>
								px
							</label>
						{/if}
					</fieldset>
					<div class="mt-3 flex flex-wrap gap-2">
						<button
							type="button"
							class="btn btn-sm"
							disabled={busy || !previewSvg}
							onclick={() => run(() => downloadSvg(selected, options))}
						>
							<IconDownload class="size-4" aria-hidden="true" />
							{s('brandSvg')}
						</button>
						<button
							type="button"
							class="btn btn-primary btn-sm"
							disabled={busy || !previewSvg}
							onclick={() => run(() => downloadPng(selected, options, exportWidth))}
						>
							<IconImage class="size-4" aria-hidden="true" />
							{m.brandDownloadPngSize({ size: String(exportWidth) })}
						</button>
					</div>
					<p class="mt-2 min-h-5 text-sm" aria-live="polite">
						{#if busy && !allProgress}
							<span class="text-[var(--muted)]">{s('brandRendering')}</span>
						{:else if failure}
							<span class="text-[var(--color-error)]">{failure}</span>
						{:else if hasText}
							<span class="text-[var(--muted)]">{s('brandEditable')}</span>
						{/if}
					</p>
				</div>
			</section>

			<!-- ── Asset library -->
			<section
				aria-labelledby="brand-library-title"
				class="min-w-0 lg:order-first"
				use:reveal={{ y: 18 }}
			>
				<h2
					id="brand-library-title"
					class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
				>
					<IconLayers class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{s('brandLibrary')}
				</h2>
				<p class="mt-1 text-sm text-[var(--muted)]">{s('brandLibraryText')}</p>

				<fieldset class="mt-3 flex flex-wrap gap-1.5">
					<legend class="sr-only">{s('brandLibrary')}</legend>
					{#each [{ id: 'all', labelKey: 'brandAll' }, ...BRAND_GROUPS] as item (item.id)}
						<label class="pill" class:pill-on={group === item.id}>
							<input type="radio" class="sr-only" name="asset-group" value={item.id} bind:group />
							{s(item.labelKey)}
						</label>
					{/each}
				</fieldset>

				<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
				<ul
					class="mt-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2"
					aria-label={s('brandLibrary')}
					onkeydown={onGridKey}
				>
					{#each visibleAssets as asset (asset.id)}
						{@const src = asset.variant === 'image' ? asset.src : thumbs[asset.id]}
						<li class="min-w-0">
							<button
								type="button"
								data-asset={asset.id}
								class="asset-card"
								aria-pressed={asset.id === selectedId}
								onclick={() => select(asset)}
							>
								<span class="grid grid-cols-3 gap-1" aria-hidden="true">
									{#each ['light', 'dark', 'checker'] as bg (bg)}
										<span class="thumb surface-{bg}">
											{#if src}<img {src} alt="" loading="lazy" />{/if}
										</span>
									{/each}
								</span>
								<span class="mt-2 block truncate text-left text-sm font-bold">{label(asset)}</span>
								<span class="block text-left text-xs text-[var(--muted)]">
									{s(BRAND_GROUPS.find((item) => item.id === asset.group)?.labelKey ?? '')}
								</span>
							</button>
						</li>
					{/each}
				</ul>

				<div class="panel mt-6" use:reveal={{ y: 16, delay: 80 }}>
					<h3 class="flex items-center gap-2 font-extrabold text-[var(--strong)]">
						<IconDownload class="size-4 text-[var(--accent)]" aria-hidden="true" />
						{s('brandDownloadAll')}
					</h3>
					<p class="mt-1 text-sm text-[var(--muted)]">{s('brandDownloadAllText')}</p>
					<div class="mt-3 flex flex-wrap items-center gap-2">
						<label class="text-sm font-semibold">
							<span class="sr-only">{s('brandVariant')}</span>
							<select class="select select-sm" bind:value={allFormat}>
								<option value="svg">SVG</option>
								<option value="png">PNG · {exportWidth} px</option>
							</select>
						</label>
						<button type="button" class="btn btn-sm" disabled={busy} onclick={downloadAll}>
							<IconDownload class="size-4" aria-hidden="true" />
							{s('brandDownloadAll')}
						</button>
						<span class="text-sm text-[var(--muted)]" aria-live="polite">
							{#if allProgress}
								{m.brandDownloadAllProgress({
									done: String(allProgress.done),
									total: String(allProgress.total)
								})}
							{/if}
						</span>
					</div>
				</div>
			</section>
		</div>

		<!-- ── Chart watermark -->
		<section aria-labelledby="brand-chart-watermark" class="panel mt-10" use:reveal={{ y: 18 }}>
			<h2
				id="brand-chart-watermark"
				class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
			>
				<IconStamp class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('brandChartWatermark')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('brandChartWatermarkText')}</p>

			<div class="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
				<fieldset disabled={!customAllowed} class="grid min-w-0 gap-4">
					<legend class="sr-only">{s('brandChartWatermark')}</legend>
					<div role="radiogroup" aria-label={s('brandWatermark')} class="grid gap-2 sm:grid-cols-2">
						{#each WATERMARK_ASSETS as asset (asset)}
							{@const src = watermarkSrc(asset)}
							<label class="choice" class:choice-on={chartWatermark.asset === asset}>
								<input
									type="radio"
									class="radio radio-sm"
									name="chart-watermark"
									value={asset}
									bind:group={chartWatermark.asset}
								/>
								<span class="choice-thumb" aria-hidden="true">
									{#if src}
										<img
											{src}
											alt=""
											style:height="18px"
											style:width="{18 * watermarkAspect(asset)}px"
										/>
									{/if}
								</span>
								<span class="min-w-0 text-sm font-semibold">{s(WATERMARK_LABELS[asset])}</span>
							</label>
						{/each}
					</div>
					<div class="grid gap-3 sm:grid-cols-2">
						<div class="text-sm font-semibold">
							{s('brandCorners')}
							<CornerPicker
								bind:value={chartWatermark.positions}
								label={s('brandCorners')}
								labelFor={(position) => s(POSITION_LABELS[position])}
								disabled={!customAllowed || chartWatermark.asset === 'none'}
							/>
							<p class="mt-1 text-xs font-normal text-[var(--muted)]">{s('brandCornersHint')}</p>
						</div>
						<label class="text-sm font-semibold">
							{s('brandOpacity')} · {Math.round(chartWatermark.opacity * 100)} %
							<input
								type="range"
								class="range mt-3 w-full range-sm"
								min="0.1"
								max="1"
								step="0.05"
								bind:value={chartWatermark.opacity}
								disabled={!customAllowed || chartWatermark.asset === 'none'}
							/>
						</label>
					</div>
					{#if customAllowed}
						<div class="flex flex-wrap items-center gap-3">
							<button
								type="button"
								class="btn btn-primary btn-sm"
								disabled={!watermarkDirty || watermarkStatus === 'saving'}
								onclick={saveChartWatermark}
							>
								<IconSave class="size-4" aria-hidden="true" />
								{s('brandSave')}
							</button>
							<span class="text-sm" aria-live="polite">
								{#if watermarkStatus === 'saved'}
									<span class="text-[var(--color-success)]">{s('brandWatermarkSaved')}</span>
								{:else if watermarkStatus === 'failed'}
									<span class="text-[var(--color-error)]">{s('brandWatermarkFailed')}</span>
								{/if}
							</span>
						</div>
					{:else}
						<p class="text-sm text-[var(--muted)]">{s('brandChartWatermarkReadOnly')}</p>
					{/if}
				</fieldset>

				<div
					class="chart-mock"
					role="img"
					aria-label="{s('brandPreview')}: {s('brandChartWatermark')}"
				>
					<div class="mx-auto w-3/4 pt-6 text-center">
						<div class="mx-auto h-2.5 w-1/2 rounded bg-[#e6f6ff]/80"></div>
						<div class="mx-auto mt-2 h-1.5 w-1/3 rounded bg-[#9fb6c9]/60"></div>
					</div>
					<div class="mx-6 mt-5 grid gap-2 pb-12">
						{#each [80, 62, 45, 30, 18] as width (width)}
							<div class="h-3 rounded bg-[#2ec5ff]/70" style:width="{width}%"></div>
						{/each}
					</div>
					<Watermark watermark={chartWatermark} height={20} />
				</div>
			</div>
		</section>

		<!-- ── Source files -->
		<section aria-labelledby="brand-sources" class="mt-10" use:reveal={{ y: 18 }}>
			<h2
				id="brand-sources"
				class="flex items-center gap-2 text-lg font-extrabold text-[var(--strong)]"
			>
				<IconFileArchive class="size-5 text-[var(--accent)]" aria-hidden="true" />
				{s('brandMaster')}
			</h2>
			<p class="mt-1 text-sm text-[var(--muted)]">{s('brandMasterText')}</p>
			<ul class="mt-3 grid gap-2 sm:grid-cols-3">
				{#each masters as file (file.name)}
					<li
						class="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3"
					>
						<div class="min-w-0">
							<strong class="block truncate text-sm">{file.name}</strong>
							<span class="text-xs text-[var(--muted)]">{file.description}</span>
						</div>
						<a
							class="btn ml-auto btn-square btn-ghost btn-sm"
							href={`/brand/${file.name}`}
							download
							aria-label="{s('brandDownload')}: {file.name}"
						>
							<IconDownload class="size-4" aria-hidden="true" />
						</a>
					</li>
				{/each}
			</ul>
		</section>

		<SiteFooter />
	</main>
{/key}

<style>
	.panel {
		border: 1px solid var(--line);
		background: var(--card);
		border-radius: 1.25rem;
		padding: 1.25rem;
		box-shadow: 0 12px 36px #0002;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}
	.panel:hover {
		border-color: color-mix(in srgb, var(--accent) 18%, var(--line));
		box-shadow: 0 16px 40px #0003;
	}
	.field-label {
		margin-bottom: 0.35rem;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.surface-light {
		background: #eef6fc;
	}
	.surface-dark {
		background: #06142a;
	}
	.surface-checker {
		background-color: #ffffff;
		background-image: conic-gradient(#d5dde6 25%, transparent 0 50%, #d5dde6 0 75%, transparent 0);
		background-size: 16px 16px;
	}
	.preview {
		display: flex;
		min-height: 12rem;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1rem;
		padding: 1rem;
	}
	.thumb {
		display: flex;
		aspect-ratio: 1;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		border-radius: 0.5rem;
		padding: 0.25rem;
	}
	.thumb img {
		max-height: 100%;
		max-width: 100%;
		object-fit: contain;
	}
	.asset-card {
		display: block;
		width: 100%;
		border: 1px solid var(--line);
		background: var(--card);
		border-radius: 1rem;
		padding: 0.6rem;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}
	.asset-card:hover {
		border-color: var(--accent);
	}
	.asset-card:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.asset-card[aria-pressed='true'] {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px var(--accent);
	}
	.pill {
		display: inline-flex;
		min-height: 2.25rem;
		cursor: pointer;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.25rem 0.8rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--ink);
		background: var(--card);
	}
	.pill:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.pill-on {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.swatch,
	.swatch-custom {
		position: relative;
		width: 2rem;
		height: 2rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		cursor: pointer;
	}
	.swatch[aria-pressed='true'] {
		box-shadow:
			0 0 0 2px var(--card),
			0 0 0 4px var(--accent);
	}
	.swatch:focus-visible,
	.swatch-custom:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.swatch-custom {
		overflow: hidden;
		background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red);
	}
	.swatch-custom input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	.choice {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.8rem;
		padding: 0.4rem 0.7rem;
	}
	.choice-on {
		border-color: var(--accent);
	}
	.choice-thumb {
		display: flex;
		width: 6.5rem;
		height: 1.9rem;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		border-radius: 0.4rem;
		background: #06142a;
	}
	.chart-mock {
		position: relative;
		min-height: 14rem;
		overflow: hidden;
		border-radius: 0.75rem;
		background: #06142a;
		box-shadow: inset 0 0 0 1px #1c3a63;
	}
	@media (prefers-reduced-motion: reduce) {
		.asset-card,
		.panel {
			transition: none;
		}
	}
</style>
