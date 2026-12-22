<script lang="ts">
	/** The picture on the page: moves from one state to the next, answers to the pointer and
	 *  to the arrow keys, and brings one bar, slice or line to the front on a tap. */
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { m } from '#lib/paraglide/messages.js';
	import { PICTURE } from './colour.js';
	import { FONTS, morph, pathOf, type Mark } from './marks.js';
	import type { Hit, Scene } from './scene.js';
	import { rotation, type Watermark } from './svg.js';

	let {
		scene,
		watermark,
		corners,
		label,
		ready,
		replays = 0,
		onpick
	}: {
		scene: Scene;
		/** Image and strength of the watermark. */
		watermark: Watermark | null;
		/** Name of the watermark, kept on the element so exports and tests can find it. */
		corners: string;
		label: string;
		ready: boolean;
		/** Counts up to play the opening animation again. */
		replays?: number;
		onpick: (focus: string) => void;
	} = $props();

	let svg = $state<SVGSVGElement>();
	let shown = $state.raw<Mark[]>([]);
	let begun = false;
	let lastReplay = 0;

	$effect(() => {
		const target = scene.marks;
		const again = replays !== lastReplay;
		if (!ready) return;
		lastReplay = replays;
		const opening = !begun || again;
		begun = true;
		if (prefersReducedMotion.current) {
			shown = target;
			return;
		}
		const from = opening ? null : untrack(() => shown);
		const duration = opening ? 1400 : 420;
		const start = performance.now();
		let frame = 0;
		const tick = (now: number) => {
			const t = Math.min(1, Math.max(0, (now - start) / duration));
			shown = morph(from, target, t);
			if (t < 1) frame = requestAnimationFrame(tick);
		};
		shown = morph(from, target, 0);
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	});

	// ── Pointer and keys ──
	let active = $state.raw<{ hit: Hit; line: number } | null>(null);
	let byKeyboard = $state(false);
	// The picture can change while the pointer rests on it.
	const current = $derived.by(() => {
		if (!active) return null;
		const hit = scene.hits.find((item) => item.id === active?.hit.id);
		return hit ? { hit, line: active.line } : null;
	});
	const values = $derived(scene.hits.filter((hit) => hit.lines.length));

	function place(event: PointerEvent | MouseEvent): [number, number] {
		const box = svg?.getBoundingClientRect();
		if (!box?.width) return [-1, -1];
		return [
			((event.clientX - box.left) / box.width) * scene.width,
			((event.clientY - box.top) / box.height) * scene.height
		];
	}

	function inSlice(id: string, x: number, y: number) {
		const slice = scene.marks.find((mark) => mark.kind === 'slice' && mark.id === id);
		if (slice?.kind !== 'slice') return false;
		const far = Math.hypot(x - slice.cx, y - slice.cy);
		const angle = (Math.atan2(x - slice.cx, slice.cy - y) + Math.PI * 2) % (Math.PI * 2);
		return far >= slice.inner && far <= slice.outer && angle >= slice.start && angle <= slice.end;
	}

	function find(x: number, y: number) {
		const hit = scene.hits.find((item) =>
			item.markId
				? inSlice(item.markId, x, y)
				: x >= item.x && x <= item.x + item.w && y >= item.y && y <= item.y + item.h
		);
		if (!hit) return null;
		let line = 0;
		if (hit.crosshair) {
			const away = hit.lines.map((item) =>
				item.y === undefined ? Infinity : Math.abs(item.y - y)
			);
			line = away.indexOf(Math.min(...away));
		}
		return { hit, line };
	}

	function onpointermove(event: PointerEvent) {
		if (event.pointerType === 'touch') return;
		byKeyboard = false;
		active = find(...place(event));
	}

	function onclick(event: MouseEvent) {
		const target = find(...place(event));
		const touch = 'pointerType' in event && event.pointerType === 'touch';
		// On a touch screen the first tap shows the values, the second one highlights.
		const again = target && active?.hit.id === target.hit.id;
		active = target;
		byKeyboard = false;
		if (!target || (touch && !again && target.hit.lines.length)) return;
		pick(target);
	}

	const pick = ({ hit, line }: { hit: Hit; line: number }) => {
		const focus = hit.focus ?? hit.lines[line]?.focus;
		if (focus) onpick(focus);
	};

	function onkeydown(event: KeyboardEvent) {
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const index = active ? values.findIndex((hit) => hit.id === active?.hit.id) : -1;
		const lines = active?.hit.crosshair ? active.hit.lines.length : 1;
		const go = (next: number, line = active?.line ?? 0) => {
			event.preventDefault();
			byKeyboard = true;
			const hit = values[(next + values.length) % values.length];
			if (hit) active = { hit, line };
		};
		const lying = scene.plot.h > 0 && !values[0]?.crosshair;
		if (event.key === 'ArrowRight') go(index + 1);
		else if (event.key === 'ArrowLeft') go(index < 0 ? -1 : index - 1);
		else if (event.key === 'ArrowDown') {
			if (lying) go(index + 1);
			else go(Math.max(index, 0), ((active?.line ?? -1) + 1) % lines);
		} else if (event.key === 'ArrowUp') {
			if (lying) go(index < 0 ? -1 : index - 1);
			else go(Math.max(index, 0), ((active?.line ?? 1) - 1 + lines) % lines);
		} else if ((event.key === 'Enter' || event.key === ' ') && active) {
			event.preventDefault();
			pick(active);
		} else if (event.key === 'Escape' && active) {
			event.stopPropagation();
			active = null;
		}
	}

	const percent = (part: number, whole: number) => `${((part / whole) * 100).toFixed(2)}%`;
	const tip = $derived.by(() => {
		if (!current?.hit.lines.length) return null;
		const { hit } = current;
		const right = hit.at[0] > scene.width * 0.56;
		const below = hit.at[1] < scene.height * 0.34;
		return {
			hit,
			line: hit.crosshair ? current.line : -1,
			style: `${right ? 'right' : 'left'}:${percent(right ? scene.width - hit.at[0] : hit.at[0], scene.width)};${below ? 'top' : 'bottom'}:${percent(below ? hit.at[1] : scene.height - hit.at[1], scene.height)}`
		};
	});
