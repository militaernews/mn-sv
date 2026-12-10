<script lang="ts">
	/** A world map of what Newsmix and MilitärNews collect, from the Newsmix overview figures. */
	import SeoHead from '#lib/SeoHead.svelte';
	import ToolLogo from '#lib/ToolLogo.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { countryCentroid, findCountryForRegion, heatLevel } from '#lib/intel/geo.js';
	import { brief, level } from '#lib/intel/brief.js';
	import { powerIndex, type PowerPillar } from '#lib/intel/power.js';
	import IntelMap from '#lib/intel/IntelMap.svelte';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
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

	/** The country whose brief is open, and its figures. */
	let selected = $state<string | null>(null);
	const selectedRegion = $derived(regions.find((region) => region.region === selected) ?? null);
	const selectedBrief = $derived(
		selectedRegion
			? brief({
					sources: selectedRegion.sources,
					active: selectedRegion.active,
					posts: selectedRegion.posts,
					weeks: selectedRegion.weeks
				})
			: null
	);
	const LEVELS = { steady: m.intelSteady, mixed: m.intelMixed, thin: m.intelThin } as const;

	/** The MNPX power index for the selected country, when figures are recorded. */
	const selectedPower = $derived(selectedRegion ? powerIndex(selectedRegion.region) : null);
	const POWER_PILLARS: { key: PowerPillar; label: () => string }[] = [
		{ key: 'outlays', label: m.intelPowerOutlays },
		{ key: 'forces', label: m.intelPowerForces },
		{ key: 'exports', label: m.intelPowerExports },
		{ key: 'tech', label: m.intelPowerTech },
		{ key: 'economy', label: m.intelPowerEconomy },
		{ key: 'strategy', label: m.intelPowerStrategy }
	];

	/** Active sources per map country, for the choropleth. */
	const heat = $derived.by(() => {
		const map = new Map<string, number>();
		for (const region of data.overview?.regions ?? []) {
			const shape = findCountryForRegion(region.region);
			if (shape) map.set(shape.name, (map.get(shape.name) ?? 0) + region.sources);
		}
		return map;
	});
	let feedTab = $state<'recent' | 'all'>('recent');
	const feed = $derived(
		data.overview ? (feedTab === 'recent' ? data.overview.topRecent : data.overview.topAll) : []
	);
	const feedMax = $derived(Math.max(1, ...feed.map((row) => row.posts)));
	const stats = $derived(
		data.overview
			? [
					{
						key: 'sources',
						label: m.intelSources(),
						value: full(data.overview.sources.total, locale)
					},
					{
						key: 'active',
						label: m.intelActiveSources(),
						value: full(data.overview.sources.active, locale)
					},
					{
						key: 'regions',
						label: m.intelRegions(),
						value: full(data.overview.regions.length, locale)
					},
					{
						key: 'languages',
						label: m.intelLanguages(),
						value: full(data.overview.languages.length, locale)
					},
					{ key: 'posts', label: m.intelPosts(), value: full(data.overview.posts.total, locale) },
					{
						key: 'forwarded',
						label: m.intelForwarded(),
						value: full(data.overview.posts.forwarded, locale)
					}
				]
			: []
	);
</script>

