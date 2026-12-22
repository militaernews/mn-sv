<script lang="ts">
	/** The world shaded by one figure. Drawn as SVG, so it follows the theme, stays sharp at
	 *  any size and also works on devices without WebGL. One finger scrolls the page as
	 *  usual; two fingers, a mouse or the buttons move the map. The list beside it holds the
	 *  same figures for keyboards and screen readers. */
	import { untrack } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { Tween, prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import IconMinus from '~icons/lucide/minus';
	import IconPlus from '~icons/lucide/plus';
	import IconGlobe from '~icons/lucide/globe';
	import { m } from '../paraglide/messages.js';
	import { regionFlag } from '../newsmix/regions.js';
	import {
		GRID,
		LANDS,
		SEA,
		WHOLE,
		WIDTH,
		frame,
		nearest,
		roomy,
		viewBox,
		zoomed,
		type Box,
		type ViewId
	} from './lands.js';
	import { NO_FIGURE, classOf, shade, type MeasureId } from './measures.js';

	interface Props {
		measure: MeasureId;
		values: Map<string, number>;
		/** Lower ends of the classes. */
		ends: number[];
		/** What the map shows, for screen readers. */
		label: string;
		name: (code: string) => string;
		write: (value: number) => string;
		/** `own` once somebody has moved the map. */
		view: ViewId | 'own';
		/** The country under the pointer, here or in the list. */
		over: string | null;
		picked?: string | null;
		/** Only this class stays in full colour. */
		lit?: number | null;
		/** Countries with a report that has just come in. */
		fresh?: string[];
		onpick: (code: string) => void;
	}
	let {
		measure,
		values,
		ends,
		label,
		name,
		write,
		view = $bindable(),
		over = $bindable(),
		picked = null,
		lit = null,
		fresh = [],
		onpick
	}: Props = $props();

	const lands = [...LANDS.values()];
	const classed = $derived(
		new Map([...values].map(([code, value]) => [code, classOf(value, ends)]))
	);
	const fill = (code: string) => {
		const index = classed.get(code);
		return index === undefined ? NO_FIGURE : shade(index, ends.length, measure);
	};

	// ── Where the map looks ──

	let svg = $state<SVGSVGElement>();
	let width = $state(0);
	let height = $state(0);
	const ratio = $derived(width && height ? height / width : 0.5);
	const box = new Tween<Box>(WHOLE, { duration: 0, easing: cubicInOut });
	const whole = $derived(box.target.w >= WIDTH * 0.98);

	function glide(next: Box, duration = 450) {
		void box.set(next, { duration: prefersReducedMotion.current ? 0 : duration });
	}
	let placed = false;
	$effect(() => {
		if (!width || view === 'own') return;
		const next = frame(viewBox(view), ratio);
		untrack(() => glide(next, placed ? 550 : 0));
		placed = true;
	});

	function zoom(factor: number, at?: DOMPoint, duration?: number) {
		const { x, y, w, h } = box.target;
		view = 'own';
		glide(zoomed(box.target, factor, at?.x ?? x + w / 2, at?.y ?? y + h / 2, ratio), duration);
	}

	/** Brings a country into view, unless it can be seen well already. */
	export function show(code: string) {
		const land = LANDS.get(code);
		if (!land || !width) return;
		const { x, y, w, h } = box.target;
		const [cx, cy] = land.centre;
		const inside = cx > x + w * 0.08 && cx < x + w * 0.92 && cy > y + h * 0.08 && cy < y + h * 0.92;
		if (inside && (land.box.w / w) * width > 26) return;
		view = 'own';
		glide(frame(roomy(land.box, 0.9, 150), ratio), 650);
	}

	/** A point of the screen on the map. */
	const at = ({ clientX, clientY }: { clientX: number; clientY: number }) =>
		new DOMPoint(clientX, clientY).matrixTransform(svg!.getScreenCTM()!.inverse());

	/** The country at a pointer. Small states are hard to hit, so close is good enough. */
	function hit(event: MouseEvent, reach: number): string | null {
		const { code } = (event.target as SVGElement).dataset;
		if (code) return code;
		const point = at(event);
		const near = (reach * box.current.w) / width;
		return nearest(point.x, point.y, near, (other) => {
			const land = LANDS.get(other)!;
			return values.has(other) || land.box.w < near;
		});
	}

	// ── Mouse ──

	let tip = $state<{ x: number; y: number; code: string } | null>(null);
	let drag: { x: number; y: number; box: Box } | null = null;
	let dragged = $state(false);

	function down(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || event.button) return;
		dragged = false;
		drag = { x: event.clientX, y: event.clientY, box: box.current };
	}
	function move(event: PointerEvent) {
		if (event.pointerType !== 'mouse') return;
		if (drag) {
			const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
			if (!dragged && Math.hypot(dx, dy) < 4) return;
			if (!dragged) {
				dragged = true;
				leave();
				view = 'own';
				svg!.setPointerCapture(event.pointerId);
			}
			const unit = drag.box.w / width;
			const { x, y, w, h } = drag.box;
			glide(frame({ x: x - dx * unit, y: y - dy * unit, w, h }, ratio), 0);
			return;
		}
		over = hit(event, 9);
		const rect = svg!.getBoundingClientRect();
		tip = over ? { x: event.clientX - rect.left, y: event.clientY - rect.top, code: over } : null;
	}
	function leave() {
		tip = null;
		over = null;
	}
	function click(event: MouseEvent) {
		if (dragged) {
			dragged = false;
			return;
		}
		const code = hit(event, 20);
		if (code) onpick(code);
	}

	// ── Two fingers, and the pinch of a touchpad ──

	function gestures(node: SVGSVGElement) {
		const spanOf = ([a, b]: TouchList) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
		const middleOf = ([a, b]: TouchList) =>
			at({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 });
		let last = 0;
		let from: DOMPoint | null = null;
		const start = (event: TouchEvent) => {
			from = null;
			if (event.touches.length !== 2) return;
			event.preventDefault();
			last = spanOf(event.touches);
			from = middleOf(event.touches);
		};
		const pinch = (event: TouchEvent) => {
			if (!from || event.touches.length !== 2) return;
			event.preventDefault();
			// What was between the fingers at first follows them.
			const here = middleOf(event.touches);
			const now = box.current;
			const span = spanOf(event.touches);
			const moved = { ...now, x: now.x + from.x - here.x, y: now.y + from.y - here.y };
			view = 'own';
			glide(zoomed(frame(moved, ratio), span / last, from.x, from.y, ratio), 0);
			last = span;
		};
		const end = () => {
			from = null;
		};
		const wheel = (event: WheelEvent) => {
			// A touchpad reports pinching as a wheel with Ctrl held down.
			if (!event.ctrlKey && !event.metaKey) return;
			event.preventDefault();
			zoom(Math.exp(-event.deltaY * 0.012), at(event), 0);
		};
		node.addEventListener('touchstart', start, { passive: false });
		node.addEventListener('touchmove', pinch, { passive: false });
		node.addEventListener('touchend', end);
		node.addEventListener('touchcancel', end);
		node.addEventListener('wheel', wheel, { passive: false });
		return () => {
			node.removeEventListener('touchstart', start);
			node.removeEventListener('touchmove', pinch);
			node.removeEventListener('touchend', end);
			node.removeEventListener('touchcancel', end);
			node.removeEventListener('wheel', wheel);
		};
	}
