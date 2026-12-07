<script lang="ts">
	/** A world map of what Newsmix and MilitärNews collect, from the Newsmix overview figures. */
	import IconGlobe from '~icons/lucide/globe';
	import SeoHead from '#lib/SeoHead.svelte';
	import SiteFooter from '#lib/SiteFooter.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import {
		MAP_H,
		MAP_W,
		bubbleRadius,
		countryCentroid,
		countryPath,
		findCountryForRegion,
		heatLevel,
		project
	} from '#lib/intel/geo.js';
	import { WORLD } from '#lib/intel/world.js';
	import { full } from '#lib/newsmix/format.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	/** Regions with a source count and a place on the map, biggest first. */
	const regions = $derived(
		(data.overview?.regions ?? [])
			.filter((region) => region.sources > 0)
			.map((region) => {
				const shape = findCountryForRegion(region.region);
				return { ...region, point: shape ? countryCentroid(shape) : null };
			})
			.filter((region): region is typeof region & { point: [number, number] } => !!region.point)
			.sort((a, b) => b.sources - a.sources)
	);
	const maxSources = $derived(Math.max(1, ...regions.map((region) => region.sources)));
	const locale = $derived(localeState.value);

	/** Active sources per map country, for the choropleth. */
	const heat = $derived.by(() => {
		const map = new Map<string, number>();
		for (const region of data.overview?.regions ?? []) {
			const shape = findCountryForRegion(region.region);
			if (shape) map.set(shape.name, (map.get(shape.name) ?? 0) + region.sources);
		}
		return map;
	});
	const maxHeat = $derived(Math.max(1, ...heat.values()));
	const heatFill = (name: string) => {
		const level = heatLevel(heat.get(name) ?? 0, maxHeat);
		return level
			? `color-mix(in srgb, var(--accent) ${Math.round(12 + level * 58)}%, var(--line))`
			: undefined;
	};

	let feedTab = $state<'recent' | 'all'>('recent');
	const feed = $derived(
		data.overview ? (feedTab === 'recent' ? data.overview.topRecent : data.overview.topAll) : []
	);
	const feedMax = $derived(Math.max(1, ...feed.map((row) => row.posts)));
	const stats = $derived(
		data.overview
			? [
					{ key: 'sources', label: m.intelSources(), value: String(data.overview.sources.total) },
					{
						key: 'active',
						label: m.intelActiveSources(),
						value: String(data.overview.sources.active)
					},
					{ key: 'regions', label: m.intelRegions(), value: String(data.overview.regions.length) },
					{ key: 'posts', label: m.intelPosts(), value: String(data.overview.posts.total) },
					{
						key: 'forwarded',
						label: m.intelForwarded(),
						value: String(data.overview.posts.forwarded)
					}
				]
			: []
	);
</script>