{#key localeState.value}
	<SeoHead title={m.intelTitle()} description={m.intelLead()} path="/intel" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
		<header class="max-w-2xl">
			<ToolLogo id="intel" />
			<h1 class="mt-4 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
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
			<IntelMap
				heat={[...heat.entries()].map(([name, sources]) => ({ name, sources }))}
				bubbles={regions.map((row) => ({
					region: row.region,
					sources: row.sources,
					point: row.point
				}))}
			/>
		</section>

		{#if data.overview}
			<section class="mt-8" aria-labelledby="intel-regions-title">
				<h2 id="intel-regions-title" class="text-xl font-extrabold text-[var(--strong)]">
					{m.intelByRegion()}
				</h2>
				<ul class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{#each regions as region (region.region)}
						<li>
							<button
								type="button"
								class="flex w-full items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-left transition-colors hover:border-[var(--accent)] {selected ===
								region.region
									? 'border-[var(--accent)]'
									: ''}"
								aria-pressed={selected === region.region}
								onclick={() => (selected = selected === region.region ? null : region.region)}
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
							</button>
						</li>
					{/each}
				</ul>
				{#if selectedRegion && selectedBrief}
					<section
						class="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
						aria-live="polite"
						aria-labelledby="intel-brief-title"
					>
						<div class="flex items-center gap-4">
							<svg
								viewBox="0 0 40 40"
								class="size-16 shrink-0 -rotate-90"
								role="img"
								aria-label="{m.intelStability()}: {selectedBrief.score}"
							>
								<circle
									cx="20"
									cy="20"
									r="16"
									fill="none"
									stroke="currentColor"
									stroke-opacity=".15"
									stroke-width="5"
								/>
								<circle
									cx="20"
									cy="20"
									r="16"
									fill="none"
									stroke="var(--accent)"
									stroke-width="5"
									stroke-linecap="round"
									pathLength="100"
									stroke-dasharray="{selectedBrief.score} 100"
								/>
							</svg>
							<div class="min-w-0">
								<h3 id="intel-brief-title" class="text-base font-extrabold text-[var(--strong)]">
									{regionFlag(selectedRegion.region) ?? ''}
									{regionName(selectedRegion.region, locale)}
									<span class="ml-1 text-sm font-semibold text-[var(--muted)]">
										· {LEVELS[level(selectedBrief.score)]()} · {m.intelStability()}
										{selectedBrief.score}
									</span>
								</h3>
								<p class="mt-0.5 text-sm text-[var(--muted)]">
									{m.intelBriefText({
										sources: full(selectedRegion.sources, locale),
										active: full(selectedRegion.active, locale),
										posts: full(selectedRegion.posts, locale)
									})}
								</p>
								<p class="mt-1 text-xs text-[var(--muted)]">{m.intelStabilityHint()}</p>
							</div>
						</div>
						<div class="mt-3 flex items-end gap-1" aria-hidden="true">
							{#each selectedRegion.weeks as week, index (index)}
								<span
									class="flex-1 rounded-t bg-[var(--accent)]"
									style="height: {4 +
										Math.round(
											(week / Math.max(1, ...selectedRegion.weeks)) * 28
										)}px; opacity: {0.35 + index * 0.2}"
								></span>
							{/each}
						</div>
						{#if selectedPower}
							<div class="mt-3 border-t border-[var(--line)] pt-3">
								<div class="flex items-baseline justify-between gap-2">
									<h4 class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
										{m.intelPowerTitle()}
									</h4>
									<span class="text-lg font-extrabold text-[var(--strong)] tabular-nums"
										>{selectedPower.score.toFixed(1)}</span
									>
								</div>
								<ul class="mt-1.5 grid gap-1 sm:grid-cols-2">
									{#each POWER_PILLARS as pillar (pillar.key)}
										{@const value = selectedPower.pillars[pillar.key]}
										<li class="flex items-center gap-2 text-xs text-[var(--muted)]">
											<span class="w-28 shrink-0 truncate">{pillar.label()}</span>
											<span class="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-2)]">
												<span
													class="block h-full rounded-full bg-[var(--accent)]"
													style="width: {value}%"
												></span>
											</span>
											<span class="w-8 text-right tabular-nums">{Math.round(value)}</span>
										</li>
									{/each}
								</ul>
								<p class="mt-1.5 text-[11px] text-[var(--muted)]">{m.intelPowerHint()}</p>
							</div>
						{:else}
							<p class="mt-3 border-t border-[var(--line)] pt-3 text-xs text-[var(--muted)]">
								{m.intelPowerMissing()}
							</p>
						{/if}
						{#if selectedRegion.headlines.length}
							<div class="mt-3 border-t border-[var(--line)] pt-3">
								<h4 class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
									{m.intelBriefNews()}
								</h4>
								<ul class="mt-1.5 space-y-1 text-sm">
									{#each selectedRegion.headlines as line (line.at + line.text)}
										<li class="leading-snug text-[var(--muted)]">
											<span class="font-semibold text-[var(--strong)]">{line.channel}</span>
											· {line.text}
										</li>
									{/each}
								</ul>
							</div>
						{/if}
					</section>
				{/if}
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
										<span title={m.intelForwarded()}>↑{full(row.forwards, locale)}</span>
										·
										<span title={m.intelMentions()}>@{full(row.mentions, locale)}</span>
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
						aria-label={m.intelFeedTitle()}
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
								<ChannelAvatar username={row.username} name={row.name} size="xs" />
								<a
									class="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--strong)] hover:text-[var(--accent)]"
									href="/newsmix/channel/{row.channelId}"
								>
									{#if regionFlag(row.bias)}
										<span aria-hidden="true">{regionFlag(row.bias)}</span>
									{/if}
									{row.name}
								</a>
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
</style>
