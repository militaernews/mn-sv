<script lang="ts">
	/** The investigation graph: entities as nodes, relations as edges.
	 *
	 * A plain SVG with its own pan, zoom and node dragging - no graph library.
	 * Positions come from a deterministic layout until the analyst moves a
	 * node; their positions are stored in the case and win from then on. */
	import { m } from '#lib/paraglide/messages.js';
	import { admiraltyCode, admiraltyColor } from '../admiralty.js';
	import { layoutPositions } from '../layout.js';
	import {
		ENTITY_COLORS,
		RELATION_COLORS,
		type OsintEdge,
		type OsintEntity,
		type Point
	} from '../types.js';
	import { entityTypeLabel, relationLabel } from '../wording.js';
	import IconZoomIn from '~icons/lucide/zoom-in';
	import IconZoomOut from '~icons/lucide/zoom-out';
	import IconMaximize from '~icons/lucide/maximize';

	let {
		entities,
		edges,
		stored = {},
		selectedId = null,
		onselect,
		onmove
	}: {
		entities: OsintEntity[];
		edges: OsintEdge[];
		stored?: Record<string, Point>;
		selectedId?: string | null;
		onselect: (id: string | null) => void;
		onmove: (id: string, point: Point) => void;
	} = $props();

	const WIDTH = 960;
	const HEIGHT = 620;

	const layout = $derived(layoutPositions(entities, edges, { width: WIDTH, height: HEIGHT }));
	const positions = $derived<Record<string, Point>>({ ...layout, ...stored });
	const entityById = $derived(new Map(entities.map((entity) => [entity.id, entity])));
	const placedEdges = $derived(
		edges
			.filter((edge) => positions[edge.from] && positions[edge.to])
			.map((edge) => ({ edge, a: positions[edge.from], b: positions[edge.to] }))
	);
	const placedEntities = $derived(
		entities
			.map((entity) => ({
				entity,
				point: dragged?.id === entity.id ? dragged.point : positions[entity.id]
			}))
			.filter((item): item is { entity: OsintEntity; point: Point } => Boolean(item.point))
	);

	let svg = $state<SVGSVGElement>();
	let zoom = $state(1);
	let pan = $state<Point>({ x: 0, y: 0 });
	let drag = $state<{ id: string; start: Point; node: Point } | null>(null);
	let dragged = $state<{ id: string; point: Point } | null>(null);
	let panning = $state<{ start: Point; pan: Point } | null>(null);
	/** Set while a pointer moved the canvas, so the click at the end of a pan
	 *  does not clear the selection as if it were a plain background click. */
	let panMoved = false;

	function toScreen(event: PointerEvent | WheelEvent): Point {
		const rect = svg!.getBoundingClientRect();
		return {
			x: ((event.clientX - rect.left) / rect.width) * WIDTH,
			y: ((event.clientY - rect.top) / rect.height) * HEIGHT
		};
	}

	const toWorld = (point: Point): Point => ({
		x: (point.x - pan.x) / zoom,
		y: (point.y - pan.y) / zoom
	});

	const clampPoint = (point: Point): Point => ({
		x: Math.max(34, Math.min(WIDTH - 34, point.x)),
		y: Math.max(34, Math.min(HEIGHT - 34, point.y))
	});

	function nodeDown(event: PointerEvent, id: string) {
		event.stopPropagation();
		if (event.button !== 0) return;
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
		const start = toWorld(toScreen(event));
		drag = { id, start, node: positions[id] };
		dragged = { id, point: positions[id] };
		onselect(id);
	}

	function backgroundDown(event: PointerEvent) {
		if (event.button !== 0) return;
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
		panMoved = false;
		panning = { start: toScreen(event), pan: { ...pan } };
	}

	function pointerMove(event: PointerEvent) {
		if (drag) {
			const world = toWorld(toScreen(event));
			dragged = {
				id: drag.id,
				point: clampPoint({
					x: drag.node.x + world.x - drag.start.x,
					y: drag.node.y + world.y - drag.start.y
				})
			};
		} else if (panning) {
			const screen = toScreen(event);
			const dx = screen.x - panning.start.x;
			const dy = screen.y - panning.start.y;
			panMoved ||= Math.hypot(dx, dy) > 4;
			pan = { x: panning.pan.x + dx, y: panning.pan.y + dy };
		}
	}

	function pointerUp() {
		if (drag && dragged) onmove(drag.id, dragged.point);
		drag = null;
		dragged = null;
		panning = null;
	}

	function backgroundClick() {
		if (!panMoved) onselect(null);
		panMoved = false;
	}

	function wheel(event: WheelEvent) {
		event.preventDefault();
		const screen = toScreen(event);
		const world = toWorld(screen);
		const next = Math.min(2.5, Math.max(0.35, zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15)));
		pan = { x: screen.x - world.x * next, y: screen.y - world.y * next };
		zoom = next;
	}

	function zoomBy(factor: number) {
		const center = { x: WIDTH / 2, y: HEIGHT / 2 };
		const world = toWorld(center);
		const next = Math.min(2.5, Math.max(0.35, zoom * factor));
		pan = { x: center.x - world.x * next, y: center.y - world.y * next };
		zoom = next;
	}

	function reset() {
		zoom = 1;
		pan = { x: 0, y: 0 };
	}

	/** Arrow keys pan, +/- zoom and 0 resets, for a keyboard on the canvas. */
	function keyPan(event: KeyboardEvent) {
		const step = 40;
		if (event.key === 'ArrowLeft') pan = { ...pan, x: pan.x + step };
		else if (event.key === 'ArrowRight') pan = { ...pan, x: pan.x - step };
		else if (event.key === 'ArrowUp') pan = { ...pan, y: pan.y + step };
		else if (event.key === 'ArrowDown') pan = { ...pan, y: pan.y - step };
		else if (event.key === '+' || event.key === '=') zoomBy(1.2);
		else if (event.key === '-') zoomBy(1 / 1.2);
		else if (event.key === '0') reset();
		else return;
		event.preventDefault();
	}

	const short = (value: string, max = 22) =>
		value.length > max ? `${value.slice(0, max - 1)}…` : value;
	const initials = (entity: OsintEntity) =>
		entity.label
			.split(/[\s@._-]+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? '')
			.join('') || '?';
