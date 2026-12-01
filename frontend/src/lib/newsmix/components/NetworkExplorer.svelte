<script lang="ts">
	/** Explore the citation network: positions come precomputed from the server;
	 * this component only filters, highlights and zooms. */
	import IconSearch from '~icons/lucide/search';
	import IconPlus from '~icons/lucide/plus';
	import IconMinus from '~icons/lucide/minus';
	import IconMaximize from '~icons/lucide/maximize-2';
	import IconX from '~icons/lucide/x';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { fold } from '#lib/newsmix/query.js';
	import { RELIABILITY_SCORES, scoreColor, score } from '#lib/newsmix/reliability.js';
	import ReliabilityBadge from './ReliabilityBadge.svelte';
	import type { NetworkEdge, NetworkNode } from '#lib/newsmix/types.js';

	let { nodes, edges }: { nodes: NetworkNode[]; edges: NetworkEdge[] } = $props();

	const SIZE = 1000;
	const locale = $derived(localeState.value);

	type Metric = 'influence' | 'cited' | 'citing' | 'posts';
	type ColorBy = 'region' | 'reliability';
	const METRICS = $derived<{ key: Metric; label: string }[]>([
		{ key: 'influence', label: m.nmNetInfluence() },
		{ key: 'cited', label: m.nmMetricCited() },
		{ key: 'citing', label: m.nmMetricCiting() },
		{ key: 'posts', label: m.nmPosts() }
	]);

	let metric = $state<Metric>('influence');
	let colorBy = $state<ColorBy>('region');
	let regionFilter = $state('');
	let ratedOnly = $state(false);
	let query = $state('');
	let focusId = $state<number | null>(null);
	let hoverId = $state<number | null>(null);
	let view = $state({ x: 0, y: 0, w: SIZE });

	const byId = $derived(new Map(nodes.map((node) => [node.id, node])));
	const focus = $derived(focusId == null ? null : (byId.get(focusId) ?? null));
	const active = $derived(hoverId ?? focusId);

	// The three biggest regions get a colour each; the rest share a neutral one.
	// Colour follows the region, never its rank in the current filter.
	const SLOTS = ['#257de0', '#f47230', '#00b894'];
	const OTHER = '#9aa3ad';
	const regions = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const node of nodes)
			if (node.region) counts.set(node.region, (counts.get(node.region) ?? 0) + 1);
		return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	});
	const regionColor = $derived(
		new Map(regions.slice(0, SLOTS.length).map(([region], index) => [region, SLOTS[index]]))
	);
	const fill = (node: NetworkNode) =>
		colorBy === 'region'
			? (regionColor.get(node.region ?? '') ?? OTHER)
			: node.reliability
				? scoreColor(score(node.reliability))
				: 'var(--color-base-100)';

	const max = $derived(Math.max(1, ...nodes.map((node) => node[metric])));
	const radius = (node: NetworkNode) => 5 + Math.sqrt(node[metric] / max) * 24;

	const shown = (node: NetworkNode) =>
		(!regionFilter || node.region === regionFilter) && (!ratedOnly || node.reliability != null);

	const neighbours = $derived.by(() => {
		const incoming = new Map<number, number>();
		const outgoing = new Map<number, number>();
		if (active == null) return { incoming, outgoing };
		for (const [from, to, weight] of edges) {
			if (to === active) incoming.set(from, weight);
			if (from === active) outgoing.set(to, weight);
		}
		return { incoming, outgoing };
	});

	const maxWeight = $derived(Math.max(1, ...edges.map((edge) => edge[2])));
	/** Slightly curved, so links in both directions stay apart. */
	function linkPath(from: NetworkNode, to: NetworkNode) {
		const mx = (from.x + to.x) / 2;
		const my = (from.y + to.y) / 2;
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		return `M${from.x} ${from.y}Q${mx - dy * 0.12} ${my + dx * 0.12} ${to.x} ${to.y}`;
	}
	const visibleLinks = $derived.by(() =>
		edges
			.map(([from, to, weight]) => ({ from: byId.get(from)!, to: byId.get(to)!, weight }))
			.filter(
				(link) =>
					link.from &&
					link.to &&
					shown(link.from) &&
					shown(link.to) &&
					(active == null || link.from.id === active || link.to.id === active)
			)
	);

	const labelled = $derived.by(() => {
		const ids = new Set(
			[...nodes]
				.filter(shown)
				.sort((a, b) => b[metric] - a[metric])
				.slice(0, 16)
				.map((node) => node.id)
		);
		if (active != null) {
			ids.add(active);
			for (const id of neighbours.incoming.keys()) ids.add(id);
			for (const id of neighbours.outgoing.keys()) ids.add(id);
		}
		return ids;
	});

	const matches = $derived.by(() => {
		const terms = fold(query).split(/\s+/).filter(Boolean);
		if (!terms.length) return [];
		return nodes
			.filter((node) => {
				const text = fold(`${node.name} ${node.username ?? ''}`);
				return terms.every((term) => text.includes(term));
			})
			.slice(0, 8);
	});

	function select(node: NetworkNode | null) {
		focusId = node?.id ?? null;
		query = '';
		if (node) {
			const w = Math.min(view.w, SIZE * 0.6);
			view = { x: node.x - w / 2, y: node.y - w / 2, w };
		}
	}

	function zoom(factor: number, cx = view.x + view.w / 2, cy = view.y + view.w / 2) {
		const w = Math.min(SIZE * 1.2, Math.max(SIZE * 0.15, view.w * factor));
		view = { x: cx - ((cx - view.x) / view.w) * w, y: cy - ((cy - view.y) / view.w) * w, w };
	}

	let svg = $state<SVGSVGElement>();
	let drag: { x: number; y: number; view: typeof view; moved: boolean } | null = null;
	const toCanvas = (event: { clientX: number; clientY: number }) => {
		const box = svg!.getBoundingClientRect();
		return {
			x: view.x + ((event.clientX - box.left) / box.width) * view.w,
			y: view.y + ((event.clientY - box.top) / box.height) * view.w
		};
	};
	function onWheel(event: WheelEvent) {
		if (!event.ctrlKey && !event.metaKey && Math.abs(event.deltaY) < 1) return;
		event.preventDefault();
		const point = toCanvas(event);
		zoom(event.deltaY > 0 ? 1.15 : 1 / 1.15, point.x, point.y);
	}
	// Mouse only: on touch screens the page must keep scrolling over the graph.
	function onPointerDown(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || event.button !== 0) return;
		drag = { x: event.clientX, y: event.clientY, view: { ...view }, moved: false };
	}
	function onPointerMove(event: PointerEvent) {
		if (!drag || !svg) return;
		const box = svg.getBoundingClientRect();
		const dx = ((event.clientX - drag.x) / box.width) * drag.view.w;
		const dy = ((event.clientY - drag.y) / box.height) * drag.view.w;
		if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
		view = { ...drag.view, x: drag.view.x - dx, y: drag.view.y - dy };
	}
	function onPointerUp() {
		setTimeout(() => (drag = null));
	}
	function onBackground() {
		if (!drag?.moved) focusId = null;
	}

	/** Channels linking to the same channels as `node` (Jaccard over link partners). */
	const similar = $derived.by(() => {
		if (!focus) return [];
		const partners = new Map<number, Set<number>>();
		for (const [from, to] of edges) {
			if (!partners.has(from)) partners.set(from, new Set());
			if (!partners.has(to)) partners.set(to, new Set());
			partners.get(from)!.add(to);
			partners.get(to)!.add(from);
		}
		const own = partners.get(focus.id);
		if (!own?.size) return [];
		return [...partners.entries()]
			.filter(([id]) => id !== focus.id && !own.has(id))
			.map(([id, set]) => {
				let shared = 0;
				for (const partner of set) if (own.has(partner)) shared++;
				return { node: byId.get(id)!, value: shared / (own.size + set.size - shared) };
			})
			.filter((entry) => entry.node && entry.value > 0)
			.sort((a, b) => b.value - a.value)
			.slice(0, 5);
	});

	const listOf = (map: Map<number, number>) =>
		[...map.entries()]
			.map(([id, weight]) => ({ node: byId.get(id)!, weight }))
			.filter((entry) => entry.node)
			.sort((a, b) => b.weight - a.weight)
			.slice(0, 6);

	const rankings = $derived(
		(['influence', 'cited', 'citing'] as const).map((key) => ({
			key,
			label: METRICS.find((entry) => entry.key === key)!.label,
			list: [...nodes].sort((a, b) => b[key] - a[key]).slice(0, 5)
		}))
	);
	const href = (node: NetworkNode) =>
		`/newsmix/channel/${node.username ? `@${node.username}` : node.id}`;
	const regionLabel = (region: string | null) =>
		region ? `${regionFlag(region) ?? ''} ${regionName(region, locale)}`.trim() : m.nmNetNoRegion();
