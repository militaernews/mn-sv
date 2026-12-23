<script lang="ts">
	/** Newsmix in numbers: every section asks one question, answers it in a sentence and leads on
	 *  to the channels, countries and maps behind the figures. */
	import { goto, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconCompare from '~icons/lucide/git-compare';
	import FilterChips from '#lib/FilterChips.svelte';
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

<header class="mb-4">
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.statsTitle()}</h1>
	<p class="mt-1 max-w-2xl text-sm text-[var(--muted)]">{m.statsText()}</p>
</header>

{#if data.loadError || !o}
	<div role="alert" class="sorry">
		<IconCircleAlert class="size-5 shrink-0" aria-hidden="true" />
		<p>{m.nmLoadError()}</p>
		<button type="button" class="nm-pill is-strong" onclick={() => refreshAll()}>
			{m.nmRetry()}
		</button>
	</div>
{:else}
	<ul class="totals">
		{#each totals as total (total.label)}
			<li>
				<a href={total.href}>
					<span class="what">{total.label}</span>
					<strong title={n(total.value)}>{compact(total.value, locale)}</strong>
					<span class="how">{total.note}</span>
				</a>
			</li>
		{/each}
	</ul>

	<nav class="jump" aria-label={m.statsSections()}>
		<FilterChips
			label={m.statsSections()}
			options={sections}
			small
			value={picked ?? current}
			onpick={(id) => (picked = id)}
		/>
	</nav>

	<div class="page">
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
							class="nm-pill is-small mt-3"
							href="/newsmix/compare?a={top[0].channelId}&b={top[1].channelId}"
						>
							<IconCompare class="size-4" aria-hidden="true" />
							{m.statsTopCompare()}
						</a>
					{/if}
				{:else}
					<p class="note">{m.statsNoActivity()}</p>
				{/if}
			</Panel>
		{/if}

		<div class="wide"><Reach id="stats-reach" {ranking} /></div>

		{#if growth.lines.length}
			<div class="wide"><Growth id="stats-audience" {growth} channels={CHANNELS} /></div>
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

		<div class="wide">
			<Panel
				id="stats-links"
				title={m.statsCitations()}
				says={m.statsLinksSays({ mentions: n(o.citations.mentions), links: n(o.citations.links) })}
			>
				<p class="note">{m.statsLinksAsk()}</p>
				<ul class="asks">
					{#each ASKS as ask (ask.id)}
						<li>
							<a class="nm-pill" href="/newsmix/network?ask={ask.id}">
								{ask.title()}
								<IconArrowRight class="size-4" aria-hidden="true" />
							</a>
						</li>
					{/each}
				</ul>
			</Panel>
		</div>

		{#if history === undefined}
			<div class="wide wait" aria-hidden="true"></div>
		{:else if history}
			<div class="wide" id="stats-history">
				<HistoryStrip
					months={history}
					range={data.historyRange}
					onrange={(range) => void setParam('history', range)}
				/>
			</div>
		{/if}
	</div>

	<p class="note mt-5">
		{m.statsNote()}
		{#if o.sources.rated}{m.statsRated({ count: n(o.sources.rated) })}{/if}
	</p>
{/if}

<style>
	.sorry {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		padding: 1.1rem 1.25rem;
		color: var(--strong);
	}
	.sorry p {
		min-width: 0;
		flex: 1 1 14rem;
	}
	.totals {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
	}
	.totals li {
		border: 0 solid color-mix(in srgb, var(--line) 70%, transparent);
	}
	.totals li:nth-child(even) {
		border-left-width: 1px;
	}
	.totals li:nth-child(n + 3) {
		border-top-width: 1px;
	}
	.totals a {
		display: grid;
		height: 100%;
		align-content: start;
		padding: 0.8rem 0.9rem;
		line-height: 1.35;
		transition: background-color 150ms ease;
	}
	.totals a:hover {
		background: color-mix(in srgb, var(--accent) 8%, transparent);
	}
	.totals a:active {
		background: color-mix(in srgb, var(--accent) 14%, transparent);
	}
	.totals a:focus-visible {
		border-radius: 1rem;
		outline: 2px solid var(--accent);
		outline-offset: -3px;
	}
	.what {
		font-size: 0.8rem;
		font-weight: 650;
		color: var(--ink);
	}
	.totals strong {
		font-size: 1.5rem;
		font-weight: 800;
		line-height: 1.25;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.how {
		font-size: 0.78rem;
		color: var(--muted);
	}
	/* Stays in reach while the long page scrolls below it. */
	.jump {
		position: sticky;
		top: calc(var(--site-header, 0px) + 0.4rem);
		z-index: 20;
		overflow: clip;
		margin: 0.9rem -0.25rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--bg-glass);
		padding: 0.35rem 0.4rem;
		backdrop-filter: blur(14px);
	}
	.page {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
	}
	.wide {
		min-width: 0;
		scroll-margin-top: calc(var(--site-header, 4rem) + 4.5rem);
	}
	.wait {
		height: 14rem;
		border-radius: 1.1rem;
		background: color-mix(in srgb, var(--muted) 10%, transparent);
	}
	.note {
		font-size: 0.8rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.page .note {
		margin-top: 0.8rem;
	}
	.asks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 0.6rem;
	}
	.asks a {
		white-space: normal;
		text-align: left;
	}
	@media (width >= 48rem) {
		.totals {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
		.totals li {
			border-top-width: 0 !important;
		}
		.totals li + li {
			border-left-width: 1px;
		}
		.totals a {
			padding: 1rem 1.25rem;
		}
	}
	@media (width >= 64rem) {
		.page {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: start;
			gap: 1.1rem;
		}
		.wide,
		.page > :global(#stats-activity) {
			grid-column: 1 / -1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.totals a {
			transition: none;
		}
	}
</style>
