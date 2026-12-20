<script lang="ts">
	import { goto, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconArrowRight from '~icons/lucide/arrow-right';
	import SeoHead from '#lib/SeoHead.svelte';
	import LoadingImage from '#lib/LoadingImage.svelte';
	import CountUp from '#lib/CountUp.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { compact, full } from '#lib/newsmix/format.js';
	import { TREND_COLOUR, chartDate, spansYears, trend } from '#lib/trend.js';
	import { regionFlag, regionName } from '#lib/newsmix/regions.js';
	import HistoryStrip from '#lib/newsmix/components/HistoryStrip.svelte';
	import RangePicker from '#lib/RangePicker.svelte';
	import { RANGE_DAYS } from '#lib/ranges.js';
	import { bucketLabel, type HistoryRange } from '#lib/newsmix/history.js';
	import { channelPath } from '#lib/newsmix/links.js';
	import { categoryLabel, isCategory } from '#lib/newsmix/analysis.js';
	import { CHANNELS } from '#lib/projects.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const locale = $derived(localeState.value);
	const o = $derived(data.overview);

	const DAY = 86_400;
	const HOUR = 3_600;
	const POSTS = '#257de0';
	const FORWARDS = '#f47230';

	/** The one-day window counts hours: a single daily bar says nothing. */
	const hourly = $derived(data.range === '24h');
	/** The chosen window in days; all time uses what the API sent. */
	const span = $derived(
		data.range === 'all' ? (o?.daily.length ?? 30) : (RANGE_DAYS[data.range] ?? 30)
	);
	/** The window's buckets, with empty ones filled in so gaps are visible. */
	const days = $derived.by(() => {
		if (!o) return [];
		if (hourly) {
			const byHour = new Map(o.hourly.map((row) => [row.hour, row]));
			const end = Math.floor(Date.now() / 1000 / HOUR) * HOUR;
			return Array.from({ length: 24 }, (_, i) => {
				const day = end - (24 - i) * HOUR;
				const row = byHour.get(day);
				return { day, posts: row?.posts ?? 0, forwards: row?.forwards ?? 0 };
			});
		}
		const byDay = new Map(o.daily.map((row) => [row.day, row]));
		const today = Math.floor(Date.now() / 1000 / DAY) * DAY;
		return Array.from({ length: span }, (_, i) => {
			const day = today - (span - i) * DAY;
			const row = byDay.get(day);
			return { day, posts: row?.posts ?? 0, forwards: row?.forwards ?? 0 };
		});
	});
	const dayMax = $derived(Math.max(1, ...days.map((day) => day.posts)));
	/** Width of one day in the chart's 300-unit viewBox. */
	const step = $derived(300 / Math.max(1, days.length));
	const hasDaily = $derived(days.some((day) => day.posts > 0));
	/** Last seven days, only when the window has seven daily buckets. */
	const week = $derived(
		!hourly && days.length >= 7 ? days.slice(-7).reduce((sum, day) => sum + day.posts, 0) : null
	);
	const monthPosts = $derived(days.reduce((sum, day) => sum + day.posts, 0));
	const monthForwards = $derived(days.reduce((sum, day) => sum + day.forwards, 0));
	const busiest = $derived(
		days.reduce(
			(best, day) => (day.posts > best.posts ? day : best),
			days[0] ?? { day: 0, posts: 0, forwards: 0 }
		)
	);
	const avgPosts = $derived(days.length ? monthPosts / days.length : 0);
	let hoverDay = $state<number | null>(null);
	const hovered = $derived(hoverDay == null ? null : days[hoverDay]);

	const withYear = $derived(spansYears(days.map((day) => day.day)));
	const dateLabel = (seconds: number) =>
		hourly ? bucketLabel(seconds, 'hour', locale) : chartDate(seconds, locale, { year: withYear });

	/** A new query value, keeping the other one: both charts have their own window. */
	function setParam(key: 'range' | 'history', value: string) {
		const params = new URLSearchParams(page.url.search);
		params.set(key, value);
		void goto(`?${params}`, { replace: true, reset: false });
	}

	/** Arrow keys walk the chart, Home/End jump, Escape drops the selection. */
	function onChartKey(event: KeyboardEvent) {
		const last = days.length - 1;
		const at = hoverDay ?? last;
		let next: number | null = at;
		if (event.key === 'ArrowLeft') next = Math.max(0, at - 1);
		else if (event.key === 'ArrowRight') next = Math.min(last, at + 1);
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = last;
		else if (event.key === 'Escape') next = null;
		else return;
		event.preventDefault();
		hoverDay = next;
	}

	let topTab = $state<'recent' | 'all'>('recent');
	const top = $derived(o ? (topTab === 'recent' ? o.topRecent : o.topAll) : []);
	const topMax = $derived(Math.max(1, ...top.map((row) => row.posts)));

	/** Our own channels with a subscriber history, feeds first. */
	const audiences = $derived.by(() => {
		if (!o) return [];
		return CHANNELS.map((channel) => ({ channel, points: o.subscribers[channel.username] ?? [] }))
			.filter((entry) => entry.points.length > 0)
			.sort(
				(a, b) =>
					Number(b.channel.kind === 'feed') - Number(a.channel.kind === 'feed') ||
					(b.points.at(-1)?.[1] ?? 0) - (a.points.at(-1)?.[1] ?? 0)
			);
	});
	function sparkline(points: [number, number][]) {
		if (points.length < 2) return '';
		const values = points.map((point) => point[1]);
		const min = Math.min(...values);
		const max = Math.max(...values);
		const first = points[0][0];
		const span = points.at(-1)![0] - first || 1;
		return points
			.map(([at, value]) => {
				const x = ((at - first) / span) * 100;
				const y = 22 - ((value - min) / (max - min || 1)) * 20;
				return `${x.toFixed(1)},${y.toFixed(1)}`;
			})
			.join(' ');
	}
	const signed = (value: number) => `${value > 0 ? '+' : ''}${full(value, locale)}`;

	/** Engagement ranking: sortable by any figure, best first. */
	type EngagementKey = 'err' | 'err24' | 'er' | 'subscribers';
	const ENGAGEMENT_COLUMNS: { key: EngagementKey; label: () => string; title: () => string }[] = [
		{ key: 'subscribers', label: m.nmSubscribers, title: m.nmSubscribers },
		{ key: 'err', label: m.nmEngErr, title: m.nmEngErrName },
		{ key: 'err24', label: m.nmEngErr24, title: m.nmEngErr24Name },
		{ key: 'er', label: m.nmEngEr, title: m.nmEngErName }
	];
	const ENGAGEMENT_TOP = 15;
	let engagementSort = $state<{ key: EngagementKey; descending: boolean }>({
		key: 'err',
		descending: true
	});
	let engagementAll = $state(false);
	/** The ranking and the history arrive after the page: they are the slow queries. */
	type Ranking = Awaited<PageProps['data']['engagement']>;
	type History = Awaited<PageProps['data']['history']>;
	let engagement = $state<Ranking | null>(null);
	let history = $state<History | undefined>(undefined);
	$effect(() => {
		const pending = data.engagement;
		let live = true;
		void pending.then((value) => {
			if (live) engagement = value;
		});
		return () => (live = false);
	});
	$effect(() => {
		const pending = data.history;
		let live = true;
		void pending.then((value) => {
			if (live) history = value;
		});
		return () => (live = false);
	});
	const engagementRows = $derived.by(() => {
		const { key, descending } = engagementSort;
		const rows = (engagement?.channels ?? []).toSorted((a, b) => {
			// Missing figures always go last.
			const x = a[key];
			const y = b[key];
			if (x == null || y == null) return Number(x == null) - Number(y == null);
			return descending ? y - x : x - y;
		});
		return engagementAll ? rows : rows.slice(0, ENGAGEMENT_TOP);
	});
	function sortEngagement(key: EngagementKey) {
		engagementSort =
			engagementSort.key === key
				? { key, descending: !engagementSort.descending }
				: { key, descending: true };
	}
	const percent = (value: number | null) =>
		value == null
			? '—'
			: new Intl.NumberFormat(locale, {
					style: 'percent',
					maximumFractionDigits: value < 1 ? 2 : 1
				}).format(value / 100);

	const regionLabel = (region: string) =>
		region ? `${regionFlag(region) ?? ''} ${regionName(region, locale)}`.trim() : m.nmNetNoRegion();

	/** Which section the reader is looking at, tracked while scrolling. */
	let activeSection = $state<string | null>(null);
	let navEl = $state<HTMLElement | null>(null);

	onMount(() => {
		let frame = 0;
		// A section becomes current once its heading crosses the reading line.
		const measure = () => {
			frame = 0;
			let current: string | null = sections[0]?.id ?? null;
			for (const { id } of sections) {
				const top = document.getElementById(id)?.getBoundingClientRect().top;
				if (top != null && top <= 160) current = id;
			}
			// At the very bottom the remaining sections never cross the line, so the last wins.
			const root = document.documentElement;
			if (Math.ceil(window.scrollY + window.innerHeight) >= root.scrollHeight - 2) {
				current = sections.at(-1)?.id ?? current;
			}
			activeSection = current;
		};
		const schedule = () => {
			if (!frame) frame = requestAnimationFrame(measure);
		};
		measure();
		window.addEventListener('scroll', schedule, { passive: true });
		window.addEventListener('resize', schedule);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('scroll', schedule);
			window.removeEventListener('resize', schedule);
		};
	});

	// Keep the active chip visible in the sideways-scrolling nav, centred.
	$effect(() => {
		const active = activeSection;
		if (!active || !navEl) return;
		const chip = navEl.querySelector<HTMLElement>(`[data-section="${active}"]`);
		if (!chip) return;
		const left = chip.offsetLeft - navEl.clientWidth / 2 + chip.clientWidth / 2;
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		navEl.scrollTo({ left: Math.max(0, left), behavior: reduced ? 'auto' : 'smooth' });
	});

	/** Rows glide to their new place when a sort or the show-all toggle changes the list. */
	const flipOptions = () =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
			? { duration: 0 }
			: { duration: 320, easing: (t: number) => 1 - Math.pow(1 - t, 3) };
	const channelHref = (row: { channelId: number; username: string | null }) =>
		channelPath(row.channelId, row.username);

	/** Jump links for the long page, in the order the sections appear. */
	const sections = $derived.by(() =>
		o
			? [
					{ id: 'stats-activity', label: m.statsActivity() },
					{ id: 'stats-top', label: m.statsTopSources() },
					{ id: 'stats-feeds', label: m.statsFeeds() },
					{ id: 'stats-engagement', label: m.statsEngagement() },
					...(audiences.length ? [{ id: 'stats-audience', label: m.statsAudience() }] : []),
					{ id: 'stats-coverage', label: m.statsCoverage() },
					{ id: 'stats-links', label: m.statsCitations() },
					...(o.untracked.length ? [{ id: 'stats-untracked', label: m.statsUntracked() }] : [])
				]
			: []
	);
