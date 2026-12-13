<script lang="ts">
	/** A command-center view of what Newsmix collects: activity, countries, reports. */
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import IconRefresh from '~icons/lucide/refresh-cw';
	import IconRadio from '~icons/lucide/radio';
	import SeoHead from '#lib/SeoHead.svelte';
	import ToolLogo from '#lib/ToolLogo.svelte';
	import { reveal } from '#lib/reveal.js';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { brief, level } from '#lib/intel/brief.js';
	import { activity } from '#lib/feed/activity.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const locale = $derived(localeState.value);
	const overview = $derived(data.overview);

	const pulse = $derived(activity(overview?.daily ?? []));
	const regions = $derived(
		(overview?.regions ?? []).filter((row) => row.sources > 0).sort((a, b) => b.posts - a.posts)
	);
	const reports = $derived(
		regions
			.flatMap((row) => row.headlines.map((line) => ({ ...line, region: row.region })))
			.sort((a, b) => b.at - a.at)
			.slice(0, 24)
	);
	const LEVELS = { steady: m.intelSteady, mixed: m.intelMixed, thin: m.intelThin } as const;
	const when = (at: number) =>
		new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(
			new Date(at * 1000)
		);

	// Refreshes itself while the tab is open, like the live dashboards it follows.
	let updates = $state(0);
	onMount(() => {
		const timer = setInterval(() => {
			if (document.hidden) return;
			updates += 1;
			void invalidateAll();
		}, 60_000);
		return () => clearInterval(timer);
	});
</script>

<SeoHead title={m.feedTitle()} description={m.feedText()} path="/feed" />

