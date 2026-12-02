<script lang="ts">
	import IconTrendingUp from '~icons/lucide/trending-up';
	import IconTrendingDown from '~icons/lucide/trending-down';
	import IconInfo from '~icons/lucide/info';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import {
		METRICS,
		change,
		group,
		linePaths,
		niceMax,
		type EngagementDay,
		type EngagementFigures,
		type Grouping,
		type Metric
	} from '#lib/newsmix/engagement.js';

	interface Props {
		series: EngagementDay[];
		since: number | null;
		since24: number | null;
		summary: Record<'week' | 'month', { current: EngagementFigures; previous: EngagementFigures }>;
	}

	let { series, since, since24, summary }: Props = $props();
	const locale = $derived(localeState.value);
	const uid = $props.id();

	let period = $state<'week' | 'month'>('week');
	let metric = $state<Metric>('err');
	let grouping = $state<Grouping>('day');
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
	const groupings: { value: Grouping; label: () => string }[] = [
		{ value: 'day', label: m.nmEngDay },
		{ value: 'week', label: m.nmEngWeekly },
		{ value: 'month', label: m.nmEngMonthly }
	];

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
	const dateLabel = (seconds: number, g: Grouping = 'day') =>
		new Date(seconds * 1000).toLocaleDateString(
			locale,
			g === 'month'
				? { month: 'short', year: 'numeric', timeZone: 'UTC' }
				: { day: 'numeric', month: 'short', timeZone: 'UTC' }
		);

	const days = $derived(period === 'week' ? 7 : 30);
	const current = $derived(summary[period].current);
	const previous = $derived(summary[period].previous);
	const hasData = $derived(series.length > 0);

	const points = $derived(group(series, grouping));
	const values = $derived(points.map((point) => point[metric]));
	const defined = $derived(values.filter((value): value is number => value != null));
	const max = $derived(niceMax(Math.max(0, ...defined)));
	const paths = $derived(linePaths(values, max, 300, 100));
	const latestIndex = $derived(values.findLastIndex((value) => value != null));
	const hovered = $derived(hover == null ? null : points[hover]);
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

	const chartLabel = $derived(
		defined.length
			? m.nmEngChartLabel({
					metric: names[metric](),
					grouping: groupings.find((item) => item.value === grouping)!.label(),
					count: points.length,
					from: dateLabel(points[0].start, grouping),
					to: dateLabel(points[points.length - 1].start, grouping),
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
				{#each [{ value: 'week', label: m.nmEngWeek() }, { value: 'month', label: m.nmEngMonth() }] as const as item (item.value)}
					<button
						type="button"
						class="btn join-item btn-sm sm:btn-xs"
						class:btn-active={period === item.value}
						aria-pressed={period === item.value}
						onclick={() => (period = item.value)}>{item.label}</button
					>
				{/each}
			</div>
		{/if}
	</div>

	{#if !hasData}
		<p class="mt-3 text-sm text-base-content/70">{m.nmEngNoData()}</p>
	{:else}
		<!-- Phones: one compact row per figure; the hints live under "How these figures are measured". -->
		<dl class="mt-3 grid gap-2 sm:mt-4 sm:grid-cols-3 sm:gap-3">
			{#each METRICS as key (key)}
				{@const value = current[key]}
				{@const delta = change(value, previous[key])}
				<div class="nm-eng-tile grid grid-cols-[1fr_auto] items-center gap-x-3 sm:block">
					<dt class="col-start-1 flex min-w-0 items-center gap-1 text-xs text-base-content/60">
						<abbr title={names[key]()} class="font-semibold no-underline">{short[key]()}</abbr>
						<span class="truncate">· {names[key]()}</span>
					</dt>
					<dd
						class="col-start-2 row-span-2 row-start-1 font-mono text-xl font-bold tabular-nums sm:mt-1 sm:text-2xl"
					>
						{pct(value)}
					</dd>
					<dd class="col-start-1 mt-0.5 text-xs">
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
								{m.nmEngChange({ change: signedPct(delta), days })}
							</span>
						{:else if value == null && key === 'err24'}
							<span class="text-base-content/60">
								{since24 ? m.nmEngSince({ date: dateLabel(since24) }) : m.nmEngCollecting24()}
							</span>
						{:else}
							<span class="text-base-content/50">{m.nmEngNoChange()}</span>
						{/if}
					</dd>
					<dd class="mt-1 hidden text-xs text-base-content/60 sm:block">{hints[key]()}</dd>
				</div>
			{/each}
		</dl>
		<p class="mt-2 text-xs text-base-content/50">
			{m.nmEngPosts({ count: full(current.posts, locale) })}
			{#if since}· {m.nmEngSince({ date: dateLabel(since) })}{/if}
		</p>

		<div class="mt-4 flex flex-wrap items-center justify-between gap-2 sm:mt-5">
			<div role="group" aria-label={m.nmEngMetric()} class="join">
				{#each METRICS as key (key)}
					<button
						type="button"
						class="btn join-item btn-sm sm:btn-xs"
						class:btn-active={metric === key}
						aria-pressed={metric === key}
						title={names[key]()}
						onclick={() => (metric = key)}>{short[key]()}</button
					>
				{/each}
			</div>
			<div role="group" aria-label={m.nmEngGrouping()} class="join">
				{#each groupings as item (item.value)}
					<button
						type="button"
						class="btn join-item btn-sm sm:btn-xs"
						class:btn-active={grouping === item.value}
						aria-pressed={grouping === item.value}
						onclick={() => (grouping = item.value)}>{item.label()}</button
					>
				{/each}
			</div>
		</div>

		<figure class="mt-3">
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
						class="relative h-44 touch-pan-y"
						role="presentation"
						onpointermove={track}
						onpointerdown={track}
						onpointerleave={() => (hover = null)}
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
								<p class="font-semibold">{dateLabel(hovered.start, grouping)}</p>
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
						<span>{dateLabel(points[0].start, grouping)}</span>
						{#if points.length > 1}
							<span>{dateLabel(points[points.length - 1].start, grouping)}</span>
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
									<th scope="row" class="font-normal">{dateLabel(point.start, grouping)}</th>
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

	<details class="mt-3 border-t border-base-300/60 pt-3 text-xs text-base-content/60">
		<summary class="flex cursor-pointer items-center gap-1">
			<IconInfo class="size-3.5" aria-hidden="true" />{m.nmEngHow()}
		</summary>
		<dl class="mt-2 space-y-1.5">
			{#each METRICS as key (key)}
				<div>
					<dt class="inline font-semibold">{short[key]()} · {names[key]()}:</dt>
					<dd class="inline">{hints[key]()}</dd>
				</div>
			{/each}
		</dl>
		<p class="mt-2">{m.nmEngMethod()}</p>
	</details>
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
	.nm-eng-line {
		stroke: var(--color-primary);
	}
	.nm-eng-area {
		fill: color-mix(in oklab, var(--color-primary) 14%, transparent);
	}
	.nm-eng-dot {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 9999px;
		background: var(--color-primary);
		box-shadow: 0 0 0 2px var(--color-base-100);
		transform: translate(-50%, -50%);
		pointer-events: none;
	}
</style>