</script>

<SeoHead title={m.statsTitle()} description={m.statsText()} path="/newsmix/stats" />

<header class="mb-4">
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.statsTitle()}</h1>
	<p class="mt-1 text-sm text-base-content/60">{m.statsText()}</p>
</header>
{#if data.loadError || !o}
	<div role="alert" class="alert rounded-box alert-warning">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">{m.nmLoadError()}</span>
		<button type="button" class="btn btn-ghost btn-sm" onclick={() => refreshAll()}>
			{m.nmRetry()}
		</button>
	</div>
{:else}
	<nav
		class="-mt-1 mb-3 flex gap-1 overflow-x-auto pb-1"
		aria-label={m.statsSections()}
		bind:this={navEl}
	>
		{#each sections as section (section.id)}
			<a
				class="btn shrink-0 rounded-full btn-ghost btn-xs"
				class:btn-active={activeSection === section.id}
				href="#{section.id}"
				data-section={section.id}
				aria-current={activeSection === section.id ? 'true' : undefined}
			>
				{section.label}
			</a>
		{/each}
	</nav>
	<dl class="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3 lg:grid-cols-4">
		{#each [{ label: m.statsSources(), value: o.sources.active, note: m.statsSourcesKnown( { total: full(o.sources.total, locale) } ) }, o.reach.profiled ? { label: m.statsAudienceSources(), value: o.reach.subscribers, note: m.statsProfiled( { count: full(o.reach.profiled, locale) } ) } : { label: m.statsFeeds(), value: o.feeds.length, note: m.statsRegionsCount( { count: full(o.sources.regions, locale) } ) }, { label: m.statsPosts(), value: o.posts.total, note: m.statsForwardedCount( { count: full(o.posts.forwarded, locale) } ) }, hasDaily && week != null ? { label: m.statsWeek(), value: week, note: m.statsWeekNote() } : { label: m.statsRegions(), value: o.sources.regions, note: m.statsLanguagesCount( { count: full(o.languages.length, locale) } ) }] as tile (tile.label)}
			<div class="tg-panel p-3 sm:p-4">
				<dt class="text-xs font-semibold text-base-content/60">{tile.label}</dt>
				<dd
					class="mt-0.5 text-xl font-extrabold tabular-nums sm:mt-1 sm:text-3xl"
					title={full(tile.value, locale)}
				>
					<CountUp value={tile.value} format={(n) => compact(n, locale)} />
				</dd>
				<dd class="mt-0.5 text-xs text-base-content/60">{tile.note}</dd>
			</div>
		{/each}
	</dl>

	<section class="tg-panel mt-3 p-4 sm:mt-4" aria-labelledby="stats-activity">
		<div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
			<h2 id="stats-activity" class="text-lg font-bold">
				{data.range === '30d'
					? m.statsActivity()
					: m.statsActivityRange({
							range: data.range === 'all' ? m.rangeAll() : data.range
						})}
			</h2>
			<span class="flex items-center gap-1.5 text-xs">
				<span class="size-2.5 rounded-sm" style:background={POSTS}></span>{m.statsOwnPosts()}
			</span>
			<span class="flex items-center gap-1.5 text-xs">
				<span class="size-2.5 rounded-sm" style:background={FORWARDS}></span>{m.statsForwards()}
			</span>
			<div class="ml-auto">
				<RangePicker
					value={data.range}
					options={data.options}
					onchange={(range) => setParam('range', range)}
				/>
			</div>
		</div>
		{#if hasDaily}
			<div class="mt-3 flex gap-2">
				<!-- Scale down the side, like the reference charts. -->
				<div
					class="flex h-32 w-9 shrink-0 flex-col justify-between text-right text-[10px] text-base-content/50 tabular-nums sm:h-40"
					aria-hidden="true"
				>
					<span>{compact(dayMax, locale)}</span>
					<span>{compact(Math.round(dayMax / 2), locale)}</span>
					<span>0</span>
				</div>
				<div class="relative min-w-0 flex-1">
					<svg
						viewBox="0 0 300 120"
						preserveAspectRatio="none"
						class="block h-32 w-full rounded focus:outline-none sm:h-40"
						role="slider"
						aria-label={m.statsActivity()}
						aria-valuemin="0"
						aria-valuemax={days.length - 1}
						aria-valuenow={hoverDay ?? days.length - 1}
						aria-valuetext={hovered
							? `${dateLabel(hovered.day)}: ${m.statsPublished()} ${full(hovered.posts, locale)}, ${m.statsForwards()} ${full(hovered.forwards, locale)}`
							: undefined}
						tabindex="0"
						onpointerleave={(event) => {
							if (event.pointerType === 'mouse') hoverDay = null;
						}}
						onkeydown={onChartKey}
						onblur={() => (hoverDay = null)}
					>
						{#each [8, 64, 119.5] as y (y)}
							<line
								x1="0"
								x2="300"
								y1={y}
								y2={y}
								stroke="currentColor"
								stroke-opacity={y === 119.5 ? 0.2 : 0.1}
								vector-effect="non-scaling-stroke"
							/>
						{/each}
						{#each days as day, i (day.day)}
							{const own = $derived(Math.max(0, day.posts - day.forwards))}
							{const h = $derived((own / dayMax) * 112)}
							{const f = $derived((Math.min(day.forwards, day.posts) / dayMax) * 112)}
							<!-- Forwards are part of the posts, so they stack on the own posts. -->
							<g
								onpointerenter={() => (hoverDay = i)}
								onpointerdown={() => (hoverDay = i)}
								role="presentation"
								style:--delay="{Math.min(i, 48) * 14}ms"
								opacity={hoverDay == null || hoverDay === i ? 1 : 0.45}
							>
								<rect x={i * step} y="0" width={step} height="120" fill="transparent" />
								<g class="nm-day-bar">
									<rect
										x={i * step + step * 0.15}
										y={120 - h}
										width={step * 0.7}
										height={h}
										fill={POSTS}
									/>
									<rect
										x={i * step + step * 0.15}
										y={120 - h - f}
										width={step * 0.7}
										height={f}
										fill={FORWARDS}
									/>
								</g>
							</g>
						{/each}
					</svg>
					{#if hovered}
						<!-- Shifted by its own width share, so it never leaves the chart. -->
						<div
							aria-hidden="true"
							class="pointer-events-none absolute top-0 z-10 rounded-box border border-base-300 bg-base-100 px-3 py-2 text-xs whitespace-nowrap shadow"
							style:left="{((hoverDay! + 0.5) / days.length) * 100}%"
							style:transform="translateX(-{((hoverDay! + 0.5) / days.length) * 100}%)"
						>
							<p class="font-semibold">{dateLabel(hovered.day)}</p>
							<p>
								{m.statsOwnPosts()}:
								<b class="text-[#257de0] tabular-nums"
									>{full(Math.max(0, hovered.posts - hovered.forwards), locale)}</b
								>
							</p>
							<p>
								{m.statsForwards()}:
								<b class="text-[#f47230] tabular-nums">{full(hovered.forwards, locale)}</b>
							</p>
							<p>
								{m.statsPublished()}:
								<b class="tabular-nums">{full(hovered.posts, locale)}</b>
							</p>
						</div>
					{/if}
					<div class="mt-1 flex justify-between text-[11px] text-base-content/50">
						<span>{dateLabel(days[0].day)}</span>
						<span>{dateLabel(days[days.length - 1].day)}</span>
					</div>
				</div>
			</div>
		{:else}
			<p class="mt-3 text-sm text-base-content/60">{m.statsNoActivity()}</p>
		{/if}
		{#if hasDaily && o.reach.forwardShare != null}
			<p class="mt-2 text-xs text-base-content/50">
				{m.statsForwardShare({ share: Math.round(o.reach.forwardShare * 100) })}
			</p>
		{/if}
		{#if hasDaily}
			<dl class="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-4">
				{#each [{ label: m.statsMonthPosts(), value: full(monthPosts, locale) }, { label: m.statsMonthForwards(), value: full(monthForwards, locale) }, { label: hourly ? m.statsBusiestHour() : m.statsBusiestDay(), value: `${full(busiest.posts, locale)} · ${dateLabel(busiest.day)}` }, { label: hourly ? m.statsAvgHour() : m.statsAvgDay(), value: avgPosts.toFixed(1) }] as cell (cell.label)}
					<div class="rounded-lg bg-base-200 p-2">
						<dt class="text-base-content/60">{cell.label}</dt>
						<dd class="font-bold tabular-nums">{cell.value}</dd>
					</div>
				{/each}
			</dl>
		{/if}
	</section>

	{#if history === undefined}
		<div class="tg-panel mt-3 h-44 animate-pulse sm:mt-4" aria-hidden="true"></div>
	{:else if history}
		<div class="mt-3 sm:mt-4">
			<HistoryStrip
				months={history}
				range={data.historyRange}
				onrange={(range: HistoryRange) => setParam('history', range)}
			/>
		</div>
	{/if}

	<div class="mt-3 grid grid-cols-1 gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-2">
		<section class="tg-panel min-w-0 p-4" aria-labelledby="stats-top">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 id="stats-top" class="text-lg font-bold">{m.statsTopSources()}</h2>
				<div role="tablist" class="tabs-box tabs tabs-sm sm:tabs-xs">
					<button
						type="button"
						role="tab"
						class="tab"
						class:tab-active={topTab === 'recent'}
						aria-selected={topTab === 'recent'}
						onclick={() => (topTab = 'recent')}>{m.statsLast30()}</button
					>
					<button
						type="button"
						role="tab"
						class="tab"
						class:tab-active={topTab === 'all'}
						aria-selected={topTab === 'all'}
						onclick={() => (topTab = 'all')}>{m.statsAllTime()}</button
					>
				</div>
			</div>
			{#if top.length}
				<ol class="mt-2 space-y-0.5 sm:mt-3 sm:space-y-1">
					{#each top as row, i (row.channelId)}
						<li class="text-sm" animate:flip={flipOptions()}>
							<a href={channelHref(row)} class="flex items-center gap-2 py-1 hover:underline">
								<span class="w-4 text-xs text-base-content/50">{i + 1}</span>
								<span class="min-w-0 flex-1 truncate">
									{#if row.bias}<span aria-hidden="true">{regionFlag(row.bias)}</span>{/if}
									{row.name}
								</span>
								<span class="text-xs text-base-content/70 tabular-nums"
									>{full(row.posts, locale)}</span
								>
							</a>
							<div class="mt-0.5 ml-6 h-1 rounded-full bg-base-200">
								<div
									class="nm-top-bar h-1 rounded-full"
									style:width="{(row.posts / topMax) * 100}%"
									style:background={POSTS}
									style:--delay="{Math.min(i, 12) * 35}ms"
								></div>
							</div>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="mt-3 text-sm text-base-content/60">{m.statsNoActivity()}</p>
			{/if}
		</section>

		<section class="tg-panel min-w-0 p-4" aria-labelledby="stats-feeds">
			<h2 id="stats-feeds" class="text-lg font-bold">{m.statsFeeds()}</h2>
			<div class="mt-2 overflow-x-auto">
				<table class="table table-xs sm:table-sm">
					<thead>
						<tr>
							<th>{m.statsFeed()}</th>
							<th class="text-right">{m.statsSources()}</th>
							<th class="text-right">{m.statsForwarded()}</th>
						</tr>
					</thead>
					<tbody>
						{#each o.feeds as feed (feed.channelId)}
							<tr>
								<td class="max-w-48 truncate">{feed.name}</td>
								<td class="text-right tabular-nums">{full(feed.sources, locale)}</td>
								<td class="text-right tabular-nums">{full(feed.posts, locale)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	</div>

	<section class="tg-panel mt-3 p-4 sm:mt-4" aria-labelledby="stats-engagement">
		<h2 id="stats-engagement" class="text-lg font-bold">{m.statsEngagement()}</h2>
		<p class="mt-1 text-xs text-base-content/60">
			{m.statsEngagementText({ days: engagement?.days ?? 30 })}
		</p>
		{#if !engagement}
			<div class="mt-3 h-48 animate-pulse rounded-lg bg-base-200" aria-hidden="true"></div>
		{:else if engagement.channels.length}
			<!-- The scrollable region must be focusable so keyboard users can scroll it. -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div
				class="mt-2 overflow-x-auto"
				role="region"
				tabindex="0"
				aria-labelledby="stats-engagement-caption"
			>
				<table class="table min-w-md table-xs sm:table-sm">
					<caption id="stats-engagement-caption" class="sr-only">
						{m.statsEngagementCaption({ days: engagement.days })}
					</caption>
					<thead>
						<tr>
							<th scope="col" class="w-6">#</th>
							<th scope="col">{m.statsChannel()}</th>
							{#each ENGAGEMENT_COLUMNS as column (column.key)}
								<th
									scope="col"
									class="p-0 text-right"
									aria-sort={engagementSort.key === column.key
										? engagementSort.descending
											? 'descending'
											: 'ascending'
										: undefined}
								>
									<button
										type="button"
										class="inline-flex min-h-6 w-full items-center justify-end gap-1 px-3 py-1.5 font-semibold hover:text-base-content focus-visible:outline-2 focus-visible:outline-primary"
										title={column.title()}
										onclick={() => sortEngagement(column.key)}
									>
										{column.label()}
										<span aria-hidden="true" class="w-2 text-[10px]">
											{engagementSort.key === column.key
												? engagementSort.descending
													? '▼'
													: '▲'
												: ''}
										</span>
									</button>
								</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each engagementRows as row, i (row.channelId)}
							<tr animate:flip={flipOptions()}>
								<td class="text-xs text-base-content/50 tabular-nums">{i + 1}</td>
								<td>
									<a
										href={channelHref(row)}
										class="block max-w-[11rem] truncate hover:underline sm:max-w-[16rem]"
										title={row.name}
									>
										{#if row.bias}<span aria-hidden="true">{regionFlag(row.bias)}</span>{/if}
										{row.name}
									</a>
								</td>
								<td class="text-right tabular-nums">
									{row.subscribers == null ? '—' : compact(row.subscribers, locale)}
								</td>
								<td class="text-right font-semibold tabular-nums">{percent(row.err)}</td>
								<td class="text-right tabular-nums">{percent(row.err24)}</td>
								<td class="text-right tabular-nums">{percent(row.er)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if engagement.channels.length > ENGAGEMENT_TOP}
				<button
					type="button"
					class="btn mt-2 btn-ghost btn-sm"
					aria-expanded={engagementAll}
					onclick={() => (engagementAll = !engagementAll)}
				>
					{engagementAll
						? m.statsShowFewer()
						: m.statsShowAll({ count: full(engagement.channels.length, locale) })}
				</button>
			{/if}
		{:else}
			<p class="mt-3 text-sm text-base-content/60">{m.statsEngagementEmpty()}</p>
		{/if}
	</section>

	{#if audiences.length}
		<section class="tg-panel mt-3 p-4 sm:mt-4" aria-labelledby="stats-audience">
			<h2 id="stats-audience" class="text-lg font-bold">{m.statsAudience()}</h2>
			<p class="mt-1 text-xs text-base-content/60">{m.statsAudienceText()}</p>
			<ul class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each audiences as { channel, points }, index (channel.username)}
					{const last = $derived(points.at(-1)![1])}
					{const change = $derived(last - points[0][1])}
					<li>
						<a
							href={channel.url ?? `https://t.me/${channel.username}`}
							target="_blank"
							rel="noopener noreferrer"
							class="block rounded-lg bg-base-200 p-3 transition-colors hover:bg-base-300"
						>
							<div class="flex items-center gap-2">
								<LoadingImage
									src="/img/channels/{channel.username}.webp"
									alt=""
									width="28"
									height="28"
									loading="lazy"
									class="size-7 shrink-0 rounded-full object-cover"
								/>
								<span class="min-w-0 flex-1 truncate text-sm font-semibold"
									><span aria-hidden="true">{channel.flag}</span>
									{channel.language[locale === 'de' ? 'de' : 'en']}</span
								>
								<span class="text-sm font-bold tabular-nums">{full(last, locale)}</span>
							</div>
							<p class="mt-0.5 text-xs text-base-content/60">
								@{channel.username} · {m.statsChange30({ change: signed(change) })}
							</p>
							{#if points.length > 1}
								<svg
									viewBox="0 0 100 24"
									preserveAspectRatio="none"
									class="mt-1 h-8 w-full"
									aria-hidden="true"
								>
									<polyline
										class="nm-spark"
										style:--delay="{index * 60}ms"
										points={sparkline(points)}
										pathLength="1"
										fill="none"
										stroke={TREND_COLOUR[trend(points.map((point) => point[1]))]}
										stroke-width="2"
										vector-effect="non-scaling-stroke"
									/>
								</svg>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<div class="mt-3 grid grid-cols-1 gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-2">
		<section class="tg-panel min-w-0 p-4" aria-labelledby="stats-coverage">
			<h2 id="stats-coverage" class="text-lg font-bold">{m.statsCoverage()}</h2>
			<h3 class="mt-3 text-xs font-bold tracking-wide text-base-content/60 uppercase">
				{m.statsRegions()}
			</h3>
			<ul class="mt-1 flex flex-wrap gap-1.5">
				{#each o.regions as row (row.region)}
					<li>
						<a
							class="badge badge-sm transition-colors hover:bg-primary hover:text-primary-content"
							href="/newsmix?region={encodeURIComponent(row.region)}"
							title={m.statsOpenRegion({ region: regionLabel(row.region) })}
						>
							{regionLabel(row.region)}
							<span class="tabular-nums opacity-60">{row.sources}</span>
						</a>
					</li>
				{/each}
			</ul>
			<h3 class="mt-3 text-xs font-bold tracking-wide text-base-content/60 uppercase">
				{m.statsLanguages()}
			</h3>
			<ul class="mt-1 flex flex-wrap gap-1.5">
				{#each o.languages as row (row.language)}
					<li>
						{#if row.language}
							<a
								class="badge badge-sm transition-colors hover:bg-primary hover:text-primary-content"
								href="/newsmix/language/{encodeURIComponent(row.language)}"
								title={m.statsOpenLanguage({ language: row.language })}
							>
								{row.language}
								<span class="tabular-nums opacity-60">{row.sources}</span>
							</a>
						{:else}
							<span class="badge badge-sm">
								{m.statsUnknown()}
								<span class="tabular-nums opacity-60">{row.sources}</span>
							</span>
						{/if}
					</li>
				{/each}
			</ul>
			{#if o.categories.some((row) => row.category)}
				<h3 class="mt-3 text-xs font-bold tracking-wide text-base-content/60 uppercase">
					{m.statsCategories()}
				</h3>
				<ul class="mt-1 flex flex-wrap gap-1.5">
					{#each o.categories as row (row.category)}
						<li class="badge badge-sm">
							{isCategory(row.category) ? categoryLabel(row.category) : m.statsUnknown()}
							<span class="tabular-nums opacity-60">{row.sources}</span>
						</li>
					{/each}
				</ul>
				<p class="mt-2 text-xs text-base-content/60">
					{m.statsOfficial({ count: full(o.sources.official, locale) })}
				</p>
			{/if}
		</section>

		<section class="tg-panel min-w-0 p-4" aria-labelledby="stats-links">
			<h2 id="stats-links" class="text-lg font-bold">{m.statsCitations()}</h2>
			<dl class="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
				{#each [{ label: m.statsMentions(), value: o.citations.mentions }, { label: m.statsLinks(), value: o.citations.links }, { label: m.statsCited(), value: o.citations.cited }] as cell (cell.label)}
					<div class="rounded-lg bg-base-200 p-3">
						<dt class="text-base-content/60">{cell.label}</dt>
						<dd class="text-lg font-bold tabular-nums">
							<CountUp value={cell.value} format={(n) => full(Math.round(n), locale)} />
						</dd>
					</div>
				{/each}
			</dl>
			<p class="mt-3 text-xs text-base-content/60">
				{m.statsRated({ count: full(o.sources.rated, locale) })}
			</p>
			<a href="/newsmix/network" class="btn mt-3 btn-primary btn-sm">
				{m.statsOpenNetwork()}
				<IconArrowRight class="size-4" aria-hidden="true" />
			</a>
		</section>
	</div>

	{#if o.untracked.length}
		<section class="tg-panel mt-3 p-4 sm:mt-4" aria-labelledby="stats-untracked">
			<h2 id="stats-untracked" class="text-lg font-bold">{m.statsUntracked()}</h2>
			<p class="mt-1 text-xs text-base-content/60">{m.statsUntrackedText()}</p>
			<div class="mt-2 overflow-x-auto">
				<table class="table table-xs sm:table-sm">
					<thead>
						<tr>
							<th>{m.statsChannel()}</th>
							<th class="text-right">{m.statsForwards()}</th>
							<th class="text-right">{m.statsMentions()}</th>
							<th class="text-right">{m.statsSources()}</th>
						</tr>
					</thead>
					<tbody>
						{#each o.untracked as row (row.channelId)}
							<tr>
								<td class="max-w-56 truncate">
									{#if row.username}
										<a
											class="link"
											href="https://t.me/{row.username}"
											rel="noopener noreferrer"
											target="_blank">{row.title}</a
										>
									{:else}
										{row.title}
									{/if}
								</td>
								<td class="text-right tabular-nums">{full(row.forwards, locale)}</td>
								<td class="text-right tabular-nums">{full(row.mentions, locale)}</td>
								<td class="text-right tabular-nums">{full(row.sources, locale)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}

	<p class="mt-4 text-xs text-base-content/50">{m.statsNote()}</p>
{/if}

<style>
	.nm-top-bar {
		transform-origin: left;
		animation: nm-top-grow 560ms cubic-bezier(0.2, 0.9, 0.25, 1.15) backwards;
		animation-delay: var(--delay);
	}
	@keyframes nm-top-grow {
		from {
			transform: scaleX(0);
		}
	}
	/* The daily bars rise from the baseline, each a beat after the previous one. */
	.nm-day-bar {
		transform-box: fill-box;
		transform-origin: bottom;
		animation: nm-day-rise 480ms cubic-bezier(0.2, 0.9, 0.25, 1.1) backwards;
		animation-delay: var(--delay, 0ms);
		transition: opacity 140ms ease-out;
	}
	@keyframes nm-day-rise {
		from {
			transform: scaleY(0);
		}
	}
	/* Sparklines draw themselves in; pathLength="1" normalises the dash to the whole line. */
	.nm-spark {
		animation: nm-spark-draw 900ms ease-out backwards;
		animation-delay: var(--delay, 0ms);
	}
	@keyframes nm-spark-draw {
		from {
			stroke-dasharray: 1;
			stroke-dashoffset: 1;
		}
		to {
			stroke-dasharray: 1;
			stroke-dashoffset: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nm-top-bar,
		.nm-day-bar,
		.nm-spark {
			animation: none;
		}
	}
</style>