</script>

{#snippet outline(code: string, kind: string)}
	{const land = $derived(LANDS.get(code))}
	{#if land?.path}
		<path d={land.path} class={['edge', kind]} />
	{:else if land}
		<path d="M{land.centre[0]} {land.centre[1]}h.01" class={['spot', kind]} />
	{/if}
{/snippet}

<div class="world" bind:clientWidth={width} bind:clientHeight={height}>
	<!-- The list beside the map offers the same with a keyboard. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<svg
		bind:this={svg}
		viewBox="{box.current.x} {box.current.y} {box.current.w} {box.current.h}"
		role="img"
		aria-label={label}
		class={{ dragged }}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={() => (drag = null)}
		onpointercancel={() => (drag = null)}
		onpointerleave={leave}
		onclick={click}
		{@attach gestures}
	>
		<path d={SEA} class="sea" />
		<path d={GRID} class="grid-lines" />
		{#each lands as { code, path, centre } (code)}
			{const faint = $derived(lit !== null && classed.get(code) !== lit)}
			{#if path}
				<path
					d={path}
					data-code={code}
					class={['land', faint && 'faint']}
					style:fill={fill(code)}
					style:--from={(centre[0] / WIDTH).toFixed(2)}
				/>
			{:else}
				<path
					d="M{centre[0]} {centre[1]}h.01"
					data-code={code}
					class={['dot', faint && 'faint']}
					style:stroke={fill(code)}
				/>
			{/if}
		{/each}
		{#each fresh as code (code)}
			{const spot = $derived(LANDS.get(code)?.centre)}
			{#if spot}<path d="M{spot[0]} {spot[1]}h.01" class="pulse" />{/if}
		{/each}
		{#if picked}{@render outline(picked, 'picked')}{/if}
		{#if over && over !== picked}{@render outline(over, 'over')}{/if}
	</svg>

	<div class="zoom">
		<button
			type="button"
			aria-label={m.geoZoomIn()}
			title={m.geoZoomIn()}
			onclick={() => zoom(1.8)}
		>
			<IconPlus class="size-4" aria-hidden="true" />
		</button>
		<button
			type="button"
			aria-label={m.geoZoomOut()}
			title={m.geoZoomOut()}
			disabled={whole}
			onclick={() => zoom(1 / 1.8)}
		>
			<IconMinus class="size-4" aria-hidden="true" />
		</button>
		{#if !whole}
			<button
				type="button"
				aria-label={m.intelViewWorld()}
				title={m.intelViewWorld()}
				onclick={() => (view = 'world')}
				transition:fade={{ duration: prefersReducedMotion.current ? 0 : 150 }}
			>
				<IconGlobe class="size-4" aria-hidden="true" />
			</button>
		{/if}
	</div>

	{#if tip}
		{const value = $derived(values.get(tip.code))}
		<p
			class={['tip', tip.y < 70 && 'below']}
			style:left="{Math.min(Math.max(tip.x, 84), width - 84)}px"
			style:top="{tip.y}px"
			aria-hidden="true"
		>
			<span>{regionFlag(tip.code)} {name(tip.code)}</span>
			<strong>{value === undefined ? m.intelNoFigure() : write(value)}</strong>
		</p>
	{/if}
</div>

<style>
	.world {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: clip;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		cursor: pointer;
		/* One finger belongs to the page, two to the map. */
		touch-action: pan-x pan-y;
		user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	svg.dragged {
		cursor: grabbing;
	}
	path {
		vector-effect: non-scaling-stroke;
	}
	.sea {
		fill: color-mix(in oklab, var(--accent) 5%, var(--card));
	}
	.grid-lines {
		fill: none;
		stroke: var(--line);
		stroke-width: 0.6px;
		opacity: 0.7;
	}
	.land {
		stroke: var(--card);
		stroke-width: 0.7px;
		stroke-linejoin: round;
		transition:
			fill 260ms ease,
			opacity 180ms ease;
	}
	.dot,
	.spot,
	.pulse {
		fill: none;
		stroke-linecap: round;
		stroke-width: 6px;
	}
	.dot {
		transition:
			stroke 260ms ease,
			opacity 180ms ease;
	}
	.faint {
		opacity: 0.22;
	}
	.edge {
		fill: none;
		pointer-events: none;
		stroke: var(--strong);
		stroke-linejoin: round;
		stroke-width: 1.4px;
	}
	.edge.picked {
		stroke-width: 2.4px;
	}
	.spot {
		pointer-events: none;
		stroke: var(--strong);
		stroke-width: 10px;
	}
	.pulse {
		pointer-events: none;
		stroke: var(--strong);
	}
	.zoom {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		display: grid;
		gap: 0.3rem;
	}
	.zoom button {
		position: relative;
		display: grid;
		width: 2.25rem;
		height: 2.25rem;
		place-items: center;
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--card);
		color: var(--strong);
		transition:
			border-color 150ms ease,
			color 150ms ease,
			opacity 150ms ease;
	}
	.zoom button::after {
		content: '';
		position: absolute;
		inset: -0.15rem -0.3rem;
	}
	.zoom button:hover:not(:disabled) {
		border-color: var(--accent);
		color: var(--accent);
	}
	.zoom button:disabled {
		opacity: 0.45;
	}
	@media (pointer: coarse) {
		.zoom {
			gap: 0.4rem;
		}
		.zoom button {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
	.tip {
		position: absolute;
		z-index: 2;
		display: grid;
		max-width: 11rem;
		transform: translate(-50%, calc(-100% - 0.9rem));
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--card);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.18);
		padding: 0.4rem 0.7rem;
		font-size: 0.8rem;
		line-height: 1.3;
		pointer-events: none;
		color: var(--ink);
	}
	.tip strong {
		font-size: 0.95rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.tip.below {
		transform: translate(-50%, 1.4rem);
	}
	@media (prefers-reduced-motion: no-preference) {
		.land {
			animation: appear 420ms ease-out backwards;
			animation-delay: calc(var(--from) * 380ms);
		}
		.pulse {
			animation: pulse 1.8s ease-out infinite;
		}
	}
	@keyframes appear {
		from {
			opacity: 0;
		}
	}
	@keyframes pulse {
		from {
			opacity: 0.9;
			stroke-width: 4px;
		}
		to {
			opacity: 0;
			stroke-width: 34px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.land,
		.dot,
		.zoom button {
			transition: none;
		}
	}
</style>