</script>

<div class="figure" style:aspect-ratio="{scene.width} / {scene.height}">
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<svg
		bind:this={svg}
		viewBox="0 0 {scene.width} {scene.height}"
		role="application"
		aria-roledescription={m.chTitle()}
		aria-label={label}
		aria-describedby="chart-keys"
		tabindex={ready && !scene.empty ? 0 : undefined}
		class={[current && 'is-pointing']}
		{onpointermove}
		{onclick}
		{onkeydown}
		onpointerleave={() => (active = byKeyboard ? active : null)}
		onblur={() => (active = null)}
	>
		<rect width={scene.width} height={scene.height} fill={PICTURE.background} />
		{#if current && !current.hit.crosshair && !current.hit.markId && current.hit.lines.length}
			<rect
				x={current.hit.x - 6}
				y={current.hit.y}
				width={current.hit.w + 12}
				height={current.hit.h}
				rx="10"
				fill="#fff"
				opacity="0.06"
			/>
		{/if}
		{#each shown as mark (`${mark.kind} ${mark.id}`)}
			{#if mark.kind === 'text'}
				<text
					x={mark.x}
					y={mark.y}
					font-size={mark.size}
					font-weight={mark.weight}
					style:font-family={FONTS[mark.family]}
					fill={mark.fill}
					text-anchor={mark.anchor}
					transform={rotation(mark)}
					opacity={mark.opacity}>{mark.text}</text
				>
			{:else if mark.kind === 'line'}
				<path
					d={pathOf(mark)}
					fill="none"
					stroke={mark.stroke}
					stroke-width={mark.width}
					stroke-linejoin="round"
					stroke-linecap="round"
					opacity={mark.opacity}
				/>
			{:else}
				<path
					d={pathOf(mark)}
					fill={mark.fill}
					stroke={mark.kind === 'dot' ? mark.ring : undefined}
					stroke-width={mark.kind === 'dot' ? mark.ringWidth : undefined}
					opacity={mark.opacity}
				/>
			{/if}
		{/each}
		{#if current?.hit.crosshair}
			<line
				x1={current.hit.at[0]}
				x2={current.hit.at[0]}
				y1={scene.plot.y}
				y2={scene.plot.y + scene.plot.h}
				stroke="#fff"
				stroke-width="2"
				opacity="0.4"
			/>
			{#each current.hit.lines as line, index (line.name)}
				{#if line.y !== undefined}
					<circle
						cx={current.hit.at[0]}
						cy={line.y}
						r={index === current.line ? 14 : 9}
						fill={line.color}
						stroke={PICTURE.background}
						stroke-width="4"
					/>
				{/if}
			{/each}
		{/if}
		{#if watermark}
			{#each scene.watermarks as spot (spot.corner)}
				<g data-watermark={corners} data-corner={spot.corner}>
					<image
						href={watermark.src}
						x={spot.x}
						y={spot.y}
						width={spot.w}
						height={spot.h}
						opacity={watermark.opacity}
					/>
				</g>
			{/each}
		{/if}
	</svg>
	<p id="chart-keys" class="sr-only">{m.chExploreHint()}</p>

	{#if !ready}
		<div class="sketch" role="status">
			<span class="sr-only">{m.chWorking()}</span>
			{#each [72, 58, 44, 36, 21, 12] as width, index (width)}
				<span style:--w="{width}%" style:--d="{index * 90}ms"></span>
			{/each}
		</div>
	{/if}

	{#if tip}
		<div class={['tip', byKeyboard && 'is-steady']} style={tip.style} aria-live="polite">
			<strong>{tip.hit.title}</strong>
			{#each tip.hit.lines as line, index (line.name)}
				<span class={['tip-line', tip.line === index && 'is-near']}>
					<i style:background={line.color} aria-hidden="true"></i>
					<span class="tip-name">{line.name}</span>
					<b>{line.value}</b>
				</span>
			{/each}
		</div>
	{/if}
</div>

<style>
	.figure {
		position: relative;
		width: 100%;
		overflow: hidden;
		border-radius: 1rem;
		background: #06142a;
		/* The picture is always dark; an outline keeps it in place on the light page. */
		box-shadow:
			0 0 0 1px var(--line),
			0 18px 40px -24px rgb(2 12 30 / 0.55);
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
		touch-action: manipulation;
		user-select: none;
	}
	svg:focus-visible {
		outline: 3px solid var(--accent);
		outline-offset: -3px;
		border-radius: 1rem;
	}
	.is-pointing {
		cursor: pointer;
	}
	.sketch {
		position: absolute;
		inset: 26% 8% 16%;
		display: grid;
		align-content: space-evenly;
	}
	.sketch span:not(.sr-only) {
		display: block;
		width: var(--w);
		height: clamp(0.5rem, 2.4cqw, 1.25rem);
		border-radius: 0 0.3rem 0.3rem 0;
		background: linear-gradient(90deg, #0d2648, #1c3a63, #0d2648);
		background-size: 200% 100%;
	}
	.tip {
		position: absolute;
		z-index: 2;
		display: grid;
		gap: 0.2rem;
		width: max-content;
		max-width: min(17rem, 70%);
		margin: 0.6rem;
		border: 1px solid #2c5488;
		border-radius: 0.7rem;
		background: rgb(9 27 54 / 0.96);
		padding: 0.55rem 0.7rem;
		font-size: 0.8125rem;
		line-height: 1.35;
		color: #eef7ff;
		box-shadow: 0 10px 28px rgb(0 0 0 / 0.45);
		pointer-events: none;
	}
	.tip strong {
		overflow-wrap: anywhere;
		font-weight: 700;
	}
	.tip-line {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		color: #c9dceb;
	}
	.tip-line i {
		flex: none;
		width: 0.65rem;
		height: 0.65rem;
		border-radius: 0.2rem;
	}
	.tip-name {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tip-line b {
		margin-left: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: #fff;
	}
	.is-near .tip-name {
		font-weight: 700;
		color: #fff;
	}
	@media (prefers-reduced-motion: no-preference) {
		.sketch span:not(.sr-only) {
			animation: sweep 1.4s linear infinite;
			animation-delay: var(--d);
		}
		.tip {
			animation: tip-in 140ms ease-out;
		}
	}
	@keyframes sweep {
		to {
			background-position: -200% 0;
		}
	}
	@keyframes tip-in {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}
</style>
