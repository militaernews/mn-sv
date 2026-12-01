<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	/** Bubble network: bubble size follows the selected metric, links are citations. */
	interface Node {
		channelId: number;
		channelName: string;
		displayName: string | null;
		username: string | null;
		bias: string | null;
		/** Only present for admins. */
		rating?: number;
		posts: number;
		cited: number;
		citing: number;
	}
	interface Edge {
		citing: number;
		cited: number;
		weight: number;
	}

	let {
		nodes,
		edges,
		isAdmin = false
	}: { nodes: Node[]; edges: Edge[]; isAdmin?: boolean } = $props();

	type Metric = 'cited' | 'citing' | 'posts' | 'rating';
	const METRICS = $derived<{ key: Metric; label: string }[]>([
		{ key: 'cited', label: m.nmMetricCited() },
		{ key: 'citing', label: m.nmMetricCiting() },
		{ key: 'posts', label: m.nmPosts() },
		// The editorial rating is internal and only sent to admins.
		...(isAdmin ? [{ key: 'rating' as const, label: m.nmRating() }] : [])
	]);
	const COLORS = { idle: '#2ec5ff', in: '#2ec5ff', out: '#ffb454' };

	let metric = $state<Metric>('cited');
	let hovered = $state<Node | null>(null);

	const visible = $derived(
		[...nodes].sort((a, b) => (b[metric] ?? 0) - (a[metric] ?? 0)).slice(0, 44)
	);
	const radius = (value: number) => Math.min(46, 8 + Math.log2(1 + Math.max(0, value)) * 6);
	const placed = $derived(
		visible.map((node, index) => {
			const angle = (index / Math.max(1, visible.length)) * Math.PI * 2 - Math.PI / 2;
			const ring = index < 12 ? 215 : index < 28 ? 275 : 315;
			return {
				...node,
				x: 350 + Math.cos(angle) * ring,
				y: 350 + Math.sin(angle) * ring,
				r: radius(node[metric] ?? 0)
			};
		})
	);
	const byId = $derived(new Map(placed.map((node) => [node.channelId, node])));
	const links = $derived(
		edges
			.map((edge) => ({ ...edge, from: byId.get(edge.citing), to: byId.get(edge.cited) }))
			.filter((edge) => edge.from && edge.to)
			.sort((a, b) => a.weight - b.weight)
	);
	type Direction = 'idle' | 'in' | 'out';
	const direction = (link: (typeof links)[number]): Direction => {
		if (!hovered) return 'idle';
		if (link.to!.channelId === hovered.channelId) return 'in';
		if (link.from!.channelId === hovered.channelId) return 'out';
		return 'idle';
	};
	const pathOf = (link: (typeof links)[number]) =>
		`M ${link.from!.x} ${link.from!.y} Q 350 350 ${link.to!.x} ${link.to!.y}`;
	const pulses = $derived(
		links
			.filter((link) => !hovered || direction(link) !== 'idle')
			.sort((a, b) => b.weight - a.weight)
			.slice(0, 60)
	);
	const color = (bias: string | null) =>
		bias === '🇺🇦' ? '#4ade80' : bias === '🇷🇺' ? '#ff7a6b' : '#2ec5ff';
	const label = (node: Node) => node.displayName || node.channelName;
</script>

<div class="tg-panel p-4">
	<div class="flex flex-wrap items-center gap-2">
		{#each METRICS as option (option.key)}
			<button
				type="button"
				class="btn rounded-full btn-sm {metric === option.key ? 'btn-primary' : 'btn-ghost'}"
				aria-pressed={metric === option.key}
				onclick={() => (metric = option.key)}
			>
				{option.label}
			</button>
		{/each}
	</div>

	<div class="mt-3 min-h-12 rounded-xl bg-base-200 px-4 py-2 text-sm">
		{#if hovered}
			<strong>{label(hovered)}</strong>
			<span class="opacity-60">
				· <span style="color:{COLORS.in}">{m.nmNetIn({ count: hovered.cited })}</span> ·
				<span style="color:{COLORS.out}">{m.nmNetOut({ count: hovered.citing })}</span> ·
				{m.nmNetPosts({ count: hovered.posts })}
				{#if hovered.rating}· {m.nmRating()} {hovered.rating}{/if}
			</span>
		{:else}
			<span class="opacity-60">{m.nmNetHint()}</span>
		{/if}
	</div>

	<svg viewBox="0 0 700 700" class="mt-2 w-full" role="img" aria-label={m.nmNetworkTitle()}>
		<defs>
			{#each Object.entries(COLORS) as [key, value] (key)}
				<marker
					id="net-arrow-{key}"
					markerWidth="7"
					markerHeight="7"
					refX="6"
					refY="3.5"
					orient="auto"
					markerUnits="strokeWidth"
				>
					<path d="M0,0 L7,3.5 L0,7 Z" fill={value} />
				</marker>
			{/each}
		</defs>
		<circle cx="350" cy="350" r="335" fill="none" stroke="currentColor" stroke-opacity=".12" />
		<circle cx="350" cy="350" r="220" fill="none" stroke="currentColor" stroke-opacity=".1" />
		<circle cx="350" cy="350" r="110" fill="none" stroke="currentColor" stroke-opacity=".08" />

		{#each links as link}
			{@const dir = direction(link)}
			<path
				d={pathOf(link)}
				fill="none"
				stroke={COLORS[dir]}
				stroke-opacity={hovered ? (dir === 'idle' ? 0.06 : 0.5) : 0.18}
				stroke-width={dir === 'idle' ? 1 : Math.min(4, 1 + link.weight / 40)}
				marker-end="url(#net-arrow-{dir})"
			/>
		{/each}

		{#each pulses as link (link.citing + ':' + link.cited)}
			<path
				class="net-pulse"
				d={pathOf(link)}
				fill="none"
				stroke={COLORS[direction(link)]}
				stroke-width="3"
				stroke-linecap="round"
				stroke-dasharray="3 14"
				aria-hidden="true"
			/>
		{/each}

		{#each placed as node (node.channelId)}
			<a
				href="/newsmix/channel/{node.channelId}"
				aria-label={label(node)}
				onfocus={() => (hovered = node)}
				onblur={() => (hovered = null)}
			>
				<circle
					role="presentation"
					cx={node.x}
					cy={node.y}
					r={node.r}
					fill={color(node.bias)}
					fill-opacity={hovered && hovered.channelId !== node.channelId ? 0.55 : 0.85}
					stroke="currentColor"
					stroke-opacity=".4"
					onmouseenter={() => (hovered = node)}
					onmouseleave={() => (hovered = null)}
				/>
				{#if node.r > 16}
					<text
						x={node.x}
						y={node.y + 4}
						text-anchor="middle"
						font-size="11"
						fill="#06142a"
						pointer-events="none">{label(node).slice(0, 14)}</text
					>
				{/if}
			</a>
		{/each}
	</svg>

	<p class="mt-2 text-xs opacity-60">
		{m.nmNetLegend()}
		<span style="color:{COLORS.in}">{m.nmNetLegendIn()}</span>,
		<span style="color:{COLORS.out}">{m.nmNetLegendOut()}</span>.
		{m.nmNetLegendSize({ metric: METRICS.find((option) => option.key === metric)?.label ?? '' })}
	</p>
</div>

<style>
	.net-pulse {
		opacity: 0.65;
	}
	@media (prefers-reduced-motion: no-preference) {
		.net-pulse {
			animation: net-flow 2s linear infinite;
		}
	}
	@keyframes net-flow {
		to {
			stroke-dashoffset: -34;
		}
	}
</style>
