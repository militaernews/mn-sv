<script lang="ts">
	/** ERR, ERR24 and ER of a channel. The timespan sets both the figures and the chart;
	 * the figure tiles pick what the chart shows. */
	import IconTrendingUp from '~icons/lucide/trending-up';
	import IconTrendingDown from '~icons/lucide/trending-down';
	import IconInfo from '~icons/lucide/info';
	import { m } from '#lib/paraglide/messages.js';
	import type { RankPair } from '#lib/newsmix/compare.js';
	import RankBadges from './RankBadges.svelte';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { TREND_COLOUR, chartDate, spansYears, trend } from '#lib/trend.js';
	import {
		METRICS,
		SPANS,
		change,
		compareSpan,
		group,
		groupingFor,
		linePaths,
		niceMax,
		today,
		window,
		type EngagementDay,
		type Metric,
		type Span
	} from '#lib/newsmix/engagement.js';

	interface Props {
		series: EngagementDay[];
		since: number | null;
		since24: number | null;
		/** Where each figure sits among all channels and its language, for the comparison badges. */
		ranks?: {
			err: RankPair;
			err24: RankPair;
			er: RankPair;
		} | null;
		/** The channel's language, named in the language badge's tooltip. */
		language?: string | null;
	}

	let { series, since, since24, ranks, language }: Props = $props();
	const locale = $derived(localeState.value);
	const uid = $props.id();

	let span = $state<Span>(30);
	let metric = $state<Metric>('err');
	let hover = $state<number | null>(null);

	const short: Record<Metric, () => string> = {
		err: m.nmEngErr,
		err24: m.nmEngErr24,
		er: m.nmEngEr
	};
	const names: Record<Metric, () => string> = {
		err: m.nmEngErrName,
		err24: m.nmEngErr24Name,
		er: m.nmEngErName
	};
	const hints: Record<Metric, () => string> = {
		err: m.nmEngErrHint,
		err24: m.nmEngErr24Hint,
		er: m.nmEngErHint
	};
	const spanLabel = (days: Span) => (days === 365 ? m.nmEngSpanYear() : m.nmEngSpanDays({ days }));

	const pct = (value: number | null) =>
		value == null
			? '—'
			: new Intl.NumberFormat(locale, {
					style: 'percent',
					maximumFractionDigits: value < 1 ? 2 : 1
				}).format(value / 100);
	const signedPct = (value: number) =>
		new Intl.NumberFormat(locale, {
			style: 'percent',
			maximumFractionDigits: 0,
			signDisplay: 'exceptZero'
		}).format(value / 100);

	const end = today();
	const hasData = $derived(series.length > 0);
	const compared = $derived(compareSpan(series, end, span));
	const current = $derived(compared.current);
	const previous = $derived(compared.previous);

	const grouping = $derived(groupingFor(span));
	const points = $derived(group(window(series, end, span), grouping));
	const values = $derived(points.map((point) => point[metric]));
	const defined = $derived(values.filter((value): value is number => value != null));
	const max = $derived(niceMax(Math.max(0, ...defined)));
	const paths = $derived(linePaths(values, max, 300, 100));
	const latestIndex = $derived(values.findLastIndex((value) => value != null));
	const hovered = $derived(hover == null ? null : points[hover]);
	/** The whole chart turns green or red with the change from its first to its last value. */
	const colour = $derived(TREND_COLOUR[trend(values)]);
	const withYear = $derived(spansYears(points.map((point) => point.start)));
	const dateLabel = (seconds: number) => chartDate(seconds, locale, { year: withYear });
	const xOf = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * 100 : 50);
	const yOf = (value: number) => 100 - (Math.max(0, value) / max) * 100;

	/** Close each line segment down to the baseline for the soft area below it. */
	const area = (path: string) => {
		const coords = path.split(' ');
		const first = coords[0].split(',')[0];
		const last = coords.at(-1)!.split(',')[0];
		return `M${first},100 L${coords.join(' L')} L${last},100 Z`;
	};

	function track(event: PointerEvent) {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		if (!points.length || box.width === 0) return;
		const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
		hover = points.length > 1 ? Math.round(ratio * (points.length - 1)) : 0;
	}

	/** Arrow keys walk the points, Home/End jump, Escape clears. */
	function onChartKey(event: KeyboardEvent) {
		if (!points.length) return;
		const at = hover ?? points.length - 1;
		let next: number | null = at;
		if (event.key === 'ArrowLeft') next = Math.max(0, at - 1);
		else if (event.key === 'ArrowRight') next = Math.min(points.length - 1, at + 1);
		else if (event.key === 'Home') next = 0;
		else if (event.key === 'End') next = points.length - 1;
		else if (event.key === 'Escape') next = null;
		else return;
		event.preventDefault();
		hover = next;
	}

	/** What the focused point reads as, for screen readers. */
	const hoverText = $derived(
		hovered && hover != null
			? `${dateLabel(hovered.start)}: ${short[metric]()} ${pct(hovered[metric])}`
			: undefined
	);

	const chartLabel = $derived(
		defined.length
			? m.nmEngChartLabel({
					metric: names[metric](),
					grouping: grouping === 'week' ? m.nmEngWeekly() : m.nmEngDay(),
					count: points.length,
					from: dateLabel(points[0].start),
					to: dateLabel(points[points.length - 1].start),
					latest: pct(values[latestIndex] ?? null)
				})
			: m.nmEngNoLine()
	);