<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-10 pb-16 sm:px-6">
	<header class="max-w-2xl" use:reveal={{ y: 18 }}>
		<ToolLogo id="feed" />
		<h1 class="mt-4 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
			{m.feedTitle()}
		</h1>
		<p class="mt-3 text-base leading-relaxed text-[var(--muted)]">{m.feedText()}</p>
	</header>

	{#if overview}
		<div
			class="mt-8 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))] lg:grid-cols-[repeat(4,minmax(0,1fr))]"
			use:reveal={{ y: 16, delay: 60 }}
		>
			<section
				class="flex items-center gap-4 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:col-span-2 sm:row-span-2"
				aria-labelledby="feed-activity"
			>
				<svg
					viewBox="0 0 40 40"
					class="size-20 shrink-0 -rotate-90"
					role="img"
					aria-label="{m.feedActivity()}: {pulse.score}"
				>
					<circle
						cx="20"
						cy="20"
						r="16"
						fill="none"
						stroke="currentColor"
						stroke-opacity=".12"
						stroke-width="4"
					/>
					<circle
						cx="20"
						cy="20"
						r="16"
						fill="none"
						stroke="var(--accent)"
						stroke-width="4"
						stroke-linecap="round"
						pathLength="100"
						stroke-dasharray="{pulse.score} 100"
					/>
				</svg>
				<div class="min-w-0">
					<h2
						id="feed-activity"
						class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
					>
						{m.feedActivity()}
					</h2>
					<p class="text-3xl font-extrabold text-[var(--strong)] tabular-nums">{pulse.score}</p>
					<p class="mt-1 text-xs leading-snug text-[var(--muted)]">{m.feedActivityHint()}</p>
					<dl class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
						<div class="flex gap-1">
							<dt class="text-[var(--muted)]">{m.nmPosts()}:</dt>
							<dd class="font-bold tabular-nums">{full(pulse.posts, locale)}</dd>
						</div>
						<div class="flex gap-1">
							<dt class="text-[var(--muted)]">{m.statsForwards()}:</dt>
							<dd class="font-bold tabular-nums">{full(pulse.forwards, locale)}</dd>
						</div>
						<div class="flex gap-1">
							<dt class="text-[var(--muted)]">{m.statsBusiestDay()}:</dt>
							<dd class="font-bold tabular-nums">{full(pulse.peak, locale)}</dd>
						</div>
					</dl>
				</div>
			</section>

			{#each [{ key: 'sources', label: m.intelSources(), value: overview.sources.total }, { key: 'active', label: m.intelActiveSources(), value: overview.sources.active }, { key: 'regions', label: m.intelRegions(), value: overview.regions.length }, { key: 'languages', label: m.intelLanguages(), value: overview.languages.length }] as tile (tile.key)}
				<div class="rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3">
					<p class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">{tile.label}</p>
					<p class="mt-1 text-2xl font-extrabold text-[var(--strong)] tabular-nums">
						{full(tile.value, locale)}
					</p>
				</div>
			{/each}
		</div>

		<div class="mt-8 flex items-center justify-between gap-3">
			<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
				<span class="relative flex size-2">
					<span
						class="absolute inline-flex size-full animate-ping rounded-full bg-[var(--accent)] opacity-60 motion-reduce:animate-none"
					></span>
					<span class="relative inline-flex size-2 rounded-full bg-[var(--accent)]"></span>
				</span>
				{m.feedLive()}{updates ? ` · ${updates}` : ''}
			</span>
			<button
				type="button"
				class="btn btn-ghost btn-xs rounded-full"
				onclick={() => {
					updates += 1;
					void invalidateAll();
				}}
			>
				<IconRefresh class="size-3.5" aria-hidden="true" />
				{m.feedRefresh()}
			</button>
		</div>

		<div class="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
			<section aria-labelledby="feed-monitor" use:reveal={{ y: 16, delay: 120 }}>
				<h2 id="feed-monitor" class="text-xl font-extrabold text-[var(--strong)]">
					{m.feedMonitor()}
				</h2>
				<ul class="mt-3 grid gap-2 sm:grid-cols-2">
					{#each regions as region (region.region)}
						{@const summary = brief({
							sources: region.sources,
							active: region.active,
							posts: region.posts,
							weeks: region.weeks
						})}
						<li>
							<a
								href="/intel/{region.region}"
								class="block rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 transition-colors hover:border-[var(--accent)]"
							>
								<span class="flex items-center gap-2">
									<span aria-hidden="true">{regionFlag(region.region) ?? '🌐'}</span>
									<span class="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--strong)]">
										{regionName(region.region, locale)}
									</span>
									<span
										class="size-2 shrink-0 rounded-full {summary.score >= 70
											? 'bg-success'
											: summary.score >= 40
												? 'bg-warning'
												: 'bg-base-content/30'}"
										title={LEVELS[level(summary.score)]()}
									></span>
									<span class="shrink-0 text-xs font-bold text-[var(--muted)] tabular-nums"
										>{summary.score}</span
									>
								</span>
								<span class="mt-1 flex items-center gap-2 text-xs text-[var(--muted)]">
									<span class="tabular-nums">{region.sources} {m.intelSources().toLowerCase()}</span
									>
									<span aria-hidden="true">·</span>
									<span class="tabular-nums"
										>{full(region.posts, locale)} {m.nmPosts().toLowerCase()}</span
									>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>

			<section aria-labelledby="feed-reports" use:reveal={{ y: 16, delay: 180 }}>
				<h2
					id="feed-reports"
					class="flex items-center gap-2 text-xl font-extrabold text-[var(--strong)]"
				>
					<IconRadio class="size-5 text-[var(--accent)]" aria-hidden="true" />
					{m.feedReports()}
				</h2>
				<ul class="mt-3 space-y-2">
					{#each reports as line (line.at + line.text)}
						<li class="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2">
							<p class="flex min-w-0 items-center gap-1 text-xs text-[var(--muted)]">
								<span class="shrink-0" aria-hidden="true">{regionFlag(line.region) ?? ''}</span>
								<span class="min-w-0 truncate font-semibold text-[var(--strong)]"
									>{line.channel}</span
								>
								<span class="shrink-0">· {when(line.at)}</span>
							</p>
							<p class="mt-0.5 text-sm leading-snug text-[var(--ink)]">{line.text}</p>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	{:else}
		<p
			class="mt-8 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 text-sm text-[var(--muted)]"
		>
			{m.feedNoData()}
		</p>
	{/if}
</main>
