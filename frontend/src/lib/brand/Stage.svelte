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
	<label class="choose">
		<input type="file" accept="image/*" class="sr-only" onchange={choose} />
		<IconImage class="size-5" aria-hidden="true" />
		{text}
	</label>
{/snippet}

<div
	class={['picture', `on-${studio.ground}`, dragging && 'is-over']}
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
		<div class="invite">
			{@render filePicker(m.brandPhotoChoose())}
			<p>{m.brandPhotoDrop()}</p>
		</div>
	{:else if studio.ground === 'photo' && studio.photo}
		<div class="photo" bind:this={frame} style:--ratio={studio.photo.ratio}>
			<img src={studio.photo.url} alt={studio.photo.name} draggable="false" />
			{#if studio.preview}
				<button
					type="button"
					class="mark"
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
					<img src={studio.preview} alt="" draggable="false" />
				</button>
			{/if}
		</div>
	{:else if studio.preview}
		{#key studio.asset.id}
			<img
				class={['art', studio.asset.variant === 'wordmark' && 'is-wide']}
				src={studio.preview}
				alt={name}
			/>
		{/key}
	{:else}
		<span class="waiting" aria-hidden="true"></span>
	{/if}
</div>

<div class="ground">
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
		<div class="tools">
			<p class="hint">
				<IconMove class="size-4 shrink-0" aria-hidden="true" />{m.brandPhotoMove()}
			</p>
			<label class="size">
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

	<div class={['verdict', `is-${level}`]} aria-live="polite">
		<p class="says">
			{#if level === 'unknown'}<IconHelp class="size-5 shrink-0" aria-hidden="true" />
			{:else if level === 'weak'}<IconAlert class="size-5 shrink-0" aria-hidden="true" />
			{:else}<IconCheck class="size-5 shrink-0" aria-hidden="true" />{/if}
			<span>{SAYS[level]()}</span>
		</p>
		{#if studio.parts?.length}
			<ul class="parts">
				{#each studio.parts as part (part.text)}
					<li><span>{part.text}</span> <b>{asRatio(part.contrast, localeState.value)} : 1</b></li>
				{/each}
			</ul>
		{/if}
		{#if better}
			<button type="button" onclick={takeBetter}>
				{m.brandUseInstead({
					name: better.asset.label(),
					contrast: asRatio(better.contrast, localeState.value)
				})}
			</button>
		{:else if hopeless}
			<p class="advice">
				{studio.ground === 'photo' ? m.brandNoneReadsPhoto() : m.brandNoneReads()}
			</p>
			<button type="button" onclick={putOnNavy}>{m.brandPutOnSolid()}</button>
		{:else if level === 'weak' && isPoster(studio.asset)}
			<button type="button" onclick={standardColours}>{m.brandUseStandard()}</button>
		{/if}
	</div>
</div>

<style>
	.picture {
		position: relative;
		display: flex;
		height: 11rem;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1.25rem;
		padding: 1rem;
		transition: background-color 200ms ease;
	}
	.picture.on-transparent {
		background-color: #fff;
		background-image: conic-gradient(#d5dde6 25%, transparent 0 50%, #d5dde6 0 75%, transparent 0);
		background-size: 16px 16px;
	}
	.picture.on-photo {
		height: auto;
		min-height: 11rem;
		background: var(--bg-2);
		padding: 0.5rem;
	}
	/* On phones it stays in view while the controls under it are used. A photo is too tall. */
	@media (max-width: 1023px) and (min-height: 640px) {
		.picture:not(.on-photo) {
			position: sticky;
			z-index: 5;
			top: calc(var(--site-header) + 0.5rem);
			flex: none;
			height: 9rem;
			/* What scrolls past does not show in the gap around it. */
			box-shadow: 0 0 0 0.5rem var(--bg);
		}
	}
	@media (min-width: 1024px) {
		.picture:not(.on-photo) {
			position: sticky;
			z-index: 5;
			top: calc(var(--site-header) + 1rem);
			height: 17rem;
			padding: 1.75rem;
		}
	}
	.picture.is-over {
		outline: 3px dashed var(--accent);
		outline-offset: -8px;
	}
	.art {
		max-width: 100%;
		max-height: 100%;
		animation: arrive 180ms ease-out;
	}
	.art:not(.is-wide) {
		height: 100%;
		object-fit: contain;
	}
	.art.is-wide {
		width: min(100%, 30rem);
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: scale(0.96);
		}
	}
	.waiting {
		width: 45%;
		height: 2.5rem;
		border-radius: 0.75rem;
		background: color-mix(in srgb, var(--muted) 30%, transparent);
	}
	.invite {
		text-align: center;
	}
	.invite p {
		margin-top: 0.7rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.photo {
		position: relative;
		width: min(100%, calc(58vh / var(--ratio)));
		aspect-ratio: calc(1 / var(--ratio));
	}
	.photo > img {
		width: 100%;
		height: 100%;
		border-radius: 0.9rem;
	}
	.mark {
		position: absolute;
		cursor: grab;
		border-radius: 0.25rem;
		translate: -50% -50%;
		/* The finger moves the logo here, not the page. */
		touch-action: none;
	}
	.mark::after {
		content: '';
		position: absolute;
		inset: min(-0.5rem, (100% - 2.75rem) / 2) -0.5rem;
		border: 1.5px dashed #fff;
		border-radius: 0.6rem;
		opacity: 0;
		outline: 1.5px dashed #06142a;
		transition: opacity 150ms ease;
	}
	.mark:hover::after,
	.mark:active::after,
	.mark:focus-visible::after {
		opacity: 1;
	}
	.mark:active {
		cursor: grabbing;
	}
	.mark:focus-visible {
		outline: none;
	}
	.mark img {
		display: block;
		width: 100%;
	}

	.ground {
		margin-top: 0.75rem;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.25rem;
		margin-top: 0.6rem;
	}
	.hint {
		display: flex;
		flex-basis: 100%;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.85rem;
		color: var(--muted);
	}
	.size {
		min-width: 12rem;
		flex: 1;
		font-size: 0.85rem;
		font-weight: 700;
	}
	.choose {
		display: inline-flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1.05rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.choose:hover {
		border-color: var(--accent);
	}
	.choose:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.verdict {
		display: flex;
		min-height: 3.5rem;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 1.1rem;
		margin-top: 0.75rem;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.7rem 0.9rem;
		font-size: 0.9rem;
	}
	.says {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 700;
		color: var(--strong);
	}
	.is-good .says :global(svg),
	.is-large .says :global(svg),
	.is-own .says :global(svg) {
		color: var(--color-success);
	}
	.is-weak {
		border-color: var(--color-warning);
	}
	.is-weak .says :global(svg) {
		color: var(--color-warning);
	}
	.parts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 1rem;
		color: var(--muted);
	}
	.parts b {
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.advice {
		flex-basis: 100%;
		line-height: 1.5;
		color: var(--ink);
	}
	.verdict button {
		min-height: 2.75rem;
		border-radius: 999px;
		background: var(--accent);
		padding: 0.4rem 1.1rem;
		text-align: left;
		font-weight: 700;
		color: var(--accent-ink);
		transition: transform 150ms ease;
	}
	.verdict button:active {
		transform: scale(0.97);
	}
	.verdict button:focus-visible {
		outline: 2px solid var(--strong);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.picture,
		.mark::after,
		.verdict button {
			transition: none;
		}
		.art {
			animation: none;
		}
	}
</style>
