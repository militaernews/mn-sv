<script lang="ts">
	/** The investigation graph: entities as nodes, relations as edges.
	 *
	 * A plain SVG with its own pan, zoom and node dragging - no graph library.
	 * Positions come from a deterministic layout until the analyst moves a
	 * node; their positions are stored in the case and win from then on.
	 *
	 * Positions live in a fixed world and are spread over whatever space there is, while
	 * nodes and texts keep their size: the same case is readable on a phone. */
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
	import IconLink from '~icons/lucide/link-2';

	let {
		entities,
		edges,
		stored = {},
		selectedId = null,
		path = [],
		still = false,
		onselect,
		onmove,
		onconnect
	}: {
		entities: OsintEntity[];
		edges: OsintEdge[];
		stored?: Record<string, Point>;
		selectedId?: string | null;
		/** Entity ids of a proof chain: it is drawn on top, the rest steps back. */
		path?: string[];
		/** Only a picture: no controls, nothing to drag. */
		still?: boolean;
		onselect?: (id: string | null) => void;
		onmove?: (id: string, point: Point) => void;
		onconnect?: (from: string, to: string) => void;
	} = $props();

	/** The world the positions are stored in. */
	const WORLD = { width: 960, height: 620 };

	let boxWidth = $state(0);
	const width = $derived(boxWidth || WORLD.width);
	const narrow = $derived(width < 460);
	const height = $derived(
		narrow ? (still ? 300 : 400) : Math.min(620, Math.max(still ? 300 : 400, width * 0.62))
	);
	/** Room for a label at the edge. */
	const inset = $derived(narrow ? 34 : 24);
	const scale = $derived({
		x: (width - 2 * inset) / WORLD.width,
		y: (height - 2 * inset) / WORLD.height
	});

	let zoom = $state(1);
	let pan = $state<Point>({ x: 0, y: 0 });
	const project = (point: Point): Point => ({
		x: pan.x + (inset + point.x * scale.x) * zoom,
		y: pan.y + (inset + point.y * scale.y) * zoom
	});
	const locate = (screen: Point): Point => ({
		x: ((screen.x - pan.x) / zoom - inset) / scale.x,
		y: ((screen.y - pan.y) / zoom - inset) / scale.y
	});

	/** The node under the finger, until it is let go. */
	let dragged = $state<{ id: string; point: Point } | null>(null);
	const layout = $derived(layoutPositions(entities, edges, WORLD));
	const positions = $derived<Record<string, Point>>({
		...layout,
		...stored,
		...(dragged ? { [dragged.id]: dragged.point } : {})
	});
	const entityById = $derived(new Map(entities.map((entity) => [entity.id, entity])));
	/** A name goes to the side of its node where fewer lines leave. */
	function linesBelow(id: string): boolean {
		let below = 0;
		for (const { from, to } of edges) {
			if (from !== id && to !== id) continue;
			const other = positions[from === id ? to : from];
			if (other) below += Math.sign(other.y - positions[id].y);
		}
		return below > 0;
	}
	const placedEntities = $derived(
		entities
			.filter((entity) => positions[entity.id])
			.map((entity) => ({
				entity,
				at: project(positions[entity.id]),
				above: linesBelow(entity.id)
			}))
	);
	const onPath = $derived(new Set(path));
	const pathSteps = $derived(
		new Set(path.slice(1).flatMap((id, i) => [`${path[i]}>${id}`, `${id}>${path[i]}`]))
	);
	const placedEdges = $derived(
		edges
			.filter((edge) => positions[edge.from] && positions[edge.to])
			.map((edge) => {
				const a = project(positions[edge.from]);
				const b = project(positions[edge.to]);
				const proves = pathSteps.has(`${edge.from}>${edge.to}`);
				const near = edge.from === selectedId || edge.to === selectedId;
				return { edge, a, b, proves, named: path.length ? proves : near };
			})
	);
	const pathLine = $derived(
		path
			.filter((id) => positions[id])
			.map((id, i) => {
				const at = project(positions[id]);
				return `${i ? 'L' : 'M'}${at.x} ${at.y}`;
			})
			.join('')
	);

	let svg = $state<SVGSVGElement>();
	let drag = $state<{ id: string; start: Point; node: Point } | null>(null);
	let panning = $state<{ start: Point; pan: Point } | null>(null);
	/** Set while a pointer moved the canvas, so the click at the end of a pan
	 *  does not clear the selection as if it were a plain background click. */
	let panMoved = false;

	/** Connecting by tapping two entities, for fingers as well as for the keyboard. */
	let linking = $state(false);
	let linkFrom = $state<string | null>(null);

	function choose(id: string) {
		if (linking && linkFrom && linkFrom !== id) {
			onconnect?.(linkFrom, id);
			linking = false;
			linkFrom = null;
			return;
		}
		if (linking) linkFrom = id;
		onselect?.(id);
	}
	function toggleLinking() {
		linking = !linking;
		linkFrom = null;
	}

	function toScreen(event: PointerEvent | WheelEvent): Point {
		const rect = svg!.getBoundingClientRect();
		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	const clampPoint = (point: Point): Point => ({
		x: Math.max(0, Math.min(WORLD.width, point.x)),
		y: Math.max(0, Math.min(WORLD.height, point.y))
	});

	function nodeDown(event: PointerEvent, id: string) {
		event.stopPropagation();
		if (event.button !== 0) return;
		if (!linking) {
			(event.currentTarget as Element).setPointerCapture(event.pointerId);
			drag = { id, start: toScreen(event), node: positions[id] };
		}
		choose(id);
	}

	function backgroundDown(event: PointerEvent) {
		if (event.button !== 0) return;
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
		panMoved = false;
		panning = { start: toScreen(event), pan: { ...pan } };
	}

	function pointerMove(event: PointerEvent) {
		const at = toScreen(event);
		if (drag) {
			const [dx, dy] = [at.x - drag.start.x, at.y - drag.start.y];
			// A click is not a move: the place is only stored once the node really went somewhere.
			if (!dragged && Math.hypot(dx, dy) < 4) return;
			dragged = {
				id: drag.id,
				point: clampPoint({
					x: drag.node.x + dx / (scale.x * zoom),
					y: drag.node.y + dy / (scale.y * zoom)
				})
			};
		} else if (panning) {
			const [dx, dy] = [at.x - panning.start.x, at.y - panning.start.y];
			panMoved ||= Math.hypot(dx, dy) > 4;
			pan = { x: panning.pan.x + dx, y: panning.pan.y + dy };
		}
	}

	function pointerUp() {
		if (dragged) onmove?.(dragged.id, dragged.point);
		drag = null;
		dragged = null;
		panning = null;
	}

	function backgroundClick() {
		if (!panMoved) onselect?.(null);
		panMoved = false;
	}

	function zoomAt(screen: Point, factor: number) {
		const world = locate(screen);
		zoom = Math.min(3, Math.max(0.5, zoom * factor));
		const moved = project(world);
		pan = { x: pan.x + screen.x - moved.x, y: pan.y + screen.y - moved.y };
	}
	const zoomBy = (factor: number) => zoomAt({ x: width / 2, y: height / 2 }, factor);

	/** The wheel alone scrolls the page; with Ctrl or a pinch on the touchpad it zooms. */
	function wheel(event: WheelEvent) {
		if (still || !(event.ctrlKey || event.metaKey)) return;
		event.preventDefault();
		zoomAt(toScreen(event), event.deltaY < 0 ? 1.15 : 1 / 1.15);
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

	const percent = (value: number) => `${Math.round(value * 100)} %`;
	const short = (value: string) => {
		const max = narrow ? 12 : 24;
		return value.length > max ? `${value.slice(0, max - 1)}…` : value;
	};
	const initials = (entity: OsintEntity) =>
		entity.label
			.split(/[\s@._-]+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? '')
			.join('') || '?';
</script>

{#snippet drawing()}
	{#each placedEdges as { edge, a, b, proves } (edge.id)}
		<g
			class={[
				'edge transition-opacity duration-200',
				path.length > 0 && !proves && 'faint opacity-30'
			]}
		>
			<line
				x1={a.x}
				y1={a.y}
				x2={b.x}
				y2={b.y}
				stroke={RELATION_COLORS[edge.relation]}
				stroke-width={1 + edge.confidence * 2.5}
				stroke-opacity="0.7"
			>
				<title
					>{entityById.get(edge.from)?.label} – {relationLabel(edge.relation)} → {entityById.get(
						edge.to
					)?.label} ({percent(edge.confidence)})</title
				>
			</line>
		</g>
	{/each}
	{#if pathLine}
		<path
			class="proof pointer-events-none fill-none stroke-accent [stroke-width:4] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:2_12] motion-safe:animate-[walk_900ms_linear_infinite]"
			d={pathLine}
		/>
	{/if}
	{#each placedEdges as { edge, a, b, named } (edge.id)}
		{#if named}
			<text
				class="relation pointer-events-none fill-ink text-[12px] font-semibold [stroke:var(--bg-2)] [stroke-width:4] [stroke-linejoin:round] [paint-order:stroke]"
				x={(a.x + b.x) / 2}
				y={(a.y + b.y) / 2 + 4}
				text-anchor="middle"
			>
				{narrow ? '' : `${relationLabel(edge.relation)} · `}{percent(edge.confidence)}
			</text>
		{/if}
	{/each}
	{#each placedEntities as { entity, at, above } (entity.id)}
		<g
			class={[
				'node group transition-opacity duration-200 focus-visible:outline-none',
				!still && 'cursor-pointer touch-none',
				selectedId === entity.id && 'selected',
				linkFrom === entity.id && 'source',
				path.length > 0 && !onPath.has(entity.id) && 'faint opacity-30'
			]}
			transform={`translate(${at.x} ${at.y})`}
			role={still ? undefined : 'button'}
			tabindex={still ? undefined : 0}
			aria-label={still ? undefined : `${entity.label} · ${entityTypeLabel(entity.type)}`}
			aria-pressed={still ? undefined : selectedId === entity.id}
			onpointerdown={still ? undefined : (event) => nodeDown(event, entity.id)}
			onkeydown={still
				? undefined
				: (event) => {
						if (event.key !== 'Enter' && event.key !== ' ') return;
						event.preventDefault();
						choose(entity.id);
					}}
		>
			<g class="body motion-safe:animate-[appear_220ms_ease-out]">
				<circle
					class={[
						'halo group-focus-visible:stroke-accent group-focus-visible:[stroke-width:3]',
						linkFrom === entity.id && 'fill-accent [fill-opacity:0.35]'
					]}
					r="27"
					fill={ENTITY_COLORS[entity.type]}
					fill-opacity="0.1"
				/>
				<circle
					r="20"
					fill="var(--card)"
					stroke={ENTITY_COLORS[entity.type]}
					stroke-width={selectedId === entity.id ? 4 : 2}
				/>
				<text
					class="pointer-events-none fill-ink"
					text-anchor="middle"
					dy="4"
					font-size="11"
					font-weight="800">{initials(entity)}</text
				>
				{#if entity.admiralty}
					<g transform="translate(16 -15)">
						<circle
							r="10"
							fill={admiraltyColor(entity.admiralty)}
							stroke="var(--bg-2)"
							stroke-width="1.5"
						/>
						<text
							class="code pointer-events-none fill-[#04152b]"
							text-anchor="middle"
							dy="3.5"
							font-size="10"
							font-weight="800">{admiraltyCode(entity.admiralty)}</text
						>
					</g>
				{/if}
				<text
					class="name pointer-events-none fill-strong [stroke:var(--bg-2)] [stroke-width:4] [stroke-linejoin:round] [paint-order:stroke]"
					text-anchor="middle"
					y={above ? -32 : 38}
					font-size="12"
					font-weight="700">{short(entity.label)}</text
				>
			</g>
		</g>
	{/each}
{/snippet}

<svelte:window
	onkeydown={(event) => {
		if (linking && event.key === 'Escape') toggleLinking();
	}}
/>

<div
	class={[
		'canvas relative overflow-hidden rounded-2xl border bg-page-2',
		linking ? 'linking border-accent' : 'border-line'
	]}
	bind:clientWidth={boxWidth}
>
	{#if still}
		<svg
			{width}
			{height}
			viewBox="0 0 {width} {height}"
			class="block max-w-full"
			role="img"
			aria-label={m.osintGraphLabel()}
		>
			{@render drawing()}
		</svg>
	{:else if entities.length === 0}
		<p class="empty m-0 grid min-h-72 place-items-center p-8 text-center text-[0.9rem] text-muted">
			{m.osintGraphEmpty()}
		</p>
	{:else}
		<div
			class="controls flex items-center gap-[0.15rem] border-b border-line bg-card px-[0.4rem] py-1"
		>
			<p
				class="guide m-0 min-w-0 flex-1 px-2 text-[0.85rem] leading-[1.25] font-bold text-strong"
				role="status"
			>
				{#if linking}{linkFrom ? m.osintConnectSecond() : m.osintConnectFirst()}{/if}
			</p>
			{#if onconnect && entities.length > 1}
				<button
					type="button"
					class="wide inline-flex h-9 min-w-9 items-center justify-center gap-[0.35rem] rounded-full px-3 text-[0.8rem] font-bold text-muted transition-[color,background-color] duration-150 hover:bg-accent-soft hover:text-accent aria-pressed:bg-accent aria-pressed:text-accent-ink [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11"
					aria-pressed={linking}
					onclick={toggleLinking}
				>
					<IconLink aria-hidden="true" />
					{m.osintConnect()}
				</button>
			{/if}
			<button
				type="button"
				class="inline-flex h-9 min-w-9 items-center justify-center gap-[0.35rem] rounded-full text-[0.8rem] font-bold text-muted transition-[color,background-color] duration-150 hover:bg-accent-soft hover:text-accent aria-pressed:bg-accent aria-pressed:text-accent-ink [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11"
				onclick={() => zoomBy(1.25)}
				aria-label={m.osintZoomIn()}
				title={m.osintZoomIn()}
			>
				<IconZoomIn />
			</button>
			<button
				type="button"
				class="inline-flex h-9 min-w-9 items-center justify-center gap-[0.35rem] rounded-full text-[0.8rem] font-bold text-muted transition-[color,background-color] duration-150 hover:bg-accent-soft hover:text-accent aria-pressed:bg-accent aria-pressed:text-accent-ink [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11"
				onclick={() => zoomBy(1 / 1.25)}
				aria-label={m.osintZoomOut()}
				title={m.osintZoomOut()}
			>
				<IconZoomOut />
			</button>
			<button
				type="button"
				class="inline-flex h-9 min-w-9 items-center justify-center gap-[0.35rem] rounded-full text-[0.8rem] font-bold text-muted transition-[color,background-color] duration-150 hover:bg-accent-soft hover:text-accent aria-pressed:bg-accent aria-pressed:text-accent-ink [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:min-w-11"
				onclick={reset}
				aria-label={m.osintZoomReset()}
				title={m.osintZoomReset()}
			>
				<IconMaximize />
			</button>
		</div>
		<svg
			bind:this={svg}
			{width}
			{height}
			viewBox="0 0 {width} {height}"
			class={[
				'block max-w-full cursor-grab active:cursor-grabbing',
				zoom > 1 ? 'free touch-none' : 'touch-pan-y'
			]}
			role="group"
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
				{width}
				{height}
				fill="url(#osint-grid)"
				role="application"
				tabindex="0"
				aria-label={m.osintGraphLabel()}
				onpointerdown={backgroundDown}
				onclick={backgroundClick}
				onkeydown={keyPan}
			/>
			{@render drawing()}
		</svg>
	{/if}
</div>

<style>
	@keyframes -global-appear {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}
	@keyframes -global-walk {
		to {
			stroke-dashoffset: -14;
		}
	}
</style>
