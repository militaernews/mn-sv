<script lang="ts">
	import { onMount } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import IconRadio from '~icons/lucide/radio';
	import IconNewspaper from '~icons/lucide/newspaper';
	import IconRefresh from '~icons/lucide/refresh-cw';
	import IconChevronRight from '~icons/lucide/chevron-right';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	/** What Newsmix collects: a world map, the country monitor and the live feed of reports. */
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import IntelMap from '#lib/intel/IntelMap.svelte';
	import { brief, level } from '#lib/intel/brief.js';
	import { filterCountries, sortCountries, type CountrySort } from '#lib/intel/countries.js';
	import { sparkline } from '#lib/intel/spark.js';
	import { activity } from '#lib/feed/activity.js';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';
	import { full } from '#lib/newsmix/format.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { COUNTRY_CODES, regionFlag, regionName } from '#lib/newsmix/regions.js';
	import { storyLink } from '#lib/newsmix/stories.js';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	/** Regions with a source count, biggest first. The map places them itself, once its
	 *  country outlines have loaded, so the outlines stay out of the page bundle. */
	const regions = $derived(
		(data.overview?.regions ?? [])
			.filter((region) => region.sources > 0)
			.sort((a, b) => b.sources - a.sources)
	);
	const maxSources = $derived(Math.max(1, ...regions.map((region) => region.sources)));
	const locale = $derived(localeState.value);
	/** Every country on earth with its coverage, filtered and sorted in the monitor. */
	const countries = $derived.by(() => {
		const known = new Map((data.overview?.regions ?? []).map((region) => [region.region, region]));
		return COUNTRY_CODES.map((code) => {
			const row = known.get(code) ?? null;
			return {
				code,
				name: regionName(code, locale),
				sources: row?.sources ?? 0,
				score: row
					? brief({
							sources: row.sources,
							active: row.active,
							posts: row.posts,
							weeks: row.weeks
						}).score
					: null
			};
		});
	});
	let countryQuery = $state('');
	let countrySort = $state<CountrySort>('sources');
	const shownCountries = $derived(
		sortCountries(filterCountries(countries, countryQuery), countrySort)
	);
	/** Posts per day behind the activity score, as a sparkline. */
	const spark = $derived(
		sparkline(
			(data.overview?.daily ?? []).map((day) => day.posts),
			320,
			40
		)
	);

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

	/** Overall pace of the collected sources, from the daily posting series. */
	const pulse = $derived(activity(data.overview?.daily ?? []));
	/** The newest headlines of every region, newest first. A post can be filed
	 * under several regions, so identical reports are shown once. */
	const reports = $derived.by(() => {
		const seen = new Set<string>();
		return (data.overview?.regions ?? [])
			.filter((row) => row.sources > 0)
			.flatMap((row) => row.headlines.map((line) => ({ ...line, region: row.region })))
			.sort((a, b) => b.at - a.at)
			.filter((line) => {
				const key = `${line.at}:${line.text}`;
				if (seen.has(key)) return false;
				seen.add(key);
				return true;
			})
			.slice(0, 24);
	});
	const LEVELS = { steady: m.intelSteady, mixed: m.intelMixed, thin: m.intelThin } as const;
	// One formatter per locale instead of one per headline.
	const dateFormats = new Map<string, Intl.DateTimeFormat>();
	const when = (at: number) => {
		if (!at) return '–';
		let format = dateFormats.get(locale);
		if (!format) {
			format = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' });
			dateFormats.set(locale, format);
		}
		return format.format(new Date(at * 1000));
	};

	// Refreshes itself while the tab is open, like the live dashboard it is.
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