</script>

<section class="tg-panel p-4 sm:p-5" aria-labelledby="{uid}-title">
	<div class="flex flex-wrap items-start justify-between gap-2">
		<div>
			<h2 id="{uid}-title" class="nm-eng-title">{m.nmEngTitle()}</h2>
			<p class="mt-1 text-xs text-base-content/60">{m.nmEngText()}</p>
		</div>
		{#if hasData}
			<div role="group" aria-label={m.nmEngPeriod()} class="join">
				{#each SPANS as days (days)}
					<button
						type="button"
						class="btn btn-sm sm:btn-xs join-item"
						class:btn-active={span === days}
						aria-pressed={span === days}
						title={m.nmEngSpanName({ days })}
						onclick={() => {
							span = days;
							hover = null;
						}}>{spanLabel(days)}</button
					>
				{/each}
			</div>
		{/if}
	</div>

	{#if !hasData}
		<p class="mt-3 text-sm text-base-content/70">{m.nmEngNoData()}</p>
	{:else}
		<!-- Each figure is a button that puts it in the chart below. Phones: one compact row per
		     figure; the explanations are in the Newsmix docs. -->
		<div
			role="group"
			aria-label={m.nmEngMetric()}
			class="mt-3 grid gap-2 sm:mt-4 sm:grid-cols-3 sm:gap-3"
		>
			{#each METRICS as key (key)}
				{const value = $derived(current[key])}
				{const delta = $derived(change(value, previous[key]))}
				{const rank = $derived(ranks?.[key])}
				<button
					type="button"
					class="nm-eng-tile grid grid-cols-[1fr_auto] items-center gap-x-3 text-left sm:block"
					aria-pressed={metric === key}
					onclick={() => (metric = key)}
				>
					<span class="col-start-1 flex min-w-0 items-center gap-1 text-xs text-base-content/60">
						<abbr title={names[key]()} class="font-semibold no-underline">{short[key]()}</abbr>
						<span class="truncate">· {names[key]()}</span>
					</span>
					<span
						class="col-start-2 row-span-2 row-start-1 block font-mono text-xl font-bold tabular-nums sm:mt-1 sm:text-2xl"
					>
						{pct(value)}
					</span>
					<span class="col-start-1 mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
						{#if rank}
							<RankBadges {rank} {language} variant="pill" />
						{/if}
						{#if delta != null}
							<span
								class="inline-flex items-center gap-1"
								class:text-success={delta > 0}
								class:text-error={delta < 0}
							>
								{#if delta > 0}
									<IconTrendingUp class="size-3.5" aria-hidden="true" />
								{:else if delta < 0}
									<IconTrendingDown class="size-3.5" aria-hidden="true" />
								{/if}
								{m.nmEngChange({ change: signedPct(delta), days: span })}
							</span>
						{:else if value == null && key === 'err24'}
							<span class="text-base-content/60">
								{since24 ? m.nmEngSince({ date: dateLabel(since24) }) : m.nmEngCollecting24()}
							</span>
						{:else}
							<span class="text-base-content/50">{m.nmEngNoChange()}</span>
						{/if}
					</span>
					<span class="mt-1 hidden text-xs text-base-content/60 sm:block">{hints[key]()}</span>
				</button>
			{/each}
		</div>
		<p class="mt-2 text-xs text-base-content/50">
			{m.nmEngPosts({ count: full(current.posts, locale) })}
			{#if current.viewsPerPost != null}
				· {m.nmEngViewsPerPost({ count: full(Math.round(current.viewsPerPost), locale) })}
			{/if}
			{#if since}· {m.nmEngSince({ date: dateLabel(since) })}{/if}
		</p>

		<figure class="mt-4 sm:mt-5" style:--nm-trend={colour}>
			{#if defined.length}
				<div class="relative pl-12">
					{#each [1, 0.5, 0] as share (share)}
						<span
							class="absolute left-0 w-11 -translate-y-1/2 pr-1 text-right text-[11px] text-base-content/50 tabular-nums"
							style:top="{(1 - share) * 100}%"
							aria-hidden="true">{pct(max * share)}</span
						>
					{/each}
					<div
						class="relative h-44 touch-pan-y focus:outline-none"
						role="slider"
						aria-label={chartLabel}
						aria-valuemin="0"
						aria-valuemax={Math.max(0, points.length - 1)}
						aria-valuenow={hover ?? points.length - 1}
						aria-valuetext={hoverText}
						tabindex="0"
						onpointermove={track}
						onpointerdown={track}
						onpointerleave={() => (hover = null)}
						onkeydown={onChartKey}
						onblur={() => (hover = null)}
					>
						<svg
							viewBox="0 0 300 100"
							preserveAspectRatio="none"
							class="block h-full w-full overflow-visible"
							role="img"
							aria-label={chartLabel}
						>
							{#each [0, 50, 100] as y (y)}
								<line
									x1="0"
									x2="300"
									y1={y}
									y2={y}
									stroke="currentColor"
									stroke-opacity="0.15"
									vector-effect="non-scaling-stroke"
								/>
							{/each}
							{#each paths as path (path)}
								<path d={area(path)} class="nm-eng-area" />
								<polyline
									points={path}
									pathLength="1"
									fill="none"
									class="nm-eng-line"
									stroke-width="2"
									stroke-linejoin="round"
									vector-effect="non-scaling-stroke"
								/>
							{/each}
						</svg>
						{#each values as value, i (points[i].start)}
							{#if value != null && (i === latestIndex || i === hover || (values[i - 1] == null && values[i + 1] == null))}
								<span
									class="nm-eng-dot"
									style:left="{xOf(i)}%"
									style:top="{yOf(value)}%"
									aria-hidden="true"
								></span>
							{/if}
						{/each}
						{#if hovered && hover != null}
							<span
								class="pointer-events-none absolute inset-y-0 w-px bg-base-content/25"
								style:left="{xOf(hover)}%"
								aria-hidden="true"
							></span>
							<!-- Shifted by its own width share, so it never leaves the chart. -->
							<div
								class="pointer-events-none absolute top-0 z-10 rounded-box border border-base-300 bg-base-100 px-3 py-2 text-xs whitespace-nowrap shadow"
								style:left="{xOf(hover)}%"
								style:transform="translateX(-{xOf(hover)}%)"
								aria-hidden="true"
							>
								<p class="font-semibold">{dateLabel(hovered.start)}</p>
								{#each METRICS as key (key)}
									<p class:font-bold={key === metric}>
										{short[key]()}: <span class="tabular-nums">{pct(hovered[key])}</span>
									</p>
								{/each}
								<p class="text-base-content/60">
									{m.nmEngPosts({ count: full(hovered.posts, locale) })}
								</p>
							</div>
						{/if}
					</div>
					<div
						class="mt-1 flex justify-between text-[11px] text-base-content/50"
						aria-hidden="true"
					>
						<span>{dateLabel(points[0].start)}</span>
						{#if points.length > 1}
							<span>{dateLabel(points[points.length - 1].start)}</span>
						{/if}
					</div>
				</div>
			{:else}
				<p class="rounded-box bg-base-200 px-4 py-8 text-center text-sm text-base-content/60">
					{metric === 'err24' && !since24 ? m.nmEngCollecting24() : m.nmEngNoLine()}
				</p>
			{/if}
		</figure>

		{#if points.length}
			<details class="mt-3 text-sm">
				<summary class="cursor-pointer text-xs text-base-content/70">{m.nmEngTable()}</summary>
				<!-- The scrollable region must be focusable so keyboard users can scroll it. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					class="mt-2 max-h-72 overflow-auto"
					role="region"
					tabindex="0"
					aria-labelledby="{uid}-caption"
				>
					<table class="table-pin-rows table table-xs">
						<caption id="{uid}-caption" class="sr-only">
							{m.nmEngTableCaption({ metric: short.err() })}
						</caption>
						<thead>
							<tr>
								<th scope="col">{m.nmEngPeriodCol()}</th>
								<th scope="col" class="text-right">{m.nmEngPostsCol()}</th>
								{#each METRICS as key (key)}
									<th scope="col" class="text-right"
										><abbr title={names[key]()}>{short[key]()}</abbr></th
									>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each points.toReversed() as point (point.start)}
								<tr>
									<th scope="row" class="font-normal">{dateLabel(point.start)}</th>
									<td class="text-right tabular-nums">{full(point.posts, locale)}</td>
									{#each METRICS as key (key)}
										<td class="text-right tabular-nums">{pct(point[key])}</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		{/if}
	{/if}

	<p class="mt-3 border-t border-base-300/60 pt-3 text-xs">
		<a
			href="/docs/newsmix#{m.nmEngHowAnchor()}"
			class="inline-flex items-center gap-1 text-base-content/60 hover:underline"
			><IconInfo class="size-3.5" aria-hidden="true" />{m.nmEngHow()}</a
		>
	</p>
</section>

<style>
	.nm-eng-title {
		font-size: 0.8125rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: color-mix(in oklab, var(--color-base-content) 65%, transparent);
	}
	.nm-eng-tile {
		border-radius: var(--radius-box);
		border: 1px solid color-mix(in oklab, var(--color-base-300) 60%, transparent);
		background: var(--color-base-200);
		padding: 0.625rem 0.875rem;
	}
	@media (min-width: 640px) {
		.nm-eng-tile {
			padding: 0.875rem 1rem;
		}
	}
	.nm-eng-tile {
		cursor: pointer;
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}
	.nm-eng-tile:hover {
		border-color: color-mix(in oklab, var(--color-base-content) 25%, transparent);
	}
	.nm-eng-tile[aria-pressed='true'] {
		border-color: var(--color-primary);
		background: color-mix(in oklab, var(--color-primary) 10%, var(--color-base-200));
		box-shadow: inset 0 0 0 1px var(--color-primary);
	}
	.nm-eng-tile:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}
	.nm-eng-line {
		stroke: var(--nm-trend);
		/* pathLength="1" normalises the dash so the line draws itself in. */
		animation: nm-eng-draw 650ms cubic-bezier(0.3, 0.7, 0.3, 1) backwards;
	}
	.nm-eng-area {
		fill: color-mix(in oklab, var(--nm-trend) 16%, transparent);
		animation: nm-eng-fade 650ms ease-out backwards;
	}
	@keyframes nm-eng-draw {
		from {
			stroke-dasharray: 1;
			stroke-dashoffset: 1;
		}
		to {
			stroke-dasharray: 1;
			stroke-dashoffset: 0;
		}
	}
	@keyframes nm-eng-fade {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.nm-eng-line,
		.nm-eng-area {
			animation: none;
		}
	}
	.nm-eng-dot {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 9999px;
		background: var(--nm-trend);
		box-shadow: 0 0 0 2px var(--color-base-100);
		transform: translate(-50%, -50%);
		pointer-events: none;
	}
</style>
