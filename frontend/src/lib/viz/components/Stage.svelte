<script lang="ts">
	/** The picture being searched. Whatever part of it is marked goes to the search as soon as
	 *  the pointer lets go. A new picture needs a new stage (`{#key picture.id}`). */
	import { onMount, untrack } from 'svelte';
	import IconPicture from '~icons/lucide/image-up';
	import IconWhole from '~icons/lucide/maximize';
	import IconRestart from '~icons/lucide/rotate-ccw';
	import FilterChips from '#lib/FilterChips.svelte';
	import Slider from '#lib/Slider.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		GRIPS,
		WHOLE,
		between,
		dragged,
		equal,
		isWhole,
		keyed,
		type Area,
		type Grip
	} from '../area.js';
	import { desk, type Picture } from '../desk.svelte.js';

	interface Props {
		picture: Picture;
		places: { id: string; label: string }[];
	}
	let { picture, places }: Props = $props();

	const area = $derived(desk.area);
	const whole = $derived(isWhole(area));
	const percent = $derived(
		new Intl.NumberFormat(localeState.value, { style: 'percent', maximumFractionDigits: 0 })
	);

	let file = $state<HTMLInputElement>();
	let frame = $state<HTMLElement>();
	let image = $state<HTMLImageElement>();
	let ratio = $state(1.5);
	let shown = $state(false);

	/* The marked part. */
	let held: { grip: Grip | 'new'; x: number; y: number; from: Area } | null = null;
	let holding = $state(false);

	function spot(event: PointerEvent) {
		const box = frame!.getBoundingClientRect();
		return {
			x: (event.clientX - box.left) / box.width,
			y: (event.clientY - box.top) / box.height
		};
	}

	function down(event: PointerEvent) {
		if (event.button || !frame || !shown) return;
		const grip = (event.target as Element).closest<HTMLElement>('[data-grip]')?.dataset.grip;
		// A finger on the picture scrolls the page. It moves the marked part and its corners,
		// a mouse also draws a new one.
		if (!grip && event.pointerType === 'touch') return;
		event.preventDefault();
		frame.setPointerCapture(event.pointerId);
		held = { grip: (grip as Grip | undefined) ?? 'new', ...spot(event), from: area };
	}

	function move(event: PointerEvent) {
		if (!held) return;
		const { x, y } = spot(event);
		holding = true;
		desk.area =
			held.grip === 'new'
				? between(held.x, held.y, x, y)
				: dragged(held.from, held.grip, x - held.x, y - held.y);
	}

	function up() {
		if (!held) return;
		const changed = !equal(held.from, desk.area);
		held = null;
		holding = false;
		if (changed) void desk.look();
	}

	let later: ReturnType<typeof setTimeout> | undefined;
	function key(event: KeyboardEvent) {
		const next = event.key === 'Escape' && !whole ? WHOLE : keyed(area, event.key, event.shiftKey);
		if (!next || equal(next, area)) return;
		event.preventDefault();
		desk.area = next;
		clearTimeout(later);
		later = setTimeout(() => void desk.look(), 600);
	}
	onMount(() => () => clearTimeout(later));

	function all() {
		desk.area = WHOLE;
		void desk.look();
	}

	/* A video: the moment that is searched. */
	let video = $state<HTMLVideoElement>();
	let length = $state(0);
	let moment = $state(0);
	/** A short clip also needs the tenths. */
	const clock = $derived.by(() => {
		const tenths = Math.round(moment * 10);
		const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
		return `${Math.floor(tenths / 600)}:${seconds}${length < 60 ? `.${tenths % 10}` : ''}`;
	});

	function measured(width: number, height: number) {
		if (width && height) ratio = width / height;
	}

	function loaded(event: Event & { currentTarget: HTMLVideoElement }) {
		const film = event.currentTarget;
		measured(film.videoWidth, film.videoHeight);
		length = Number.isFinite(film.duration) ? film.duration : 0;
		// The first frame is often black.
		moment = untrack(() => moment) || Math.min(1, length / 4);
		film.currentTime = moment;
	}

	/** The new moment can be seen now. While the slider moves, only the last one is searched. */
	function sought() {
		clearTimeout(later);
		if (!video) return;
		if (shown) later = setTimeout(() => void desk.look(), 250);
		else desk.ready(video);
		shown = true;
	}
</script>

