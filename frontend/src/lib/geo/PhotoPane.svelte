<script lang="ts">
	/** The photo at a size at which details can be told apart, with the numbers put on it. */
	import { m } from '#lib/paraglide/messages.js';
	import IconFit from '~icons/lucide/maximize';
	import IconMinus from '~icons/lucide/minus';
	import IconPlus from '~icons/lucide/plus';
	import { MOST_PAIRS, pairColour, photo } from './photo.svelte.js';
	import { inkOn } from './scene.js';

	let w = $state(0);
	let h = $state(0);
	/** How much larger than the pane, and how far the middle was moved. */
	let view = $state.raw({ k: 1, x: 0, y: 0 });
	const size = $derived({ w: photo.image?.naturalWidth ?? 1, h: photo.image?.naturalHeight ?? 1 });
	const scale = $derived(Math.min(w / size.w, h / size.h) * view.k);
	const left = $derived(w / 2 + view.x - (size.w * scale) / 2);
	const top = $derived(h / 2 + view.y - (size.h * scale) / 2);

	function zoom(factor: number, x = w / 2, y = h / 2) {
		const k = Math.max(1, Math.min(16, view.k * factor));
		const real = k / view.k;
		const [dx, dy] = [x - w / 2, y - h / 2];
		view = hold({ k, x: dx - (dx - view.x) * real, y: dy - (dy - view.y) * real });
	}
	/** The photo cannot be pushed out of the pane. */
	function hold({ k, x, y }: typeof view) {
		const fit = Math.min(w / size.w, h / size.h) * k;
		const [far, deep] = [(size.w * fit) / 2, (size.h * fit) / 2];
		return { k, x: Math.max(-far, Math.min(far, x)), y: Math.max(-deep, Math.min(deep, y)) };
	}

	let pane = $state<HTMLElement>();
	const fingers = new Map<number, { x: number; y: number }>();
	let moved = 0;
	const spread = () => {
		const [a, b] = [...fingers.values()];
		return Math.hypot(a.x - b.x, a.y - b.y);
	};

	function down(event: PointerEvent) {
		if (event.button) return;
		pane?.setPointerCapture(event.pointerId);
		if (!fingers.size) moved = 0;
		fingers.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
	}
	function move(event: PointerEvent) {
		const before = fingers.get(event.pointerId);
		if (!before) return;
		const now = { x: event.offsetX, y: event.offsetY };
		if (fingers.size === 2) {
			const was = spread();
			fingers.set(event.pointerId, now);
			const [a, b] = [...fingers.values()];
			zoom(spread() / was, (a.x + b.x) / 2, (a.y + b.y) / 2);
			moved = 99;
			return;
		}
		fingers.set(event.pointerId, now);
		moved += Math.hypot(now.x - before.x, now.y - before.y);
		if (moved > 6)
			view = hold({ ...view, x: view.x + now.x - before.x, y: view.y + now.y - before.y });
	}
	function up(event: PointerEvent) {
		if (!fingers.delete(event.pointerId) || fingers.size || moved > 6) return;
		const spot: [number, number] = [
			(event.offsetX - left) / (size.w * scale),
			(event.offsetY - top) / (size.h * scale)
		];
		if (spot.every((share) => share >= 0 && share <= 1)) photo.mark(spot);
	}
	const hint = $derived(
		photo.waiting
			? m.geoPairMap({ number: photo.waiting })
			: photo.pairs.length < MOST_PAIRS
				? m.geoPairPhoto({ number: photo.pairs.length + 1 })
				: m.geoPairFull()
	);
</script>

<div class="wrap" bind:clientWidth={w} bind:clientHeight={h}>
	<!-- Matching needs a pointer; the numbers can be edited in the panel with the keyboard. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="pane"
		bind:this={pane}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={(event) => fingers.delete(event.pointerId)}
		onwheel={(event) => {
			event.preventDefault();
			zoom(Math.exp(-event.deltaY / 400), event.offsetX, event.offsetY);
		}}
	>
		{#if w && photo.url}
			<img
				src={photo.url}
				alt={photo.name}
				draggable="false"
				style:width="{size.w * scale}px"
				style:height="{size.h * scale}px"
				style:transform="translate({left}px, {top}px)"
			/>
			<svg aria-hidden="true">
				{#each photo.pairs as { id, spot, at } (id)}
					<g
						class={[!at && 'open']}
						transform="translate({left + spot[0] * size.w * scale} {top +
							spot[1] * size.h * scale})"
					>
						<circle r="12" fill={pairColour(id)} />
						<text y="4.5" fill={inkOn(pairColour(id))}>{id}</text>
					</g>
				{/each}
			</svg>
		{/if}
	</div>
	<p role="status">{hint}</p>
	<div class="zoom">
		<button
			type="button"
			aria-label={m.geoZoomIn()}
			title={m.geoZoomIn()}
			onclick={() => zoom(1.5)}
		>
			<IconPlus aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label={m.geoZoomOut()}
			title={m.geoZoomOut()}
			onclick={() => zoom(1 / 1.5)}
		>
			<IconMinus aria-hidden="true" />
		</button>
		{#if view.k > 1}
			<button
				type="button"
				aria-label={m.geoShowAll()}
				title={m.geoShowAll()}
				onclick={() => (view = { k: 1, x: 0, y: 0 })}
			>
				<IconFit aria-hidden="true" />
			</button>
		{/if}
	</div>
</div>

<style>
	.wrap {
		position: relative;
		overflow: hidden;
		background: #0a1424;
	}
	.pane {
		position: absolute;
		inset: 0;
		cursor: crosshair;
		touch-action: none;
	}
	.pane > * {
		position: absolute;
		top: 0;
		left: 0;
		pointer-events: none;
		user-select: none;
	}
	img {
		max-width: none;
		transform-origin: 0 0;
	}
	svg {
		width: 100%;
		height: 100%;
	}
	circle {
		stroke: #ffffff;
		stroke-width: 2.5;
	}
	text {
		font: 800 13px var(--font-display);
		text-anchor: middle;
	}
	.open circle {
		stroke-dasharray: 4 3;
	}
	p {
		position: absolute;
		bottom: 0.7rem;
		left: 0.7rem;
		max-width: calc(100% - 5rem);
		padding: 0.45rem 0.8rem;
		border-radius: 0.75rem;
		background: rgb(8 20 40 / 0.86);
		color: #ffffff;
		font-size: 0.82rem;
		pointer-events: none;
	}
	.zoom {
		position: absolute;
		right: 0.7rem;
		bottom: 0.7rem;
		display: grid;
		overflow: hidden;
		border-radius: 0.8rem;
		background: rgb(8 20 40 / 0.86);
		color: #ffffff;
	}
	button {
		display: grid;
		width: 2.625rem;
		height: 2.625rem;
		place-items: center;
		transition: background-color 150ms;
	}
	button:hover {
		background: rgb(255 255 255 / 0.16);
	}
	button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: -3px;
	}
</style>
