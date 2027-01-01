<script lang="ts">
	/** Newsmix in numbers: every section asks one question, answers it in a sentence and leads on
	 *  to the channels, countries and maps behind the figures. */
	import { goto, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCompare from '~icons/lucide/git-compare';
	import FilterChips from '#lib/FilterChips.svelte';
	import Notice from '#lib/Notice.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import { CHANNELS } from '#lib/projects.js';
	import { RANGE_DAYS } from '#lib/ranges.js';
	import HistoryStrip from '#lib/newsmix/components/HistoryStrip.svelte';
	import { compact, full } from '#lib/newsmix/format.js';
	import { channelPath } from '#lib/newsmix/links.js';
	import { regionFlag } from '#lib/newsmix/regions.js';
	import Activity from '#lib/newsmix/stats/Activity.svelte';
	import Bars from '#lib/newsmix/stats/Bars.svelte';
	import Growth from '#lib/newsmix/stats/Growth.svelte';
	import Outside from '#lib/newsmix/stats/Outside.svelte';
	import Panel from '#lib/newsmix/stats/Panel.svelte';
	import Reach from '#lib/newsmix/stats/Reach.svelte';
	import Where from '#lib/newsmix/stats/Where.svelte';
	import { DAY, HOUR, growthOf, slotsOf } from '#lib/newsmix/stats/figures.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const locale = $derived(localeState.value);
	const n = (value: number) => full(value, locale);
	const o = $derived(data.overview);

	/** The full hours or days of the window, silent ones included. */
	const slots = $derived.by(() => {
		if (!o) return [];
		if (data.range === '24h') {
			return slotsOf(
				o.hourly.map(({ hour, ...row }) => ({ at: hour, ...row })),
				Math.floor(data.now / HOUR) * HOUR,
				24,
				HOUR
			);
		}
		const today = Math.floor(data.now / DAY) * DAY;
		const days =
			data.range === 'all' ? (today - (o.daily[0]?.day ?? today)) / DAY : RANGE_DAYS[data.range];
		return slotsOf(
			o.daily.map(({ day, ...row }) => ({ at: day, ...row })),
			today,
			days,
			DAY
		);
	});

	/** A new value in the address, keeping the other one: both charts have their own window. */
	function setParam(key: 'range' | 'history', value: string) {
		const params = new URLSearchParams(page.url.search);
		params.set(key, value);
		return goto(`?${params}`, { replace: true, reset: false });
	}

	// The ranking and the history are slow queries and arrive after the page. The last answer
	// stays until the next one is there.
	type Ranking = Awaited<PageProps['data']['engagement']>;
	type History = Awaited<PageProps['data']['history']>;
	let ranking = $state.raw<Ranking | null>(null);
	let history = $state.raw<History | undefined>(undefined);
	$effect(() => {
		let live = true;
		void data.engagement.then((value) => {
			if (live) ranking = value;
		});
		return () => (live = false);
	});
	$effect(() => {
		let live = true;
		void data.history.then((value) => {
			if (live) history = value;
		});
		return () => (live = false);
	});

	/** The figures that hardly change, each with the place where they can be looked into. */
	const totals = $derived(
		o
			? [
					{
						label: m.statsSources(),
						value: o.sources.active,
						note: m.statsSourcesKnown({ total: n(o.sources.total) }),
						href: '/newsmix'
					},
					o.reach.profiled
						? {
								label: m.statsAudienceSources(),
								value: o.reach.subscribers,
								note: m.statsProfiled({ count: n(o.reach.profiled) }),
								href: '/newsmix?sort=subscribers'
							}
						: {
								label: m.statsRegions(),
								value: o.sources.regions,
								note: m.statsLanguagesCount({ count: n(o.languages.length) }),
								href: '#stats-where'
							},
					{
						label: m.statsPosts(),
						value: o.posts.total,
						note: m.statsForwardedCount({ count: n(o.posts.forwarded) }),
						href: '/newsmix?sort=posts'
					},
					{
						label: m.statsCitations(),
						value: o.citations.links,
						note: `${m.statsCited()}: ${n(o.citations.cited)}`,
						href: '/newsmix/network'
					}
				]
			: []
	);

	let ever = $state<'recent' | 'all'>('recent');
	const top = $derived(o ? (ever === 'recent' ? o.topRecent : o.topAll) : []);
	const lasting = $derived(new Set(o?.topAll.map((row) => row.channelId)));
	const topSays = $derived.by(() => {
		const first = top[0];
		if (!first) return null;
		const values = { name: first.name, count: n(first.posts) };
		return ever === 'recent'
			? m.statsTopSays({ ...values, perDay: n(Math.round(first.posts / 30)) })
			: m.statsTopSaysAll(values);
	});

	const growth = $derived(
		growthOf(
			o?.subscribers ?? {},
			CHANNELS.map((channel) => channel.username)
		)
	);
	const feeds = $derived((o?.feeds ?? []).toSorted((a, b) => b.sources - a.sources));

	/** Jump links for the long page, in the order of the sections. */
	const sections = $derived(
		o
			? [
					{ id: 'stats-activity', label: m.statsByPosts() },
					{ id: 'stats-where', label: m.statsCoverage() },
					...(o.topAll.length || o.topRecent.length
						? [{ id: 'stats-top', label: m.statsTopSources() }]
						: []),
					{ id: 'stats-reach', label: m.statsEngagement() },
					...(growth.lines.length ? [{ id: 'stats-audience', label: m.statsAudience() }] : []),
					...(feeds.length ? [{ id: 'stats-feeds', label: m.statsFeeds() }] : []),
					...(o.untracked.length ? [{ id: 'stats-outside', label: m.statsUntracked() }] : []),
					{ id: 'stats-links', label: m.statsCitations() },
					...(history ? [{ id: 'stats-history', label: m.nmHistoryTitle() }] : [])
				].map((section) => ({ ...section, href: `#${section.id}` }))
			: []
	);

	/** The section being read: the last one whose top has passed the line below the bar. */
	let current = $state('stats-activity');
	/** The section that was jumped to stays marked until the reader moves on. */
	let picked = $state<string | null>(null);
	const release = () => (picked = null);
	onMount(() => {
		let frame = 0;
		const measure = () => {
			frame = 0;
			let id = sections[0]?.id ?? current;
			let top = -Infinity;
			for (const section of sections) {
				const edge = document.getElementById(section.id)?.getBoundingClientRect().top;
				// Of two sections side by side the first one counts.
				if (edge === undefined || edge > window.innerHeight * 0.32 || edge < top + 1) continue;
				id = section.id;
				top = edge;
			}
			// The last sections never reach the line at the very end of the page.
			const { scrollHeight } = document.documentElement;
			if (Math.ceil(window.scrollY + window.innerHeight) >= scrollHeight - 2)
				id = sections.at(-1)?.id ?? id;
			current = id;
		};
		const schedule = () => (frame ||= requestAnimationFrame(measure));
		measure();
		window.addEventListener('scroll', schedule, { passive: true });
		window.addEventListener('resize', schedule);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('scroll', schedule);
			window.removeEventListener('resize', schedule);
		};
	});

	const ASKS = [
		{ id: 'cited', title: m.nmAskCited },
		{ id: 'small', title: m.nmAskSmall },
		{ id: 'bridges', title: m.nmAskBridges },
		{ id: 'outside', title: m.nmAskOutside }
	];