{#key localeState.value}
	<SeoHead title={m.intelTitle()} description={m.intelLead()} path="/intel" />

	<main class="mx-auto w-full max-w-6xl min-w-0 px-4 pt-9 pb-16 sm:px-6">
		<header class="flex flex-wrap items-end justify-between gap-4">
			<div class="min-w-0 max-w-2xl">
				<p class="i-eyebrow">Newsmix · {m.intelTitle()}</p>
				<h1 class="mt-1 text-3xl font-extrabold tracking-tight text-[var(--strong)] sm:text-4xl">
					{m.intelTitle()}
				</h1>
				<p class="mt-2 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
					{m.intelLead()}
				</p>
			</div>
			<div class="flex items-center gap-2">
				<span class="i-live">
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
					class="btn btn-outline btn-sm min-h-10 rounded-full"
					onclick={() => {
						updates += 1;
						void invalidateAll();
					}}
				>
					<IconRefresh class="size-4" aria-hidden="true" />
					{m.feedRefresh()}
				</button>
			</div>
		</header>

		<section
			class="mt-6 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]"
			aria-labelledby="intel-map-title"
		>
			<div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
				<h2
					id="intel-map-title"
					class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
				>
					{m.intelMapLabel()}
				</h2>
				{#if regions.length}
					<span class="text-xs font-semibold text-[var(--muted)] tabular-nums">
						{m.intelRegions()}: {regions.length}
					</span>
				{/if}
			</div>
			<IntelMap
				onSelect={(region) => goto(`/intel/${region}`)}
				regions={regions.map((row) => ({ region: row.region, sources: row.sources }))}
			/>
		</section>

		{#if data.overview}
			<section class="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
				<div class="i-card flex items-center gap-4" aria-labelledby="intel-activity">
					<svg
						viewBox="0 0 40 40"
						class="size-16 shrink-0 -rotate-90"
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
							id="intel-activity"
							class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase"
						>
							{m.feedActivity()}
						</h2>
						<p class="text-2xl font-extrabold text-[var(--strong)] tabular-nums">{pulse.score}</p>
						<p class="text-xs leading-snug text-[var(--muted)]">{m.feedActivityHint()}</p>
						<dl class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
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
						{#if data.overview.daily.length}
							<svg
								viewBox="0 0 320 40"
								class="mt-2 h-10 w-full"
								preserveAspectRatio="none"
								role="img"
								aria-label={m.intelSparkLabel()}
							>
								<path d={spark.area} fill="var(--accent-soft)" />
								<path
									d={spark.line}
									fill="none"
									stroke="var(--accent)"
									stroke-width="1.5"
									stroke-linejoin="round"
									vector-effect="non-scaling-stroke"
								/>
							</svg>
						{/if}
					</div>
				</div>
				<dl class="grid grid-cols-2 gap-3 sm:grid-cols-3">
					{#each stats as stat (stat.key)}
						<div class="i-tile">
							<dt class="text-xs font-bold tracking-wide text-[var(--muted)] uppercase">
								{stat.label}
							</dt>
							<dd class="mt-1 text-2xl font-extrabold text-[var(--strong)] tabular-nums">
								{stat.value}
							</dd>
						</div>
					{/each}
				</dl>
			</section>

			<section class="mt-8" aria-labelledby="intel-regions-title">
				<div class="flex flex-wrap items-end justify-between gap-2">
					<h2 id="intel-regions-title" class="i-h2">{m.intelByRegion()}</h2>
					<p class="text-xs text-[var(--muted)] tabular-nums">
						{m.intelRegions()}: {shownCountries.length}{countryQuery
							? ` / ${countries.length}`
							: ''}
					</p>
				</div>
				<div class="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
					<label
						class="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 transition-colors focus-within:border-[var(--accent)]"
					>
						<IconSearch class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
						<input
							bind:value={countryQuery}
							type="search"
							placeholder={m.intelFindCountry()}
							class="w-full min-w-0 bg-transparent text-sm text-[var(--strong)] outline-none placeholder:text-[var(--muted)]"
						/>
						{#if countryQuery}
							<button
								type="button"
								class="grid size-6 shrink-0 place-items-center rounded-full text-[var(--muted)] transition hover:bg-[var(--bg-2)] hover:text-[var(--strong)]"
								aria-label={m.searchClear()}
								onclick={() => (countryQuery = '')}
							>
								<IconX class="size-3.5" aria-hidden="true" />
							</button>
						{/if}
					</label>
					<div
						class="inline-flex shrink-0 self-start rounded-xl border border-[var(--line)] bg-[var(--card)] p-1 sm:self-auto"
						role="group"
						aria-label={m.intelSortLabel()}
					>
						<button
							type="button"
							class="i-tab"
							aria-pressed={countrySort === 'sources'}
							onclick={() => (countrySort = 'sources')}>{m.intelSources()}</button
						>
						<button
							type="button"
							class="i-tab"
							aria-pressed={countrySort === 'az'}
							onclick={() => (countrySort = 'az')}>{m.toolsSortAz()}</button
						>
						<button
							type="button"
							class="i-tab"
							aria-pressed={countrySort === 'activity'}
							onclick={() => (countrySort = 'activity')}>{m.intelSortActivity()}</button
						>
					</div>
				</div>
				<ul class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{#each shownCountries as country (country.code)}
						<li>
							<a href="/intel/{country.code}" class="i-region">
								<span class="i-flag" aria-hidden="true">{regionFlag(country.code) ?? '🌐'}</span>
								<span class="min-w-0 flex-1">
									<span
										class="block truncate text-sm font-semibold {country.sources
											? 'text-[var(--strong)]'
											: 'text-[var(--muted)]'}"
									>
										{country.name}
									</span>
									<span class="mt-1.5 flex items-center gap-2">
										<span class="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-2)]">
											<span
												class="block h-full rounded-full bg-[var(--accent)]"
												style="width: {(country.sources / maxSources) * 100}%"
											></span>
										</span>
										<span class="text-xs font-bold text-[var(--muted)] tabular-nums">
											{country.sources}
										</span>
									</span>
								</span>
								{#if country.score !== null}
									<span
										class="size-2 shrink-0 rounded-full {country.score >= 70
											? 'bg-success'
											: country.score >= 40
												? 'bg-warning'
												: 'bg-base-content/30'}"
										role="img"
										title={LEVELS[level(country.score)]()}
										aria-label="{LEVELS[level(country.score)]()}: {country.score}"
									></span>
								{/if}
								<IconChevronRight class="size-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
				{#if shownCountries.length === 0}
					<p
						class="mt-3 rounded-xl border border-dashed border-[var(--line)] p-4 text-sm text-[var(--muted)]"
					>
						{m.intelNoCountry()}
					</p>
				{/if}
			</section>

			{#if data.stories && data.stories.stories.length}
				<section class="mt-8" aria-labelledby="intel-stories-title">
					<div class="flex flex-wrap items-end justify-between gap-2">
						<div class="min-w-0">
							<div class="flex items-center gap-2">
								<IconNewspaper class="size-5 text-[var(--accent)]" aria-hidden="true" />
								<h2 id="intel-stories-title" class="i-h2">{m.intelStories()}</h2>
							</div>
							<p class="mt-1 text-sm text-[var(--muted)]">{m.intelStoriesText()}</p>
						</div>
						<p class="text-xs text-[var(--muted)]">
							{m.intelStoryReports({ count: data.stories.reports })}
						</p>
					</div>
					<ul class="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-2">
						{#each data.stories.stories as story (story.firstAt + story.title)}
							<li class="i-story">
								<p class="text-sm leading-snug font-semibold text-[var(--strong)]">{story.title}</p>
								<p class="mt-1 text-xs text-[var(--muted)]">
									{m.intelStoryChannels({ count: story.channels.length })} · {when(story.firstAt)}
								</p>
								<div class="mt-2 flex flex-wrap gap-1.5">
									{#each story.channels as channel (channel.channelId)}
										<a
											class="i-story-channel"
											href={storyLink(channel)}
											target={channel.username ? '_blank' : undefined}
											rel={channel.username ? 'noreferrer' : undefined}
										>
											{#if regionFlag(channel.bias)}
												<span aria-hidden="true">{regionFlag(channel.bias)}</span>
											{/if}
											{channel.name}
										</a>
									{/each}
								</div>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<div class="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
				<section aria-labelledby="intel-feed-title">
					<div class="flex flex-wrap items-end justify-between gap-3">
						<div>
							<h2 id="intel-feed-title" class="i-h2">{m.intelFeedTitle()}</h2>
							<p class="mt-1 text-sm text-[var(--muted)]">{m.intelFeedText()}</p>
						</div>
						<div
							class="inline-flex rounded-xl border border-[var(--line)] bg-[var(--card)] p-1"
							role="group"
							aria-label={m.intelFeedTitle()}
						>
							<button
								type="button"
								class="i-tab"
								aria-pressed={feedTab === 'recent'}
								onclick={() => (feedTab = 'recent')}>{m.intelFeedRecent()}</button
							>
							<button
								type="button"
								class="i-tab"
								aria-pressed={feedTab === 'all'}
								onclick={() => (feedTab = 'all')}>{m.intelFeedAll()}</button
							>
						</div>
					</div>
					<ol class="mt-3 grid grid-cols-1 gap-2">
						{#each feed as row, i (row.channelId)}
							<li class="i-rank">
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

				<section aria-labelledby="intel-reports-title">
					<div class="flex items-center gap-2">
						<IconRadio class="size-5 text-[var(--accent)]" aria-hidden="true" />
						<h2 id="intel-reports-title" class="i-h2">{m.feedReports()}</h2>
					</div>
					<ul class="mt-3 grid grid-cols-1 gap-2">
						{#each reports as line (line.at + line.text)}
							<li class="i-report">
								<p class="flex min-w-0 items-center gap-1 text-xs text-[var(--muted)]">
									<span class="shrink-0" aria-hidden="true">{regionFlag(line.region) ?? ''}</span>
									<span class="min-w-0 truncate font-semibold text-[var(--strong)]"
										>{line.channel}</span
									>
									<span class="shrink-0">· {when(line.at)}</span>
								</p>
								<p class="mt-1 text-sm leading-snug text-[var(--ink)]">{line.text}</p>
							</li>
						{/each}
					</ul>
				</section>
			</div>

			<div class="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				<section class="i-card" aria-labelledby="intel-languages-title">
					<h2 id="intel-languages-title" class="i-h3">{m.intelLanguages()}</h2>
					{#if data.overview.languages.length}
						<ul class="mt-1.5 flex flex-wrap gap-1.5">
							{#each data.overview.languages.slice(0, 8) as row (row.language)}
								<li class="badge badge-sm">
									{row.language || '?'} <span class="tabular-nums opacity-60">{row.sources}</span>
								</li>
							{/each}
						</ul>
					{/if}
					{#if data.overview.categories.length}
						<h3 class="mt-3 text-xs font-bold text-[var(--muted)] uppercase">
							{m.intelCategories()}
						</h3>
						<ul class="mt-1.5 flex flex-wrap gap-1.5">
							{#each data.overview.categories.slice(0, 8) as row (row.category)}
								<li class="badge badge-sm">
									{isCategory(row.category) ? categoryLabel(row.category) : '?'}
									<span class="tabular-nums opacity-60">{row.sources}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</section>

				{#if data.overview.reach.profiled}
					<section class="i-card" aria-labelledby="intel-reach-title">
						<h2 id="intel-reach-title" class="i-h3">{m.intelReach()}</h2>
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
					</section>
				{/if}

				{#if data.overview.untracked.length}
					<section class="i-card" aria-labelledby="intel-untracked">
						<h2 id="intel-untracked" class="i-h3">{m.intelUntracked()}</h2>
						<p class="mt-1 text-xs text-[var(--muted)]">{m.intelUntrackedText()}</p>
						<ul class="mt-2 grid grid-cols-1 gap-1 text-sm">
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
			</div>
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
	.i-eyebrow {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--accent);
	}
	.i-h2 {
		font-size: 1.15rem;
		font-weight: 800;
		letter-spacing: -0.01em;
		color: var(--strong);
	}
	.i-h3 {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.i-live {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--card);
		padding: 0.3rem 0.7rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--muted);
	}
	.i-story {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.9rem 1.05rem;
	}
	.i-story-channel {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		background: var(--bg-2);
		padding: 0.15rem 0.55rem;
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--muted);
		transition:
			color 150ms ease,
			border-color 150ms ease;
	}
	.i-story-channel:hover {
		color: var(--accent);
		border-color: var(--accent);
	}
	.i-card {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem 1.15rem;
	}
	.i-tile {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.75rem 1rem;
	}
	.i-region {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		background: var(--card);
		padding: 0.6rem 0.75rem;
		transition: border-color 150ms ease;
	}
	.i-region:hover {
		border-color: var(--accent);
	}
	.i-flag {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		flex-shrink: 0;
		border-radius: 0.65rem;
		background: var(--bg-2);
		font-size: 1.05rem;
	}
	.i-tab {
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
	.i-tab:hover {
		color: var(--strong);
	}
	.i-tab[aria-pressed='true'] {
		background: var(--accent-soft);
		color: var(--accent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 30%, transparent);
	}
	.i-rank {
		position: relative;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--card);
		padding: 0.5rem 0.75rem;
	}
	.i-report {
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--card);
		padding: 0.6rem 0.75rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.i-tab,
		.i-region {
			transition: none;
		}
	}
</style>
