<script lang="ts">
	/** The asset on the background it will stand on, and whether it can be read there. */
	import IconCheck from '~icons/lucide/check';
	import IconHelp from '~icons/lucide/circle-help';
	import IconImage from '~icons/lucide/image-plus';
	import IconMove from '~icons/lucide/move';
	import IconAlert from '~icons/lucide/triangle-alert';
	import FilterChips from '#lib/FilterChips.svelte';
	import Slider from '#lib/Slider.svelte';
	import { BRAND_ASSETS } from '#lib/brandAssets.js';
	import { WORDMARK_COLOURS } from '#lib/brandWatermark.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toasts } from '#lib/toast.svelte.js';
	import { defaultsOf, isPoster } from './draft.js';
	import { bestWordmark, verdictOf } from './ground.js';
	import { asRatio } from './palette.js';
	import Swatches from './Swatches.svelte';
	import { GROUND_COLOURS, GROUNDS, type Ground, type Studio } from './studio.svelte.js';

	let { studio }: { studio: Studio } = $props();

	const name = $derived(studio.asset.label());
	const GROUND_NAMES: Record<Ground, () => string> = {
		dark: m.brandBgDark,
		light: m.brandBgLight,
		transparent: m.brandBgChecker,
		colour: m.brandCustomColour,
		photo: m.brandGroundPhoto
	};
	const surface = $derived(
		studio.ground === 'colour'
			? studio.colour
			: studio.ground === 'dark' || studio.ground === 'light'
				? GROUND_COLOURS[studio.ground]
				: undefined
	);

	// ── Can it be read?

	const weakest = $derived(
		studio.parts?.length ? Math.min(...studio.parts.map((part) => part.contrast)) : null
	);
	const level = $derived(
		studio.parts === null ? 'unknown' : weakest === null ? 'own' : verdictOf(weakest)
	);
	const SAYS = {
		good: m.brandVerdictGood,
		large: m.brandVerdictLarge,
		weak: m.brandVerdictWeak,
		own: m.brandVerdictOwn,
		unknown: m.brandVerdictUnknown
	};

	/** The wordmark that reads better here, when there is one. */
	const better = $derived.by(() => {
		if (studio.asset.variant !== 'wordmark' || !studio.behind || level === 'good') return null;
		const best = bestWordmark(studio.behind);
		if (best.contrast < 3 || best.contrast < (weakest ?? 0) * 1.15) return null;
		const asset = BRAND_ASSETS.find((entry) => entry.id === best.id)!;
		return { ...best, asset };
	});
	const hopeless = $derived(studio.asset.variant === 'wordmark' && level === 'weak' && !better);

	function takeBetter() {
		if (!better) return;
		const { line1, line2 } = studio.options;
		const shipped = defaultsOf(better.asset);
		// Own words stay: they only change their colours.
		if (line1 === shipped.line1 && line2 === shipped.line2) studio.pick(better.asset);
		else studio.change({ textColor: shipped.textColor, secondaryColor: shipped.secondaryColor });
	}
	function putOnNavy() {
		const [textColor, secondaryColor] = WORDMARK_COLOURS.wordmark;
		studio.change({ background: GROUND_COLOURS.dark, textColor, secondaryColor });
	}
	function standardColours() {
		const { textColor, secondaryColor, accent, background } = defaultsOf(studio.asset);
		studio.change({ textColor, secondaryColor, accent, background });
	}

	// ── A photo as background

	let dragging = $state(false);
	let frame = $state<HTMLElement>();
	/** Distance between the pointer and the middle of the logo while it is dragged. */
	let grip: { x: number; y: number } | null = null;

	async function open(file: File | null | undefined) {
		if (!file) return;
		try {
			await studio.usePhoto(file, file.name);
		} catch {
			toasts.show(m.brandPhotoFailed(), { tone: 'error' });
		}
	}
	function choose(event: Event & { currentTarget: HTMLInputElement }) {
		void open(event.currentTarget.files?.[0]);
		event.currentTarget.value = '';
	}
	const pictureIn = (data: DataTransfer | null) =>
		[...(data?.files ?? [])].find((file) => file.type.startsWith('image/'));
	function drop(event: DragEvent) {
		dragging = false;
		const file = pictureIn(event.dataTransfer);
		if (!file) return;
		event.preventDefault();
		void open(file);
	}
	function paste(event: ClipboardEvent) {
		const file = pictureIn(event.clipboardData);
		if (!file) return;
		event.preventDefault();
		void open(file);
	}

	function shareOf(event: PointerEvent) {
		const box = frame!.getBoundingClientRect();
		return {
			x: (event.clientX - box.left) / box.width,
			y: (event.clientY - box.top) / box.height
		};
	}
	function hold(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.button) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		const at = shareOf(event);
		grip = { x: at.x - studio.spot.x, y: at.y - studio.spot.y };
	}
	function move(event: PointerEvent) {
		if (!grip) return;
		const at = shareOf(event);
		studio.place({ x: at.x - grip.x, y: at.y - grip.y });
	}
	function nudge(event: KeyboardEvent) {
		const step = event.shiftKey ? 0.1 : 0.01;
		const { x, y } = studio.spot;
		const to = {
			ArrowLeft: { x: x - step },
			ArrowRight: { x: x + step },
			ArrowUp: { y: y - step },
			ArrowDown: { y: y + step }
		}[event.key];
		if (!to) return;
		event.preventDefault();
		studio.place(to);
	}
