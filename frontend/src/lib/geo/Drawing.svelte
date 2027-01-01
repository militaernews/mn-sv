<script lang="ts">
	/**
	 * The drawing on top of the map. It sits inside the map's own element, so wheel, pinch and
	 * drag still move the map; only what is grabbed here is kept from it.
	 */
	import { canvasMeasure, loadPictureFonts } from '#lib/pictureText.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { LEAST, moved, newItem, rimOf, type Item } from './board.js';
	import MarkShapes from './MarkShapes.svelte';
	import { maps } from './maps.svelte.js';
	import { distance, type LngLat } from './measure.js';
	import { circlePath, drawItems, inkOn, polyline, type Dot, type Drawn } from './scene.js';
	import { stage } from './stage.svelte.js';
	import { ICONS } from './symbols.js';

	type Part = 'item' | 'label' | 'rim' | { corner: number } | { middle: number };

	let svg = $state<SVGSVGElement>();
	/** The item in hand; it goes into the history once, when it is let go. */
	let held = $state.raw<Item | null>(null);
	let grip: { id: number; part: Part; from: Dot; item: Item; offset: Dot; moved: boolean } | null =
		null;
	let hovered = $state('');
	/** Text can only be measured once its font is there. */
	let fonts = $state(false);

	$effect(() => {
		loadPictureFonts().then(() => (fonts = true));
	});
	$effect(() => {
		const holder = stage.map?.getCanvasContainer();
		if (holder && svg) holder.append(svg);
	});

	const k = $derived(stage.scale);
	const style = $derived({
		project: stage.project,
		icons: ICONS,
		measure: fonts ? canvasMeasure : undefined,
		locale: localeState.value,
		k,
		working: !stage.crop,
		within: stage.crop ?? stage.free
	});
	const items = $derived(
		held ? maps.doc.items.map((item) => (item.id === held!.id ? held! : item)) : maps.doc.items
	);
	const drawn = $derived(stage.map ? drawItems(items, style) : []);
	const active = $derived(drawn.find(({ item }) => item.id === stage.selected));
	const idle = $derived(stage.tool === 'select' && !stage.asking);

	/** The unfinished line with a last piece to the pointer, and its length. */
	const draft = $derived.by(() => {
		const { tool, draft, pointer } = stage;
		if (!draft.length || tool === 'select' || tool === 'point' || tool === 'circle') return null;
		const points = pointer ? [...draft, pointer] : draft;
		const kind = points.length < LEAST[tool] || (tool === 'arrow' && !pointer) ? 'line' : tool;
		if (points.length < 2) return { marks: [], corners: draft };
		const item = newItem(kind, points, { id: 'draft', colour: stage.look.colour, size: true });
		return { marks: drawItems([item], style)[0]?.marks ?? [], corners: draft };
	});

	const middles = (item: Item): LngLat[] => {
		const next = item.kind === 'area' ? item.points.length : item.points.length - 1;
		return Array.from({ length: next }, (_, i) => {
			const [a, b] = [item.points[i], item.points[(i + 1) % item.points.length]];
			return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
		});
	};

	const dotOf = (event: PointerEvent): Dot => {
		const { left, top } = svg!.getBoundingClientRect();
		return [event.clientX - left, event.clientY - top];
	};
	const placeOf = ([x, y]: Dot): LngLat => {
		const { lng, lat } = stage.map!.unproject([x, y]);
		return [lng, lat];
	};

	function grab(event: PointerEvent, entry: Drawn, part: Part) {
		if (!idle || event.button !== 0 || !event.isPrimary) return;
		const { item } = entry;
		const own = item.id === stage.selected;
		// A finger moves the map, and so does the mouse on lines and areas, until they are chosen.
		if (part === 'item' && !own && (event.pointerType !== 'mouse' || item.kind !== 'point')) return;
		if (part === 'label' && !own && event.pointerType !== 'mouse') return;
		const from = dotOf(event);
		const { anchor, plate } = entry;
		const offset: Dot =
			part === 'label' && plate
				? [plate.x + plate.w / 2 - anchor[0], plate.y + plate.h / 2 - anchor[1]]
				: [from[0] - anchor[0], from[1] - anchor[1]];
		grip = { id: event.pointerId, part, from, item, offset, moved: false };
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
	}

	/**
	 * Mouse and touch events that start on something in hand must not reach the map. This and the
	 * clicks below use Svelte's `…capture` attributes: those listen right here, while the plain
	 * ones run at the root of the page, long after the map around the drawing has reacted.
	 */
	const keep = (event: Event) => {
		if (grip) event.stopPropagation();
	};

	function drag(event: PointerEvent) {
		if (!grip || event.pointerId !== grip.id) return;
		const at = dotOf(event);
		const { part, from, item, offset } = grip;
		const way: Dot = [at[0] - from[0], at[1] - from[1]];
		if (!grip.moved && Math.hypot(...way) < 4) return;
		grip.moved = true;
		if (part === 'label')
			held = { ...item, label: [(offset[0] + way[0]) / k, (offset[1] + way[1]) / k] };
		else if (part === 'rim')
			held = { ...item, radius: Math.max(1, distance(item.points[0], placeOf(at))) };
		else if (part === 'item') {
			if (item.kind === 'point' || item.kind === 'circle') {
				const start = stage.project(item.points[0]);
				if (start) held = { ...item, points: [placeOf([start[0] + way[0], start[1] + way[1]])] };
			} else {
				const [a, b] = [placeOf(from), placeOf(at)];
				held = moved(item, b[0] - a[0], b[1] - a[1]);
			}
		} else if ('corner' in part)
			held = { ...item, points: item.points.map((p, i) => (i === part.corner ? placeOf(at) : p)) };
		else held = { ...item, points: item.points.toSpliced(part.middle + 1, 0, placeOf(at)) };
	}

	function drop(event: PointerEvent, entry: Drawn) {
		if (!grip || event.pointerId !== grip.id) return;
		if (grip.moved && held) {
			const { points, radius, label } = held;
			// Metres are plenty for a radius of kilometres.
			stage.edit(held.id, { points, label, radius: Number(radius.toPrecision(3)) });
		} else choose(entry);
		grip = null;
		held = null;
	}

	function choose({ item }: Drawn) {
		stage.info = null;
		stage.selected = item.id;
	}

	function removeCorner(item: Item, corner: number) {
		if (item.points.length > LEAST[item.kind])
			stage.edit(item.id, { points: item.points.filter((_, i) => i !== corner) });
	}

	const click = (event: MouseEvent, entry: Drawn) => {
		if (!idle) return;
		event.stopPropagation();
		choose(entry);
	};