</script>

<svelte:window
	onwheel={release}
	ontouchmove={release}
	onpointerdown={release}
	onkeydown={release}
/>

<SeoHead title={m.statsTitle()} description={m.statsText()} path="/newsmix/stats" />

<PageHeader title={m.statsTitle()} lead={m.statsText()} />

{#if data.loadError || !o}
	<div class="mb-4">
		<Notice text={m.nmLoadError()}>
			<button
				type="button"
				class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-2"
				onclick={() => refreshAll()}
			>
				{m.nmRetry()}
			</button>
		</Notice>
	</div>
{:else}
	<ul
		class="grid grid-cols-2 overflow-clip rounded-[1.1rem] border border-line bg-card [&>li]:border-0 [&>li]:border-solid [&>li]:border-[color-mix(in_srgb,var(--line)_70%,transparent)] [&>li:nth-child(even)]:border-l [&>li:nth-child(n+3)]:border-t md:grid-cols-4 md:[&>li]:border-t-0! md:[&>li+li]:border-l"
	>
		{#each totals as total (total.label)}
			<li>
				<a
					class="grid h-full content-start px-[0.9rem] py-[0.8rem] leading-[1.35] transition-[background-color] duration-150 ease-[ease] hover:[background-color:color-mix(in_srgb,var(--accent)_8%,transparent)] active:[background-color:color-mix(in_srgb,var(--accent)_14%,transparent)] focus-visible:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-accent md:px-5 md:py-4 motion-reduce:transition-none"
					href={total.href}
				>
					<span class="text-[0.8rem] [font-weight:650] text-ink">{total.label}</span>
					<strong
						class="text-2xl font-extrabold leading-[1.25] tabular-nums text-strong"
						title={n(total.value)}>{compact(total.value, locale)}</strong
					>
					<span class="text-[0.78rem] text-muted">{total.note}</span>
				</a>
			</li>
		{/each}
	</ul>

	<nav
		class="sticky top-[var(--sticky-top)] z-20 -mx-1 my-[0.9rem] overflow-clip rounded-full border border-line bg-glass px-[0.4rem] py-[0.35rem] backdrop-blur-[14px]"
		aria-label={m.statsSections()}
	>
		<FilterChips
			label={m.statsSections()}
			options={sections}
			small
			value={picked ?? current}
			onpick={(id) => (picked = id)}
		/>
	</nav>

	<div
		class="grid grid-cols-[minmax(0,1fr)] gap-[0.9rem] lg:grid-cols-2 lg:items-start lg:gap-[1.1rem] lg:[&>:first-child]:col-span-full"
	>
		<Activity
			id="stats-activity"
			{slots}
			range={data.range}
			options={data.options}
			before={data.before}
			onrange={(range) => setParam('range', range)}
		/>

		<Where id="stats-where" overview={o} />

		{#if o.topAll.length || o.topRecent.length}
			{#snippet choices()}
				<FilterChips
					label={m.rangeLabel()}
					options={[
						{ id: 'recent', label: m.statsLast30() },
						{ id: 'all', label: m.statsAllTime() }
					]}
					small
					bind:value={ever}
				/>
			{/snippet}
			<Panel id="stats-top" title={m.statsTopSources()} says={topSays} {choices}>
				{#if top.length}
					<Bars
						places
						rows={top.map((row) => ({
							id: row.channelId,
							label: row.name,
							flag: regionFlag(row.bias),
							value: row.posts,
							note:
								ever === 'recent' && lasting.size && !lasting.has(row.channelId)
									? m.statsTopNew()
									: null,
							href: channelPath(row.channelId, row.username)
						}))}
					/>
					{#if top.length > 1}
						<a
							class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-3"
							href="/newsmix/compare?a={top[0].channelId}&b={top[1].channelId}"
						>
							<IconCompare class="size-4" aria-hidden="true" />
							{m.statsTopCompare()}
						</a>
					{/if}
				{:else}
					<p class="mt-[0.8rem] text-[0.8rem] leading-[1.5] text-muted">{m.statsNoActivity()}</p>
				{/if}
			</Panel>
		{/if}

		<div class="min-w-0 [scroll-margin-top:calc(var(--sticky-top)+3.5rem)] lg:col-span-full">
			<Reach id="stats-reach" {ranking} />
		</div>

		{#if growth.lines.length}
			<div class="min-w-0 [scroll-margin-top:calc(var(--sticky-top)+3.5rem)] lg:col-span-full">
				<Growth id="stats-audience" {growth} channels={CHANNELS} />
			</div>
		{/if}

		{#if feeds.length}
			<Panel
				id="stats-feeds"
				title={m.statsFeeds()}
				says={m.statsFeedsSays({ name: feeds[0].name, count: n(feeds[0].sources) })}
			>
				<Bars
					rows={feeds.map((feed) => ({
						id: feed.channelId,
						label: feed.name,
						value: feed.sources,
						note: `${m.statsForwarded()}: ${n(feed.posts)}`,
						href: `/newsmix/network?channel=${feed.channelId}`,
						title: m.statsFeedsOpen({ name: feed.name })
					}))}
				/>
			</Panel>
		{/if}

		{#if o.untracked.length}
			<Outside id="stats-outside" rows={o.untracked} member={data.member} />
		{/if}

		<div class="min-w-0 [scroll-margin-top:calc(var(--sticky-top)+3.5rem)] lg:col-span-full">
			<Panel
				id="stats-links"
				title={m.statsCitations()}
				says={m.statsLinksSays({ mentions: n(o.citations.mentions), links: n(o.citations.links) })}
			>
				<p class="mt-[0.8rem] text-[0.8rem] leading-[1.5] text-muted">{m.statsLinksAsk()}</p>
				<ul class="mt-[0.6rem] flex flex-wrap gap-2">
					{#each ASKS as ask (ask.id)}
						<li>
							<a
								class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 whitespace-normal text-left"
								href="/newsmix/network?ask={ask.id}"
							>
								{ask.title()}
								<IconArrowRight class="size-4" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</Panel>
		</div>

		{#if history === undefined}
			<div
				class="min-w-0 h-56 animate-pulse rounded-[0.6rem] bg-page-2 [scroll-margin-top:calc(var(--sticky-top)+3.5rem)] lg:col-span-full motion-reduce:animate-none"
				role="status"
			>
				<span class="sr-only">{m.geoLoading()}</span>
			</div>
		{:else if history}
			<div
				class="min-w-0 [scroll-margin-top:calc(var(--sticky-top)+3.5rem)] lg:col-span-full"
				id="stats-history"
			>
				<HistoryStrip
					months={history}
					range={data.historyRange}
					onrange={(range) => void setParam('history', range)}
				/>
			</div>
		{/if}
	</div>

	<p class="mt-5 text-[0.8rem] leading-[1.5] text-muted">
		{m.statsNote()}
		{#if o.sources.rated}{m.statsRated({ count: n(o.sources.rated) })}{/if}
	</p>
{/if}