{#key localeState.value}
	<SeoHead title={m.intelTitle()} description={m.intelLead()} path="/intel" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
		<header class="max-w-2xl">
			<p
				class="flex items-center gap-2 text-xs font-bold tracking-widest text-[var(--accent)] uppercase"
			>
				<IconGlobe class="size-4" aria-hidden="true" />
				{m.intelTitle()}
			</p>
			<h1 class="mt-3 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
				{m.intelTitle()}
			</h1>
			<p class="mt-3 text-base leading-relaxed text-[var(--muted)]">{m.intelLead()}</p>
		</header>

		{#if data.overview}
			<dl class="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
				{#each stats as stat (stat.key)}
					<div class="rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3">
						<dt class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
							{stat.label}
						</dt>
						<dd class="mt-1 text-2xl font-extrabold text-[var(--strong)] tabular-nums">
							{stat.value}
						</dd>
					</div>
				{/each}
			</dl>
		{/if}

		<section
			class="mt-4 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
			aria-labelledby="intel-map-title"
		>
			<h2 id="intel-map-title" class="sr-only">{m.intelMapLabel()}</h2>
			<svg
				class="block h-auto w-full"
				viewBox="0 0 {MAP_W} {MAP_H}"
				role="img"
				aria-label={m.intelMapLabel()}
			>
				<g class="land">
					{#each WORLD as shape (shape.name)}
						{@const count = heat.get(shape.name) ?? 0}
						<path d={countryPath(shape)} style:fill={heatFill(shape.name)}>
							{#if count}<title>{shape.name}: {count}</title>{/if}
						</path>
					{/each}
				</g>
				<g class="pins">
					{#each regions as region, i (region.region)}
						{@const [x, y] = project(region.point[0], region.point[1])}
						<circle
							cx={x}
							cy={y}
							r={bubbleRadius(region.sources, maxSources)}
							class="pin"
							class:hot={i < 3}
							style="--delay: {i * 0.12}s"
						>
							<title>{region.region}: {region.sources}</title>
						</circle>
					{/each}
				</g>
			</svg>
		</section>

		{#if data.overview}
			<section class="mt-8" aria-labelledby="intel-regions-title">
				<h2 id="intel-regions-title" class="text-xl font-extrabold text-[var(--strong)]">
					{m.intelByRegion()}
				</h2>
				<ul class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{#each regions as region (region.region)}
						<li
							class="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2"
						>
							<span class="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--strong)]">
								{regionFlag(region.region) ?? ''}
								{regionName(region.region, locale)}
							</span>
							<span class="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-[var(--bg-2)]">
								<span
									class="block h-full rounded-full bg-[var(--accent)]"
									style="width: {(region.sources / maxSources) * 100}%"
								></span>
							</span>
							<span
								class="w-8 shrink-0 text-right text-sm font-bold text-[var(--muted)] tabular-nums"
							>
								{region.sources}
							</span>
						</li>
					{/each}
				</ul>
				<div class="mt-3 grid gap-2 sm:grid-cols-3">
					{#if data.overview.languages.length}
						<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
							<h3 class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
								{m.intelLanguages()}
							</h3>
							<ul class="mt-2 flex flex-wrap gap-1.5">
								{#each data.overview.languages.slice(0, 8) as row (row.language)}
									<li class="badge badge-sm">
										{row.language || '?'} <span class="tabular-nums opacity-60">{row.sources}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
					{#if data.overview.categories.length}
						<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
							<h3 class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
								{m.intelCategories()}
							</h3>
							<ul class="mt-2 flex flex-wrap gap-1.5">
								{#each data.overview.categories.slice(0, 8) as row (row.category)}
									<li class="badge badge-sm">
										{isCategory(row.category) ? categoryLabel(row.category) : '?'}
										<span class="tabular-nums opacity-60">{row.sources}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
					{#if data.overview.reach.profiled}
						<div class="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
							<h3 class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
								{m.intelReach()}
							</h3>
							<dl class="mt-2 grid grid-cols-2 gap-2 text-sm">
								<div>
									<dt class="text-xs text-[var(--muted)]">{m.intelProfiled()}</dt>
									<dd class="font-extrabold text-[var(--strong)] tabular-nums">
										{full(data.overview.reach.profiled, locale)}
									</dd>
								</div>
								<div>
									<dt class="text-xs text-[var(--muted)]">{m.intelSubscribers()}</dt>
									<dd class="font-extrabold text-[var(--strong)] tabular-nums">
										{full(data.overview.reach.subscribers, locale)}
									</dd>
								</div>
								{#if data.overview.reach.forwardShare != null}
									<div class="col-span-2">
										<dt class="text-xs text-[var(--muted)]">{m.intelForwardShare()}</dt>
										<dd class="font-extrabold text-[var(--strong)] tabular-nums">
											{Math.round(data.overview.reach.forwardShare * 100)}%
										</dd>
									</div>
								{/if}
							</dl>
						</div>
					{/if}
				</div>
				{#if data.overview.untracked.length}
					<section
						class="mt-3 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3"
						aria-labelledby="intel-untracked"
					>
						<h3
							id="intel-untracked"
							class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
						>
							{m.intelUntracked()}
						</h3>
						<p class="mt-1 text-xs text-[var(--muted)]">{m.intelUntrackedText()}</p>
						<ul class="mt-2 grid gap-1 text-sm sm:grid-cols-2">
							{#each data.overview.untracked.slice(0, 6) as row (row.channelId)}
								<li
									class="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-2)]/60 px-2 py-1"
								>
									<span class="min-w-0 flex-1 truncate font-semibold text-[var(--strong)]">
										{row.title}
									</span>
									<span class="shrink-0 text-xs text-[var(--muted)] tabular-nums">
										↑{full(row.forwards, locale)} · @{full(row.mentions, locale)}
									</span>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</section>
			<section class="mt-8" aria-labelledby="intel-feed-title">
				<div class="flex flex-wrap items-end justify-between gap-3">
					<div>
						<h2 id="intel-feed-title" class="text-xl font-extrabold text-[var(--strong)]">
							{m.intelFeedTitle()}
						</h2>
						<p class="mt-1 text-sm text-[var(--muted)]">{m.intelFeedText()}</p>
					</div>
					<div
						class="inline-flex rounded-xl border border-[var(--line)] bg-[var(--card)] p-1"
						role="group"
					>
						<button
							type="button"
							class="feed-tab"
							aria-pressed={feedTab === 'recent'}
							onclick={() => (feedTab = 'recent')}>{m.intelFeedRecent()}</button
						>
						<button
							type="button"
							class="feed-tab"
							aria-pressed={feedTab === 'all'}
							onclick={() => (feedTab = 'all')}>{m.intelFeedAll()}</button
						>
					</div>
				</div>
				<ol class="mt-3 grid gap-2 sm:grid-cols-2">
					{#each feed as row, i (row.channelId)}
						<li
							class="relative overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2"
						>
							<span
								class="absolute inset-y-0 left-0 bg-[var(--accent-soft)]"
								style="width: {(row.posts / feedMax) * 100}%"
								aria-hidden="true"
							></span>
							<span class="relative flex items-center gap-2.5">
								<span class="w-5 shrink-0 text-xs font-bold text-[var(--muted)] tabular-nums"
									>{i + 1}</span
								>
								<span class="shrink-0 text-sm" aria-hidden="true"
									>{regionFlag(row.bias) ?? '•'}</span
								>
								<a
									class="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--strong)] hover:text-[var(--accent)]"
									href="/newsmix/channel/{row.channelId}">{row.name}</a
								>
								<span class="shrink-0 text-xs font-bold text-[var(--accent)] tabular-nums"
									>{full(row.posts, locale)}</span
								>
							</span>
						</li>
					{/each}
				</ol>
			</section>
		{:else}
			<p
				class="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]"
			>
				{m.intelEmpty()}
			</p>
		{/if}

		<SiteFooter />
	</main>
{/key}

<style>
	.feed-tab {
		min-height: 2rem;
		padding: 0 0.75rem;
		border-radius: 0.6rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.feed-tab:hover {
		color: var(--strong);
	}
	.feed-tab[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent);
	}
	.land path {
		fill: color-mix(in srgb, var(--line) 65%, var(--card));
		stroke: var(--card);
		stroke-width: 0.5;
	}
	.pin {
		fill: color-mix(in srgb, var(--accent) 55%, transparent);
		stroke: var(--accent);
		stroke-width: 1.2;
		transform-box: fill-box;
		transform-origin: center;
		animation: pin-in 480ms cubic-bezier(0.2, 1.4, 0.3, 1) both;
		animation-delay: var(--delay, 0s);
	}
	.pin.hot {
		fill: color-mix(in srgb, var(--accent) 72%, transparent);
		animation:
			pin-in 480ms cubic-bezier(0.2, 1.4, 0.3, 1) both var(--delay, 0s),
			pin-pulse 2.6s ease-in-out infinite calc(480ms + var(--delay, 0s));
	}
	@keyframes pin-in {
		from {
			opacity: 0;
			transform: scale(0.2);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes pin-pulse {
		0%,
		100% {
			opacity: 0.85;
		}
		50% {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pin,
		.pin.hot {
			animation: none;
		}
	}
</style>