</script>

<!-- The list of points in the panel offers the same to keyboards and screen readers. -->
<svg
	bind:this={svg}
	class={[
		'drawing',
		'pointer-events-none absolute inset-0 h-full w-full overflow-hidden select-none',
		idle && 'idle'
	]}
	aria-hidden="true"
>
	<MarkShapes marks={stage.guide} />
	{#each drawn as entry (entry.item.id)}
		{const { item } = $derived(entry)}
		{const own = $derived(item.id === stage.selected)}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<g
			class={['item', item.done && !stage.crop && 'done opacity-60']}
			onmousedowncapture={keep}
			ontouchstartcapture={keep}
			ontouchmovecapture={keep}
			onclickcapture={(event) => click(event, entry)}
			ondblclickcapture={(event) => {
				if (!idle) return;
				event.stopPropagation();
				// The label goes back to where it finds room by itself.
				if ((event.target as Element).matches('rect')) stage.edit(item.id, { label: null });
			}}
			onpointermove={drag}
			onpointerup={(event) => drop(event, entry)}
			onpointercancel={() => ((grip = null), (held = null))}
			onpointerenter={() => (hovered = item.id)}
			onpointerleave={() => (hovered = '')}
		>
			{#if (own || hovered === item.id) && !stage.crop}
				<path
					class={[
						'glow',
						'fill-none stroke-white [stroke-linejoin:round]',
						entry.thin ? '[stroke-width:13] opacity-40' : '[stroke-width:7] opacity-55'
					]}
					d={entry.hit}
				/>
			{/if}
			<MarkShapes marks={entry.marks} />
			<path
				class={[
					'hit',
					'touch-none',
					entry.thin
						? 'fill-none stroke-transparent [stroke-width:22]'
						: 'fill-transparent stroke-none',
					own && 'own',
					item.kind,
					idle && 'active:cursor-grabbing',
					idle && (entry.thin ? '[pointer-events:stroke]' : 'pointer-events-auto'),
					idle && (own || item.kind === 'point' ? 'cursor-grab' : 'cursor-pointer')
				]}
				d={entry.hit}
				onpointerdown={(event) => grab(event, entry, 'item')}
			/>
			{#if entry.plate}
				{const { x, y, w, h } = $derived(entry.plate)}
				<rect
					class={[
						'hit',
						'point',
						'touch-none fill-transparent stroke-none',
						own && 'own',
						idle && 'pointer-events-auto cursor-grab active:cursor-grabbing'
					]}
					{x}
					{y}
					width={w}
					height={h}
					onpointerdown={(event) => grab(event, entry, 'label')}
				/>
			{/if}
		</g>
	{/each}

	{#if active && idle && !stage.crop}
		{const { item } = $derived(active)}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<g
			onmousedowncapture={keep}
			ontouchstartcapture={keep}
			ontouchmovecapture={keep}
			onclickcapture={(event) => event.stopPropagation()}
			ondblclickcapture={(event) => {
				event.stopPropagation();
				const { corner } = (event.target as SVGElement).dataset;
				if (corner) removeCorner(item, Number(corner));
			}}
			onpointermove={drag}
			onpointerup={(event) => drop(event, active)}
			onpointercancel={() => ((grip = null), (held = null))}
		>
			{#if item.kind === 'circle'}
				{const rim = $derived(stage.project(rimOf(item)))}
				{#if rim}
					<circle
						class="corner fill-white stroke-[#0a1628] [stroke-width:2]"
						cx={rim[0]}
						cy={rim[1]}
						r="8"
					/>
					<circle
						class="reach sideways touch-none fill-transparent stroke-none pointer-events-auto cursor-ew-resize"
						cx={rim[0]}
						cy={rim[1]}
						r="20"
						onpointerdown={(event) => grab(event, active, 'rim')}
					/>
				{/if}
			{:else if item.kind !== 'point'}
				{#each middles(item) as place, i (i)}
					{const dot = $derived(stage.project(place))}
					{#if dot}
						<circle
							class="corner middle fill-white stroke-[#0a1628] [stroke-width:2] opacity-65"
							cx={dot[0]}
							cy={dot[1]}
							r="5"
						/>
						<circle
							class="reach touch-none fill-transparent stroke-none pointer-events-auto cursor-move"
							cx={dot[0]}
							cy={dot[1]}
							r="14"
							onpointerdown={(event) => grab(event, active, { middle: i })}
						/>
					{/if}
				{/each}
				{#each item.points as place, i (i)}
					{const dot = $derived(stage.project(place))}
					{#if dot}
						<circle
							class="corner fill-white stroke-[#0a1628] [stroke-width:2]"
							cx={dot[0]}
							cy={dot[1]}
							r="7"
						/>
						<circle
							class="reach touch-none fill-transparent stroke-none pointer-events-auto cursor-move"
							data-corner={i}
							cx={dot[0]}
							cy={dot[1]}
							r="18"
							onpointerdown={(event) => grab(event, active, { corner: i })}
						/>
					{/if}
				{/each}
			{/if}
		</g>
	{/if}

	{#if draft}
		<MarkShapes marks={draft.marks} />
		{#each draft.corners as place, i (i)}
			{const dot = $derived(stage.project(place))}
			{#if dot}<circle
					class="corner fill-white stroke-[#0a1628] [stroke-width:2]"
					cx={dot[0]}
					cy={dot[1]}
					r="6"
				/>{/if}
		{/each}
	{/if}

	{#each stage.hints as hint, i (hint.id)}
		{const dot = $derived(stage.project(hint.at))}
		{#if dot}
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<g
				class="hint cursor-pointer pointer-events-auto"
				transform="translate({dot[0]} {dot[1]})"
				onclickcapture={(event) => {
					if (stage.asking) return;
					event.stopPropagation();
					stage.info = { at: hint.at, title: hint.name, lines: hint.lines ?? [], href: hint.href };
				}}
			>
				<path
					class="[stroke-width:2]"
					d={circlePath(0, 0, 11)}
					fill={hint.colour ?? '#ffffff'}
					stroke={hint.colour ? '#ffffff' : '#0a1628'}
				/>
				<text
					class="font-bold text-[11px] leading-normal [.hint_&]:[font-family:var(--font-body,sans-serif)] [text-anchor:middle]"
					y="4"
					fill={inkOn(hint.colour ?? '#ffffff')}>{i + 1}</text
				>
			</g>
		{/if}
	{/each}

	{#if stage.info}
		{const dot = $derived(stage.project(stage.info.at))}
		{#if dot}<path
				class="pin fill-none stroke-white [stroke-width:3] [stroke-dasharray:5_4]"
				d={polyline([dot, dot]) + circlePath(dot[0], dot[1], 13)}
			/>{/if}
	{/if}
</svg>