</script>

<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
	<section class="tg-panel min-w-0 overflow-hidden" aria-label={m.nmNetworkTitle()}>
		<div class="flex flex-wrap items-center gap-2 border-b border-base-300/40 p-3">
			<div class="relative min-w-0 flex-1 basis-48">
				<label class="input w-full input-sm">
					<IconSearch class="size-4 opacity-60" aria-hidden="true" />
					<input
						type="search"
						bind:value={query}
						placeholder={m.nmNetSearch()}
						aria-label={m.nmNetSearch()}
						autocomplete="off"
					/>
				</label>
				{#if matches.length}
					<ul
						class="menu absolute inset-x-0 top-full z-10 mt-1 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg"
					>
						{#each matches as node (node.id)}
							<li>
								<button type="button" onclick={() => select(node)}>
									<span class="truncate">{node.name}</span>
									{#if node.username}<span class="text-xs opacity-60">@{node.username}</span>{/if}
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
			<select class="select w-auto select-sm" bind:value={metric} aria-label={m.nmNetSize()}>
				{#each METRICS as option (option.key)}
					<option value={option.key}>{m.nmNetSize()}: {option.label}</option>
				{/each}
			</select>
			<select class="select w-auto select-sm" bind:value={colorBy} aria-label={m.nmNetColor()}>
				<option value="region">{m.nmNetColor()}: {m.nmNetRegion()}</option>
				<option value="reliability">{m.nmNetColor()}: {m.nmReliability()}</option>
			</select>
			<select
				class="select w-auto select-sm"
				bind:value={regionFilter}
				aria-label={m.nmNetRegion()}
			>
				<option value="">{m.nmNetAllRegions()}</option>
				{#each regions as [region, count] (region)}
					<option value={region}>{regionLabel(region)} ({count})</option>
				{/each}
			</select>
			<label class="flex cursor-pointer items-center gap-1.5 text-xs">
				<input type="checkbox" class="checkbox checkbox-xs" bind:checked={ratedOnly} />
				{m.nmNetRatedOnly()}
			</label>
		</div>

		<div class="relative">
			<svg
				bind:this={svg}
				viewBox="{view.x} {view.y} {view.w} {view.w}"
				class="block aspect-square max-h-[78vh] w-full cursor-grab select-none"
				role="img"
				aria-label={m.nmNetworkText()}
				onwheel={onWheel}
				onpointerdown={onPointerDown}
				onpointermove={onPointerMove}
				onpointerup={onPointerUp}
				onpointerleave={onPointerUp}
			>
				<rect
					x={view.x}
					y={view.y}
					width={view.w}
					height={view.w}
					fill="transparent"
					onclick={onBackground}
					role="presentation"
				/>
				<g fill="none" stroke-linecap="round">
					{#each visibleLinks as link (`${link.from.id}-${link.to.id}`)}
						{@const direction = active == null ? 'idle' : link.to.id === active ? 'in' : 'out'}
						<path
							d={linkPath(link.from, link.to)}
							stroke={direction === 'in'
								? '#257de0'
								: direction === 'out'
									? '#f47230'
									: 'currentColor'}
							stroke-opacity={direction === 'idle' ? 0.06 + (link.weight / maxWeight) * 0.3 : 0.85}
							stroke-width={direction === 'idle'
								? 1 + (link.weight / maxWeight) * 2
								: 1.5 + (link.weight / maxWeight) * 4}
						/>
					{/each}
				</g>
				{#each nodes as node (node.id)}
					{@const visible = shown(node)}
					{@const dim =
						!visible ||
						(active != null &&
							node.id !== active &&
							!neighbours.incoming.has(node.id) &&
							!neighbours.outgoing.has(node.id))}
					<g
						class="node"
						role="button"
						tabindex={visible ? 0 : -1}
						aria-label="{node.name}, {METRICS.find((entry) => entry.key === metric)?.label} {full(
							node[metric],
							locale
						)}"
						opacity={dim ? 0.15 : 1}
						onclick={() => (focusId = focusId === node.id ? null : node.id)}
						onkeydown={(event) => {
							if (event.key === 'Enter' || event.key === ' ') {
								event.preventDefault();
								focusId = focusId === node.id ? null : node.id;
							}
						}}
						onpointerenter={() => (hoverId = node.id)}
						onpointerleave={() => (hoverId = null)}
					>
						<circle cx={node.x} cy={node.y} r={radius(node) + 6} fill="transparent" />
						<circle
							cx={node.x}
							cy={node.y}
							r={radius(node)}
							fill={fill(node)}
							stroke={node.id === focusId ? 'currentColor' : 'var(--color-base-100)'}
							stroke-width={node.id === focusId ? 3 : 2}
						/>
						{#if colorBy === 'reliability' && !node.reliability}
							<circle
								cx={node.x}
								cy={node.y}
								r={radius(node)}
								fill="none"
								stroke={OTHER}
								stroke-dasharray="3 3"
							/>
						{/if}
						<title>{node.name}: {full(node[metric], locale)}</title>
					</g>
				{/each}
				<g class="pointer-events-none" font-size={Math.max(11, view.w / 70)}>
					{#each nodes.filter((node) => labelled.has(node.id) && shown(node)) as node (node.id)}
						<text
							x={node.x}
							y={node.y + radius(node) + view.w / 60}
							text-anchor="middle"
							class="label"
							font-weight={node.id === active ? 800 : 600}>{node.name}</text
						>
					{/each}
				</g>
			</svg>
			<div class="absolute right-2 bottom-2 flex flex-col gap-1">
				<button
					type="button"
					class="btn btn-square btn-sm"
					onclick={() => zoom(1 / 1.4)}
					aria-label={m.nmNetZoomIn()}
				>
					<IconPlus class="size-4" aria-hidden="true" />
				</button>
				<button
					type="button"
					class="btn btn-square btn-sm"
					onclick={() => zoom(1.4)}
					aria-label={m.nmNetZoomOut()}
				>
					<IconMinus class="size-4" aria-hidden="true" />
				</button>
				<button
					type="button"
					class="btn btn-square btn-sm"
					onclick={() => (view = { x: 0, y: 0, w: SIZE })}
					aria-label={m.nmNetReset()}
				>
					<IconMaximize class="size-4" aria-hidden="true" />
				</button>
			</div>
		</div>

		<div
			class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-base-300/40 px-3 py-2 text-xs"
		>
			{#if colorBy === 'region'}
				{#each regions.slice(0, SLOTS.length) as [region] (region)}
					<span class="flex items-center gap-1.5">
						<span class="size-2.5 rounded-full" style:background={regionColor.get(region)}></span>
						{regionLabel(region)}
					</span>
				{/each}
				<span class="flex items-center gap-1.5">
					<span class="size-2.5 rounded-full" style:background={OTHER}></span>
					{m.nmNetOther()}
				</span>
			{:else}
				{#each RELIABILITY_SCORES as value (value)}
					<span class="flex items-center gap-1.5">
						<span class="size-2.5 rounded-full" style:background={scoreColor(value)}></span>
						{value}
					</span>
				{/each}
				<span class="flex items-center gap-1.5">
					<span class="size-2.5 rounded-full border border-dashed" style:border-color={OTHER}
					></span>
					{m.nmReliabilityUnrated()}
				</span>
			{/if}
			<span class="ml-auto flex items-center gap-3 opacity-80">
				<span class="flex items-center gap-1"
					><span class="h-0.5 w-4 bg-[#257de0]"></span>{m.nmNetIncoming()}</span
				>
				<span class="flex items-center gap-1"
					><span class="h-0.5 w-4 bg-[#f47230]"></span>{m.nmNetOutgoing()}</span
				>
			</span>
		</div>
	</section>

	<aside class="space-y-4" aria-live="polite">
		{#if focus}
			<section class="tg-panel p-4">
				<div class="flex items-start gap-2">
					<div class="min-w-0 flex-1">
						<h2 class="truncate text-lg font-bold">{focus.name}</h2>
						<p class="text-xs opacity-60">
							{#if focus.username}@{focus.username} ·
							{/if}{regionLabel(focus.region)}
						</p>
					</div>
					<button
						type="button"
						class="btn btn-square btn-ghost btn-sm"
						onclick={() => (focusId = null)}
						aria-label={m.nmNetClear()}
					>
						<IconX class="size-4" aria-hidden="true" />
					</button>
				</div>
				<dl class="mt-3 grid grid-cols-2 gap-2 text-xs">
					{#each METRICS as option (option.key)}
						<div class="rounded-lg bg-base-200 p-2">
							<dt class="opacity-60">{option.label}</dt>
							<dd class="font-bold">{full(focus[option.key], locale)}</dd>
						</div>
					{/each}
				</dl>
				<div class="mt-3">
					<ReliabilityBadge
						value={focus.reliability}
						corroborated={focus.corroborated}
						original={focus.original}
					/>
					{#if focus.subscribers != null}
						<p class="mt-2 text-xs opacity-70">
							{m.nmSubscribers()}: {full(focus.subscribers, locale)}
						</p>
					{/if}
				</div>
				{#each [{ title: m.nmNetIncoming(), list: listOf(neighbours.incoming) }, { title: m.nmNetOutgoing(), list: listOf(neighbours.outgoing) }] as group (group.title)}
					<h3 class="mt-4 text-xs font-bold tracking-wide uppercase opacity-60">{group.title}</h3>
					{#if group.list.length}
						<ul class="mt-1 space-y-0.5 text-sm">
							{#each group.list as entry (entry.node.id)}
								<li>
									<button
										type="button"
										class="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-base-200"
										onclick={() => select(entry.node)}
									>
										<span class="min-w-0 flex-1 truncate">{entry.node.name}</span>
										<span class="text-xs tabular-nums opacity-60">{full(entry.weight, locale)}</span
										>
									</button>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="mt-1 text-xs opacity-60">{m.nmNetNone()}</p>
					{/if}
				{/each}
				{#if similar.length}
					<h3 class="mt-4 text-xs font-bold tracking-wide uppercase opacity-60">
						{m.nmNetSimilar()}
					</h3>
					<ul class="mt-1 space-y-0.5 text-sm">
						{#each similar as entry (entry.node.id)}
							<li>
								<button
									type="button"
									class="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-base-200"
									onclick={() => select(entry.node)}
								>
									<span class="min-w-0 flex-1 truncate">{entry.node.name}</span>
									<span class="text-xs tabular-nums opacity-60"
										>{Math.round(entry.value * 100)}%</span
									>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
				<a href={href(focus)} class="btn mt-4 w-full btn-primary btn-sm">
					{m.nmNetOpenChannel()}
					<IconArrowRight class="size-4" aria-hidden="true" />
				</a>
			</section>
		{:else}
			<section class="tg-panel p-4">
				<p class="text-sm opacity-70">{m.nmNetHint()}</p>
			</section>
			{#each rankings as ranking (ranking.key)}
				<section class="tg-panel p-4">
					<h2 class="text-sm font-bold">{ranking.label}</h2>
					<ol class="mt-2 space-y-0.5 text-sm">
						{#each ranking.list as node, index (node.id)}
							<li>
								<button
									type="button"
									class="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-base-200"
									onclick={() => select(node)}
								>
									<span class="w-4 text-xs opacity-50">{index + 1}</span>
									<span class="min-w-0 flex-1 truncate">{node.name}</span>
									<span class="text-xs tabular-nums opacity-60"
										>{full(node[ranking.key], locale)}</span
									>
								</button>
							</li>
						{/each}
					</ol>
				</section>
			{/each}
		{/if}
	</aside>
</div>

<details class="tg-panel mt-4 p-4">
	<summary class="cursor-pointer text-sm font-semibold">{m.nmNetTable()}</summary>
	<div class="mt-3 overflow-x-auto">
		<table class="table table-xs">
			<thead>
				<tr>
					<th>{m.statsChannel()}</th>
					<th>{m.nmNetRegion()}</th>
					{#each METRICS as option (option.key)}<th class="text-right">{option.label}</th>{/each}
					<th class="text-right">{m.nmReliability()}</th>
				</tr>
			</thead>
			<tbody>
				{#each [...nodes].sort((a, b) => b.influence - a.influence) as node (node.id)}
					<tr>
						<td><a class="link" href={href(node)}>{node.name}</a></td>
						<td>{regionLabel(node.region)}</td>
						{#each METRICS as option (option.key)}<td class="text-right tabular-nums"
								>{full(node[option.key], locale)}</td
							>{/each}
						<td class="text-right">{node.reliability ?? '–'}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</details>

<style>
	.node {
		cursor: pointer;
		outline: none;
		transition: opacity 150ms ease;
	}
	.node:focus-visible circle:nth-child(2) {
		stroke: currentColor;
		stroke-width: 3;
	}
	.label {
		fill: currentColor;
		paint-order: stroke;
		stroke: var(--color-base-100);
		stroke-width: 3px;
	}
	@media (prefers-reduced-motion: reduce) {
		.node {
			transition: none;
		}
	}
</style>