</script>

<svelte:window onpaste={paste} />

{#snippet filePicker(text: string)}
	<label
		class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-card px-[1.05rem] text-sm font-bold text-strong transition-colors duration-150 ease-[ease] hover:border-accent focus-within:outline-2 focus-within:outline-solid focus-within:outline-offset-2 focus-within:outline-accent motion-reduce:transition-none"
	>
		<input type="file" accept="image/*" class="sr-only" onchange={choose} />
		<IconImage class="size-5" aria-hidden="true" />
		{text}
	</label>
{/snippet}

<div
	class={[
		'relative flex w-full items-center justify-center overflow-hidden rounded-[1.25rem] border border-line transition-colors duration-200 ease-[ease] motion-reduce:transition-none',
		studio.ground === 'photo'
			? 'h-auto min-h-44 bg-page-2 p-2'
			: 'h-44 p-4 lg:sticky lg:top-[calc(var(--site-header)_+_1rem)] lg:z-[5] lg:h-[17rem] lg:flex-none lg:p-7 [@media(max-width:1023px)_and_(min-height:640px)]:sticky [@media(max-width:1023px)_and_(min-height:640px)]:top-[calc(var(--site-header)_+_0.5rem)] [@media(max-width:1023px)_and_(min-height:640px)]:z-[5] [@media(max-width:1023px)_and_(min-height:640px)]:h-36 [@media(max-width:1023px)_and_(min-height:640px)]:flex-none [@media(max-width:1023px)_and_(min-height:640px)]:shadow-[0_0_0_0.5rem_var(--bg)]',
		studio.ground === 'transparent' &&
			'bg-white [background-image:conic-gradient(#d5dde6_25%,transparent_0_50%,#d5dde6_0_75%,transparent_0)] [background-size:16px_16px]',
		dragging && '[outline:3px_dashed_var(--accent)] [outline-offset:-8px]'
	]}
	style:background-color={surface}
	role="group"
	aria-label="{m.brandPreview()}: {name}"
	ondragover={(event) => {
		if (!event.dataTransfer?.types.includes('Files')) return;
		event.preventDefault();
		dragging = true;
	}}
	ondragleave={() => (dragging = false)}
	ondrop={drop}
>
	{#if studio.ground === 'photo' && !studio.photo}
		<div class="text-center">
			{@render filePicker(m.brandPhotoChoose())}
			<p class="mt-[0.7rem] text-[0.85rem] text-muted">{m.brandPhotoDrop()}</p>
		</div>
	{:else if studio.ground === 'photo' && studio.photo}
		<div
			class="relative [width:min(100%,calc(58vh_/_var(--ratio)))] [aspect-ratio:calc(1_/_var(--ratio))]"
			bind:this={frame}
			style:--ratio={studio.photo.ratio}
		>
			<img
				class="h-full w-full rounded-[0.9rem]"
				src={studio.photo.url}
				alt={studio.photo.name}
				draggable="false"
			/>
			{#if studio.preview}
				<button
					type="button"
					class="absolute cursor-grab rounded-[0.25rem] [translate:-50%_-50%] touch-none after:absolute after:content-[''] after:[inset:min(-0.5rem,calc((100%_-_2.75rem)_/_2))_-0.5rem] after:rounded-[0.6rem] after:border-[1.5px] after:border-dashed after:border-white after:opacity-0 after:[outline:1.5px_dashed_#06142a] after:transition-opacity after:duration-150 after:ease-[ease] hover:after:opacity-100 focus-visible:after:opacity-100 focus-visible:outline-none active:cursor-grabbing active:after:opacity-100 motion-reduce:after:transition-none"
					style:left="{studio.spot.x * 100}%"
					style:top="{studio.spot.y * 100}%"
					style:width="{studio.spot.width * 100}%"
					aria-label={m.brandPhotoMoveName({ name })}
					onpointerdown={hold}
					onpointermove={move}
					onpointerup={() => (grip = null)}
					onpointercancel={() => (grip = null)}
					onkeydown={nudge}
				>
					<img class="block w-full" src={studio.preview} alt="" draggable="false" />
				</button>
			{/if}
		</div>
	{:else if studio.preview}
		{#key studio.asset.id}
			<img
				class={[
					'max-h-full max-w-full motion-safe:animate-[brand-arrive_180ms_ease-out]',
					studio.asset.variant === 'wordmark' ? 'w-[min(100%,30rem)]' : 'h-full object-contain'
				]}
				src={studio.preview}
				alt={name}
			/>
		{/key}
	{:else}
		<span
			class="h-10 w-[45%] rounded-xl bg-[color-mix(in_srgb,var(--muted)_30%,transparent)]"
			aria-hidden="true"
		></span>
	{/if}
</div>

<div class="mt-3">
	<FilterChips
		options={GROUNDS.map((id) => ({ id, label: GROUND_NAMES[id]() }))}
		bind:value={studio.ground}
		label={m.brandPreviewOn()}
		small
	/>
	{#if studio.ground === 'colour'}
		<Swatches
			value={studio.colour}
			label={m.brandPreviewOn()}
			onpick={(hex) => (studio.colour = hex)}
		/>
	{:else if studio.ground === 'photo' && studio.photo}
		<div class="mt-[0.6rem] flex flex-wrap items-center gap-x-5 gap-y-2">
			<p class="flex basis-full items-center gap-2 text-[0.85rem] text-muted">
				<IconMove class="size-4 shrink-0" aria-hidden="true" />{m.brandPhotoMove()}
			</p>
			<label class="min-w-[12rem] flex-1 text-[0.85rem] font-bold">
				<span>{m.brandPhotoSize()}</span>
				<Slider
					bind:value={
						() => Math.round(studio.spot.width * 100),
						(value) => studio.place({ width: value / 100 })
					}
					min={5}
					max={100}
					valuetext="{Math.round(studio.spot.width * 100)} %"
				/>
			</label>
			{@render filePicker(m.brandPhotoOther())}
		</div>
	{/if}

	<div
		class={[
			'mt-3 flex min-h-14 flex-wrap items-center gap-x-[1.1rem] gap-y-[0.4rem] rounded-2xl border bg-card px-[0.9rem] py-[0.7rem] text-[0.9rem]',
			level === 'weak' ? 'border-warning' : 'border-line'
		]}
		aria-live="polite"
	>
		<p class="flex items-center gap-2 font-bold text-strong">
			{#if level === 'unknown'}<IconHelp class="size-5 shrink-0" aria-hidden="true" />
			{:else if level === 'weak'}<IconAlert
					class="size-5 shrink-0 text-warning"
					aria-hidden="true"
				/>
			{:else}<IconCheck class="size-5 shrink-0 text-success" aria-hidden="true" />{/if}
			<span>{SAYS[level]()}</span>
		</p>
		{#if studio.parts?.length}
			<ul class="flex flex-wrap gap-x-4 gap-y-[0.2rem] text-muted">
				{#each studio.parts as part (part.text)}
					<li>
						<span>{part.text}</span>
						<b class="whitespace-nowrap tabular-nums text-ink"
							>{asRatio(part.contrast, localeState.value)} : 1</b
						>
					</li>
				{/each}
			</ul>
		{/if}
		{#if better}
			<button
				type="button"
				class="min-h-11 rounded-full bg-accent px-[1.1rem] py-[0.4rem] text-left font-bold text-accent-ink transition-transform duration-150 ease-[ease] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-strong motion-reduce:transition-none"
				onclick={takeBetter}
			>
				{m.brandUseInstead({
					name: better.asset.label(),
					contrast: asRatio(better.contrast, localeState.value)
				})}
			</button>
		{:else if hopeless}
			<p class="basis-full leading-normal text-ink">
				{studio.ground === 'photo' ? m.brandNoneReadsPhoto() : m.brandNoneReads()}
			</p>
			<button
				type="button"
				class="min-h-11 rounded-full bg-accent px-[1.1rem] py-[0.4rem] text-left font-bold text-accent-ink transition-transform duration-150 ease-[ease] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-strong motion-reduce:transition-none"
				onclick={putOnNavy}>{m.brandPutOnSolid()}</button
			>
		{:else if level === 'weak' && isPoster(studio.asset)}
			<button
				type="button"
				class="min-h-11 rounded-full bg-accent px-[1.1rem] py-[0.4rem] text-left font-bold text-accent-ink transition-transform duration-150 ease-[ease] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-strong motion-reduce:transition-none"
				onclick={standardColours}>{m.brandUseStandard()}</button
			>
		{/if}
	</div>
</div>

<style>
	@keyframes -global-brand-arrive {
		from {
			opacity: 0;
			transform: scale(0.96);
		}
	}
</style>