</script>

<div class="canvas">
	<div class="controls">
		<button
			type="button"
			onclick={() => zoomBy(1.2)}
			aria-label={m.osintZoomIn()}
			title={m.osintZoomIn()}
		>
			<IconZoomIn />
		</button>
		<button
			type="button"
			onclick={() => zoomBy(1 / 1.2)}
			aria-label={m.osintZoomOut()}
			title={m.osintZoomOut()}
		>
			<IconZoomOut />
		</button>
		<button
			type="button"
			onclick={reset}
			aria-label={m.osintZoomReset()}
			title={m.osintZoomReset()}
		>
			<IconMaximize />
		</button>
		<span class="zoom">{Math.round(zoom * 100)} %</span>
	</div>
	{#if entities.length === 0}
		<p class="empty">{m.osintGraphEmpty()}</p>
	{:else}
		<svg
			bind:this={svg}
			viewBox="0 0 {WIDTH} {HEIGHT}"
			role="img"
			aria-label={m.osintGraphLabel()}
			onpointermove={pointerMove}
			onpointerup={pointerUp}
			onpointercancel={pointerUp}
			onwheel={wheel}
		>
			<defs>
				<pattern id="osint-grid" width="24" height="24" patternUnits="userSpaceOnUse">
					<path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--line)" stroke-width="0.6" />
				</pattern>
			</defs>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the canvas pans by pointer and by arrow keys; nodes are focusable buttons) -->
			<rect
				width={WIDTH}
				height={HEIGHT}
				fill="url(#osint-grid)"
				role="application"
				tabindex="0"
				aria-label={m.osintGraphLabel()}
				onpointerdown={backgroundDown}
				onclick={backgroundClick}
				onkeydown={keyPan}
			/>
			<g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
				{#each placedEdges as { edge, a, b } (edge.id)}
					<line
						x1={a.x}
						y1={a.y}
						x2={b.x}
						y2={b.y}
						stroke={RELATION_COLORS[edge.relation]}
						stroke-width={1 + edge.confidence * 2.5}
						stroke-opacity="0.7"
					>
						<title>
							{entityById.get(edge.from)?.label ?? edge.from} –
							{relationLabel(edge.relation)} →
							{entityById.get(edge.to)?.label ?? edge.to} ({Math.round(edge.confidence * 100)} %)
						</title>
					</line>
				{/each}
				{#each placedEntities as { entity, point } (entity.id)}
					<g
						class={['node', selectedId === entity.id && 'selected']}
						transform={`translate(${point.x} ${point.y})`}
						role="button"
						tabindex="0"
						aria-label={`${entity.label} · ${entityTypeLabel(entity.type)}`}
						onpointerdown={(event) => nodeDown(event, entity.id)}
						onkeydown={(event) => {
							if (event.key === 'Enter' || event.key === ' ') {
								event.preventDefault();
								onselect(entity.id);
							}
						}}
					>
						<circle class="halo" r="27" fill={ENTITY_COLORS[entity.type]} fill-opacity="0.08" />
						<circle
							r="21"
							fill="var(--card)"
							stroke={ENTITY_COLORS[entity.type]}
							stroke-width={selectedId === entity.id ? 3.5 : 2}
						/>
						<text
							text-anchor="middle"
							dy="3.5"
							font-size="9"
							font-weight="800"
							fill={ENTITY_COLORS[entity.type]}
						>
							{initials(entity)}
						</text>
						{#if entity.admiralty}
							<g transform="translate(14 -14)">
								<circle
									r="8"
									fill={admiraltyColor(entity.admiralty)}
									stroke="var(--bg)"
									stroke-width="1.5"
								/>
								<text text-anchor="middle" dy="3" font-size="7.5" font-weight="800" fill="#04152b">
									{admiraltyCode(entity.admiralty)}
								</text>
							</g>
						{/if}
						<text class="name" text-anchor="middle" y="35" font-size="10" font-weight="700">
							{short(entity.label)}
						</text>
					</g>
				{/each}
			</g>
		</svg>
	{/if}
</div>

<style>
	.canvas {
		position: relative;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--bg-2);
	}
	svg {
		display: block;
		width: 100%;
		height: auto;
		touch-action: none;
		cursor: grab;
	}
	svg:active {
		cursor: grabbing;
	}
	.controls {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: color-mix(in srgb, var(--card) 85%, transparent);
		padding: 0.2rem;
	}
	.controls button {
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 999px;
		color: var(--muted);
	}
	.controls button:hover {
		color: var(--accent);
		background: var(--accent-soft);
	}
	.zoom {
		padding: 0 0.35rem;
		color: var(--muted);
		font-size: 0.65rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.empty {
		display: grid;
		place-items: center;
		min-height: 18rem;
		margin: 0;
		padding: 2rem;
		color: var(--muted);
		font-size: 0.85rem;
		text-align: center;
	}
	.node {
		cursor: pointer;
	}
	.node:focus-visible {
		outline: none;
	}
	.node:focus-visible .halo {
		stroke: var(--accent);
		stroke-width: 2;
	}
	.node text {
		pointer-events: none;
		fill: var(--ink);
	}
	.node .name {
		fill: var(--muted);
	}
	.node.selected .name {
		fill: var(--strong);
	}
</style>
