<script lang="ts">
	/** ERR, ERR24 and ER of a channel. The timespan sets both the figures and the chart;
	 * the figure tiles pick what the chart shows. */
	import IconTrendingUp from '~icons/lucide/trending-up';
	import IconTrendingDown from '~icons/lucide/trending-down';
	import IconInfo from '~icons/lucide/info';
	import { m } from '#lib/paraglide/messages.js';
	import FilterChips from '#lib/FilterChips.svelte';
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
		/** The middle value of all channels, to read the figures against. */
		typical: Record<Metric, number | null>;
	}

	let { series, since, since24, typical }: Props = $props();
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
	/** Among the days shown it would only stretch the scale when it is far off. */
	const usual = $derived.by(() => {
		const value = typical[metric];
		const most = Math.max(0, ...defined);
		return value !== null && value <= most * 1.5 ? value : null;
	});
	const max = $derived(niceMax(Math.max(usual ?? 0, ...defined)));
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

<section
	class="min-w-0 rounded-card border border-line bg-card px-4 py-[1.1rem] md:px-6 md:py-[1.35rem]"
	aria-labelledby="{uid}-title"
>
	<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-[0.6rem]">
		<h2 id="{uid}-title" class="text-[1.05rem] font-extrabold text-strong">{m.nmEngTitle()}</h2>
		{#if hasData}
			<FilterChips
				label={m.nmEngPeriod()}
				options={SPANS.map((days) => ({ id: String(days), label: spanLabel(days) }))}
				small
				bind:value={
					() => String(span),
					(days) => {
						span = Number(days) as Span;
						hover = null;
					}
				}
			/>
		{/if}
	</div>
	<p class="mt-[0.2rem] max-w-[65ch] text-sm text-muted">{m.nmEngText()}</p>

	{#if !hasData}
		<p
			class="mt-[0.8rem] rounded-[0.8rem] border border-dashed border-line px-4 py-[1.2rem] text-[0.9rem] text-muted"
		>
			{m.nmEngNoData()}
		</p>
	{:else}
		<!-- Each figure is a button that puts it in the chart below. -->
		<div role="group" aria-label={m.nmEngMetric()} class="mt-[0.9rem] grid gap-2 md:grid-cols-3">
			{#each METRICS as key (key)}
				{const value = $derived(current[key])}
				{const delta = $derived(change(value, previous[key]))}
				{const usually = $derived(typical[key])}
				<button
					type="button"
					aria-pressed={metric === key}
					class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[0.8rem] gap-y-[0.1rem] rounded-[0.9rem] border border-line px-[0.85rem] py-[0.6rem] text-left transition-[border-color,background-color] duration-150 ease-[ease] hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent-soft motion-reduce:transition-none md:grid-cols-[minmax(0,1fr)] md:content-start md:px-4 md:py-[0.8rem]"
					onclick={() => (metric = key)}
				>
					<span class="text-[0.85rem] font-semibold text-ink"
						>{names[key]()}
						<abbr class="font-normal text-muted no-underline" title={names[key]()}
							>{short[key]()}</abbr
						></span
					>
					<strong class="row-span-2 text-[1.4rem] tabular-nums text-strong md:row-auto"
						>{pct(value)}</strong
					>
					<span class="flex flex-wrap gap-x-[0.9rem] text-[0.8rem] tabular-nums text-muted">
						{#if delta != null}
							<span
								class={[
									'inline-flex items-center gap-[0.3rem]',
									delta > 0 && 'text-success',
									delta < 0 && 'text-error'
								]}
							>
								{#if delta > 0}
									<IconTrendingUp class="size-3.5" aria-hidden="true" />
								{:else if delta < 0}
									<IconTrendingDown class="size-3.5" aria-hidden="true" />
								{/if}
								{m.nmEngChange({ change: signedPct(delta), days: span })}
							</span>
						{:else if value == null && key === 'err24'}
							<span class="inline-flex items-center gap-[0.3rem]">
								{since24 ? m.nmEngSince({ date: dateLabel(since24) }) : m.nmEngCollecting24()}
							</span>
						{/if}
						{#if usually != null}<span class="inline-flex items-center gap-[0.3rem]"
								>{m.nmStandTypical({ value: pct(usually) })}</span
							>{/if}
					</span>
				</button>
			{/each}
		</div>
		<p class="mt-[0.2rem] max-w-[65ch] text-sm text-muted">{hints[metric]()}</p>

		<figure class="mt-[0.9rem]" style:--nm-trend={colour}>
			{#if defined.length}
				<p
					class="flex min-h-[1.9rem] flex-wrap items-baseline gap-x-[0.9rem] text-[0.875rem] tabular-nums text-muted"
				>
					{#if hovered}
						<b class="text-strong">{dateLabel(hovered.start)}</b>
						<strong class="text-[1.2rem] text-strong">{pct(hovered[metric])}</strong>
						<span>{m.nmEngPosts({ count: full(hovered.posts, locale) })}</span>
					{:else}
						<span>{m.nmEngPosts({ count: full(current.posts, locale) })}</span>
						{#if current.viewsPerPost != null}
							<span>
								{m.nmEngViewsPerPost({ count: full(Math.round(current.viewsPerPost), locale) })}
							</span>
						{/if}
						{#if since}<span>{m.nmEngSince({ date: dateLabel(since) })}</span>{/if}
					{/if}
				</p>
				<div class="mt-[0.8rem] grid grid-cols-[2.9rem_minmax(0,1fr)]">
					<div class="relative" aria-hidden="true">
						{#each [1, 0.5, 0] as share (share)}
							<span
								class="absolute left-0 -translate-y-1/2 text-[0.72rem] tabular-nums text-muted"
								style:top="{(1 - share) * 100}%">{pct(max * share)}</span
							>
						{/each}
					</div>
					<div
						class="relative h-44 cursor-crosshair rounded-[0.3rem] touch-pan-y focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[6px] md:h-56"
						role="slider"
						aria-label={chartLabel}
						aria-valuemin="0"
						aria-valuemax={Math.max(0, points.length - 1)}
						aria-valuenow={hover ?? points.length - 1}
						aria-valuetext={hoverText}
						tabindex="0"
						onpointermove={track}
						onpointerdown={track}
						onpointerleave={(event) => event.pointerType === 'mouse' && (hover = null)}
						onkeydown={onChartKey}
						onblur={() => (hover = null)}
					>
						{#key `${span}-${metric}`}
							<svg
								class="block h-full w-full overflow-visible motion-safe:animate-[nm-engagement-draw_700ms_ease-out]"
								viewBox="0 0 300 100"
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								{#each [0, 50, 100] as y (y)}<line
										class="[stroke:var(--line)] [vector-effect:non-scaling-stroke]"
										x1="0"
										x2="300"
										y1={y}
										y2={y}
									/>{/each}
								{#each paths as path (path)}
									<path
										class="[fill:color-mix(in_oklab,var(--nm-trend)_14%,transparent)]"
										d={area(path)}
									/>
									<polyline
										class="fill-none [stroke:var(--nm-trend)] [stroke-width:2px] [stroke-linejoin:round] [stroke-linecap:round] [vector-effect:non-scaling-stroke]"
										points={path}
									/>
								{/each}
							</svg>
						{/key}
						{#if usual !== null}
							<span
								class="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-muted opacity-85"
								style:top="{yOf(usual)}%"
								aria-hidden="true"
							>
								<small
									class="absolute right-0 bottom-[0.15rem] rounded-[0.3rem] bg-card px-[0.35rem] text-[0.72rem] leading-[1.35] tabular-nums text-ink"
									>{m.nmStandTypical({ value: pct(usual) })}</small
								>
							</span>
						{/if}
						{#if hovered && hover != null}
							<span
								class="pointer-events-none absolute inset-y-0 w-px bg-muted opacity-60"
								style:left="{xOf(hover)}%"
								aria-hidden="true"
							></span>
						{/if}
						{#each values as value, i (points[i].start)}
							{#if value != null && (i === (hover ?? latestIndex) || (values[i - 1] == null && values[i + 1] == null))}
								<span
									class="pointer-events-none absolute h-[0.7rem] w-[0.7rem] [translate:-50%_-50%] rounded-full border-2 border-card bg-[var(--nm-trend)]"
									style:left="{xOf(i)}%"
									style:top="{yOf(value)}%"
									aria-hidden="true"
								></span>
							{/if}
						{/each}
					</div>
					<div
						class="col-start-2 mt-[0.4rem] flex justify-between text-[0.72rem] tabular-nums text-muted"
						aria-hidden="true"
					>
						<span>{dateLabel(points[0].start)}</span>
						{#if points.length > 1}<span>{dateLabel(points[points.length - 1].start)}</span>{/if}
					</div>
				</div>
			{:else}
				<p
					class="mt-[0.8rem] rounded-[0.8rem] border border-dashed border-line px-4 py-[1.2rem] text-[0.9rem] text-muted"
				>
					{metric === 'err24' && !since24 ? m.nmEngCollecting24() : m.nmEngNoLine()}
				</p>
			{/if}
		</figure>

		{#if points.length}
			<details class="text-[0.85rem]">
				<summary
					class="inline-flex min-h-[2.75rem] cursor-pointer items-center gap-[0.4rem] text-[0.875rem] font-bold text-accent"
					>{m.nmEngTable()}</summary
				>
				<!-- A region that scrolls has to be reachable by keyboard. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					class="max-h-72 overflow-auto"
					role="region"
					tabindex="0"
					aria-labelledby="{uid}-caption"
				>
					<table class="w-full border-collapse">
						<caption id="{uid}-caption" class="sr-only">
							{m.nmEngTableCaption({ metric: short.err() })}
						</caption>
						<thead>
							<tr>
								<th
									scope="col"
									class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-left font-semibold tabular-nums text-strong"
									>{m.nmEngPeriodCol()}</th
								>
								<th
									scope="col"
									class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-right tabular-nums text-strong"
									>{m.nmEngPostsCol()}</th
								>
								{#each METRICS as key (key)}
									<th
										scope="col"
										class="sticky top-0 border-0 bg-card px-2 py-[0.35rem] text-right tabular-nums text-strong"
										><abbr class="no-underline" title={names[key]()}>{short[key]()}</abbr></th
									>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each points.toReversed() as row (row.start)}
								<tr>
									<th
										scope="row"
										class="border-t border-line px-2 py-[0.35rem] text-left font-semibold tabular-nums"
										>{dateLabel(row.start)}</th
									>
									<td class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
										>{full(row.posts, locale)}</td
									>
									{#each METRICS as key (key)}<td
											class="border-t border-line px-2 py-[0.35rem] text-right tabular-nums"
											>{pct(row[key])}</td
										>{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		{/if}
	{/if}
	<a
		class="inline-flex min-h-[2.75rem] cursor-pointer items-center gap-[0.4rem] text-[0.875rem] font-bold text-accent"
		href="/docs/newsmix#{m.nmEngHowAnchor()}"
	>
		<IconInfo class="size-4" aria-hidden="true" />{m.nmEngHow()}
	</a>
</section>

<style>
	@keyframes -global-nm-engagement-draw {
		from {
			clip-path: inset(-10px 100% -10px -10px);
		}
		to {
			clip-path: inset(-10px);
		}
	}
</style>