<section class="stage" aria-label={m.vizPicture()} tabindex="-1">
	<div class="board">
		<!-- The keyboard way to the same thing is the marked part itself, which is a button. -->
		<div
			bind:this={frame}
			class={['frame', shown && 'shown', holding && 'holding']}
			style:--ratio={ratio}
			role="presentation"
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={up}
		>
			{#if picture.kind === 'video'}
				<!-- svelte-ignore a11y_media_has_caption (it is never played, only looked at) -->
				<video
					bind:this={video}
					src={picture.url}
					muted
					playsinline
					preload="auto"
					onloadedmetadata={loaded}
					onseeked={sought}
					onerror={() => desk.unreadable()}
				></video>
			{:else}
				<img
					bind:this={image}
					src={picture.url}
					alt={m.vizPicture()}
					draggable="false"
					onload={() => {
						if (!image) return;
						measured(image.naturalWidth, image.naturalHeight);
						shown = true;
						desk.ready(image);
					}}
					onerror={() => desk.unreadable()}
				/>
			{/if}
			{#if shown}
				<div
					class="dim"
					style:--x="{area.x * 100}%"
					style:--y="{area.y * 100}%"
					style:--w="{area.w * 100}%"
					style:--h="{area.h * 100}%"
				>
					<div class={['clip', !whole && 'on']}><span></span></div>
					<div class={['mark', whole && 'whole']} data-grip={whole ? undefined : 'move'}>
						{#if desk.busy}<span class="scan" aria-hidden="true"></span>{/if}
						<button
							type="button"
							aria-label={m.vizArea({
								width: percent.format(area.w),
								height: percent.format(area.h)
							})}
							aria-describedby="viz-area-keys"
							onkeydown={key}
						></button>
						{#each GRIPS as grip (grip)}
							<span class={['grip', grip.length === 2 ? 'corner' : 'side', grip]} data-grip={grip}
							></span>
						{/each}
					</div>
				</div>
			{/if}
		</div>
		<p id="viz-area-keys" class="sr-only">{m.vizAreaKeys()}</p>

		<div class="tools">
			{#if length}
				<label class="moment">
					<span>{m.vizMoment()} <b>{clock}</b></span>
					<Slider
						bind:value={moment}
						max={length}
						step={Math.min(0.1, length / 100)}
						label={m.vizMoment()}
						valuetext={clock}
						oninput={() => {
							if (video) video.currentTime = moment;
						}}
					/>
				</label>
			{/if}

			<p class="hint">
				{#if whole}
					<span class="mouse">{m.vizAreaHint()}</span>
					<span class="finger">{m.vizAreaHintTouch()}</span>
				{:else}
					{m.vizSearchedPart()}
				{/if}
			</p>

			<div class="acts">
				{#if !whole}
					<button type="button" onclick={all}>
						<IconWhole class="size-4" aria-hidden="true" />{m.vizWhole()}
					</button>
				{/if}
				<button type="button" onclick={() => file?.click()}>
					<IconPicture class="size-4" aria-hidden="true" />{m.vizOther()}
				</button>
				<button type="button" onclick={() => desk.clear()}>
					<IconRestart class="size-4" aria-hidden="true" />{m.vizStartOver()}
				</button>
			</div>
			<input
				bind:this={file}
				type="file"
				accept="image/*,video/*"
				hidden
				onchange={(event) => {
					const [chosen] = event.currentTarget.files ?? [];
					event.currentTarget.value = '';
					if (chosen) desk.open(chosen, chosen.name);
				}}
			/>

			{#if places.length > 1}
				<div class="where">
					<FilterChips
						options={places}
						bind:value={desk.within}
						label={m.vizWhere()}
						small
						onpick={() => void desk.again()}
					/>
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	.stage {
		--most: 42dvh;
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: 1.4rem;
		background: var(--card);
		padding: 0.75rem;
		outline: none;
		container-type: inline-size;
	}
	.board,
	.tools {
		display: grid;
		min-width: 0;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.75rem;
	}
	/* With room to the side, the answer below moves up into view. */
	@container (width >= 36rem) {
		.board {
			grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
			align-items: center;
			gap: 1.25rem;
		}
	}
	.frame {
		position: relative;
		width: min(100%, calc(var(--most) * var(--ratio)));
		aspect-ratio: var(--ratio);
		margin-inline: auto;
		border-radius: 0.8rem;
		background: var(--bg-2);
		user-select: none;
	}
	.frame > :is(img, video) {
		width: 100%;
		height: 100%;
		border-radius: inherit;
		opacity: 0;
		transition: opacity 220ms ease;
	}
	.shown > :is(img, video) {
		opacity: 1;
	}
	.dim {
		position: absolute;
		inset: 0;
	}
	.clip {
		position: absolute;
		inset: 0;
		overflow: clip;
		border-radius: 0.8rem;
		opacity: 0;
		transition: opacity 180ms ease;
		pointer-events: none;
	}
	.clip.on {
		opacity: 1;
	}
	.clip span,
	.mark {
		position: absolute;
		top: var(--y);
		left: var(--x);
		width: var(--w);
		height: var(--h);
	}
	.clip span {
		border-radius: 0.5rem;
		box-shadow: 0 0 0 200vmax rgb(4 10 20 / 0.58);
	}
	.mark {
		cursor: move;
		/* A finger moves the marked part, it does not scroll here. */
		touch-action: none;
	}
	.whole {
		cursor: crosshair;
		touch-action: auto;
	}
	.mark button {
		position: absolute;
		inset: 0;
		border: 1px solid rgb(255 255 255 / 0.75);
		border-radius: 0.5rem;
		box-shadow: 0 0 0 1px rgb(4 10 20 / 0.35);
		cursor: inherit;
		transition: border-color 150ms;
	}
	.whole button {
		border-color: transparent;
		box-shadow: none;
	}
	.mark button:focus-visible {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	/* Corners like brackets around the part, each big enough for a fingertip. */
	.grip {
		--reach: 1.1rem;
		position: absolute;
		touch-action: none;
	}
	.corner {
		width: calc(var(--reach) * 2);
		height: calc(var(--reach) * 2);
	}
	.corner::after {
		content: '';
		position: absolute;
		width: 1.15rem;
		height: 1.15rem;
		border: 0 solid #ffffff;
		filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.55));
		transition: transform 150ms ease;
	}
	.corner:hover::after {
		transform: scale(1.18);
	}
	.nw {
		top: calc(var(--reach) * -0.7);
		left: calc(var(--reach) * -0.7);
		cursor: nwse-resize;
	}
	.nw::after {
		top: calc(var(--reach) * 0.7 - 2px);
		left: calc(var(--reach) * 0.7 - 2px);
		border-width: 4px 0 0 4px;
		border-top-left-radius: 0.6rem;
	}
	.ne {
		top: calc(var(--reach) * -0.7);
		right: calc(var(--reach) * -0.7);
		cursor: nesw-resize;
	}
	.ne::after {
		top: calc(var(--reach) * 0.7 - 2px);
		right: calc(var(--reach) * 0.7 - 2px);
		border-width: 4px 4px 0 0;
		border-top-right-radius: 0.6rem;
	}
	.sw {
		bottom: calc(var(--reach) * -0.7);
		left: calc(var(--reach) * -0.7);
		cursor: nesw-resize;
	}
	.sw::after {
		bottom: calc(var(--reach) * 0.7 - 2px);
		left: calc(var(--reach) * 0.7 - 2px);
		border-width: 0 0 4px 4px;
		border-bottom-left-radius: 0.6rem;
	}
	.se {
		right: calc(var(--reach) * -0.7);
		bottom: calc(var(--reach) * -0.7);
		cursor: nwse-resize;
	}
	.se::after {
		right: calc(var(--reach) * 0.7 - 2px);
		bottom: calc(var(--reach) * 0.7 - 2px);
		border-width: 0 4px 4px 0;
		border-bottom-right-radius: 0.6rem;
	}
	.side:is(.n, .s) {
		right: var(--reach);
		left: var(--reach);
		height: 0.9rem;
		cursor: ns-resize;
	}
	.side:is(.e, .w) {
		top: var(--reach);
		bottom: var(--reach);
		width: 0.9rem;
		cursor: ew-resize;
	}
	.n {
		top: -0.45rem;
	}
	.s {
		bottom: -0.45rem;
	}
	.e {
		right: -0.45rem;
	}
	.w {
		left: -0.45rem;
	}
	/* While the search runs, a wave of 8 by 8 fields goes over the part that is compared. */
	.scan {
		position: absolute;
		inset: 0;
		border-radius: 0.5rem;
		background-image:
			linear-gradient(to right, var(--accent) 2px, transparent 2px),
			linear-gradient(to bottom, var(--accent) 2px, transparent 2px),
			linear-gradient(color-mix(in srgb, var(--accent) 28%, transparent) 0 0);
		background-size:
			12.5% 12.5%,
			12.5% 12.5%,
			auto;
		mask-image: linear-gradient(105deg, transparent 35%, #000 50%, transparent 65%);
		mask-size: 300% 100%;
		pointer-events: none;
		animation: scan 1.3s linear infinite;
	}
	@keyframes scan {
		from {
			mask-position: 100% 0;
		}
		to {
			mask-position: 0 0;
		}
	}
	.moment {
		display: grid;
		padding-inline: 0.25rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ink);
	}
	.moment b {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.hint {
		font-size: 0.85rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.finger {
		display: none;
	}
	@media (hover: none) {
		.mouse {
			display: none;
		}
		.finger {
			display: inline;
		}
		.grip {
			--reach: 1.4rem;
		}
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.acts button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.95rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
		transition:
			border-color 150ms,
			transform 150ms;
	}
	.acts button:hover {
		border-color: var(--accent);
	}
	.acts button:active {
		transform: scale(0.97);
	}
	.where {
		min-width: 0;
		border-top: 1px solid var(--line);
		padding-top: 0.75rem;
	}
	@media (width >= 64rem) {
		.stage {
			--most: min(30rem, 52dvh);
			padding: 1rem;
		}
	}
	@media (orientation: landscape) and (height < 30rem) {
		.stage {
			--most: 62dvh;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.scan {
			animation: none;
			mask-image: none;
			opacity: 0.35;
		}
		.frame > :is(img, video),
		.clip,
		.corner::after,
		.acts button {
			transition: none;
		}
	}
</style>
