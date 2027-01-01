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

<section class="mn-panel nm-panel" aria-labelledby="{uid}-title">
	<div class="nm-panel-head">
		<h2 id="{uid}-title">{m.nmEngTitle()}</h2>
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
	<p class="nm-panel-note">{m.nmEngText()}</p>

	{#if !hasData}
		<p class="nothing">{m.nmEngNoData()}</p>
	{:else}
		<!-- Each figure is a button that puts it in the chart below. -->
		<div role="group" aria-label={m.nmEngMetric()} class="tiles">
			{#each METRICS as key (key)}
				{const value = $derived(current[key])}
				{const delta = $derived(change(value, previous[key]))}
				{const usually = $derived(typical[key])}
				<button type="button" aria-pressed={metric === key} onclick={() => (metric = key)}>
					<span class="what">{names[key]()} <abbr title={names[key]()}>{short[key]()}</abbr></span>
					<strong>{pct(value)}</strong>
					<span class="notes">
						{#if delta != null}
							<span class={[delta > 0 && 'up', delta < 0 && 'down']}>
								{#if delta > 0}
									<IconTrendingUp class="size-3.5" aria-hidden="true" />
								{:else if delta < 0}
									<IconTrendingDown class="size-3.5" aria-hidden="true" />
								{/if}
								{m.nmEngChange({ change: signedPct(delta), days: span })}
							</span>
						{:else if value == null && key === 'err24'}
							<span>
								{since24 ? m.nmEngSince({ date: dateLabel(since24) }) : m.nmEngCollecting24()}
							</span>
						{/if}
						{#if usually != null}<span>{m.nmStandTypical({ value: pct(usually) })}</span>{/if}
					</span>
				</button>
			{/each}
		</div>
		<p class="nm-panel-note">{hints[metric]()}</p>

		<figure style:--nm-trend={colour}>
			{#if defined.length}
				<p class="readout">
					{#if hovered}
						<b>{dateLabel(hovered.start)}</b>
						<strong>{pct(hovered[metric])}</strong>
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
				<div class="frame">
					<div class="scale" aria-hidden="true">
						{#each [1, 0.5, 0] as share (share)}
							<span style:top="{(1 - share) * 100}%">{pct(max * share)}</span>
						{/each}
					</div>
					<div
						class="plot"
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
							<svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
								{#each [0, 50, 100] as y (y)}<line x1="0" x2="300" y1={y} y2={y} />{/each}
								{#each paths as path (path)}
									<path d={area(path)} />
									<polyline points={path} />
								{/each}
							</svg>
						{/key}
						{#if usual !== null}
							<span class="usual" style:top="{yOf(usual)}%" aria-hidden="true">
								<small>{m.nmStandTypical({ value: pct(usual) })}</small>
							</span>
						{/if}
						{#if hovered && hover != null}
							<span class="cross" style:left="{xOf(hover)}%" aria-hidden="true"></span>
						{/if}
						{#each values as value, i (points[i].start)}
							{#if value != null && (i === (hover ?? latestIndex) || (values[i - 1] == null && values[i + 1] == null))}
								<span
									class="spot"
									style:left="{xOf(i)}%"
									style:top="{yOf(value)}%"
									aria-hidden="true"
								></span>
							{/if}
						{/each}
					</div>
					<div class="when" aria-hidden="true">
						<span>{dateLabel(points[0].start)}</span>
						{#if points.length > 1}<span>{dateLabel(points[points.length - 1].start)}</span>{/if}
					</div>
				</div>
			{:else}
				<p class="nothing">
					{metric === 'err24' && !since24 ? m.nmEngCollecting24() : m.nmEngNoLine()}
				</p>
			{/if}
		</figure>

		{#if points.length}
			<details>
				<summary>{m.nmEngTable()}</summary>
				<!-- A region that scrolls has to be reachable by keyboard. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div class="sheet" role="region" tabindex="0" aria-labelledby="{uid}-caption">
					<table>
						<caption id="{uid}-caption" class="sr-only">
							{m.nmEngTableCaption({ metric: short.err() })}
						</caption>
						<thead>
							<tr>
								<th scope="col">{m.nmEngPeriodCol()}</th>
								<th scope="col">{m.nmEngPostsCol()}</th>
								{#each METRICS as key (key)}
									<th scope="col"><abbr title={names[key]()}>{short[key]()}</abbr></th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each points.toReversed() as row (row.start)}
								<tr>
									<th scope="row">{dateLabel(row.start)}</th>
									<td>{full(row.posts, locale)}</td>
									{#each METRICS as key (key)}<td>{pct(row[key])}</td>{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</details>
		{/if}
	{/if}
	<a class="how" href="/docs/newsmix#{m.nmEngHowAnchor()}">
		<IconInfo class="size-4" aria-hidden="true" />{m.nmEngHow()}
	</a>
</section>

<style>
	.nothing {
		margin-top: 0.8rem;
		border: 1px dashed var(--line);
		border-radius: 0.8rem;
		padding: 1.2rem 1rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.tiles {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.9rem;
	}
	.tiles button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.1rem 0.8rem;
		border: 1px solid var(--line);
		border-radius: 0.9rem;
		padding: 0.6rem 0.85rem;
		text-align: left;
		transition:
			border-color 150ms ease,
			background-color 150ms ease;
	}
	.tiles button:hover {
		border-color: var(--accent);
	}
	.tiles button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.what {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--ink);
	}
	abbr {
		text-decoration: none;
	}
	.what abbr {
		font-weight: 400;
		color: var(--muted);
	}
	.tiles strong {
		grid-row: span 2;
		font-size: 1.4rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.notes {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.9rem;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.notes span {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
	.up {
		color: var(--color-success);
	}
	.down {
		color: var(--color-error);
	}
	figure {
		margin-top: 0.9rem;
	}
	.readout {
		display: flex;
		min-height: 1.9rem;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.9rem;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.readout b,
	.readout strong {
		color: var(--strong);
	}
	.readout strong {
		font-size: 1.2rem;
	}
	.frame {
		display: grid;
		grid-template-columns: 2.9rem minmax(0, 1fr);
		margin-top: 0.8rem;
	}
	.scale {
		position: relative;
	}
	.scale span {
		position: absolute;
		left: 0;
		transform: translateY(-50%);
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.plot {
		position: relative;
		height: 11rem;
		cursor: crosshair;
		border-radius: 0.3rem;
		touch-action: pan-y;
	}
	.plot:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 6px;
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	line {
		stroke: var(--line);
		vector-effect: non-scaling-stroke;
	}
	polyline {
		fill: none;
		stroke: var(--nm-trend);
		stroke-width: 2px;
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	path {
		fill: color-mix(in oklab, var(--nm-trend) 14%, transparent);
	}
	.plot > span {
		position: absolute;
		pointer-events: none;
	}
	.usual {
		inset-inline: 0;
		border-top: 2px dashed var(--muted);
		opacity: 0.85;
	}
	.usual small {
		position: absolute;
		right: 0;
		bottom: 0.15rem;
		border-radius: 0.3rem;
		background: var(--card);
		padding-inline: 0.35rem;
		line-height: 1.35;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.cross {
		inset-block: 0;
		width: 1px;
		background: var(--muted);
		opacity: 0.6;
	}
	.spot {
		width: 0.7rem;
		height: 0.7rem;
		translate: -50% -50%;
		border: 2px solid var(--card);
		border-radius: 999px;
		background: var(--nm-trend);
	}
	.when {
		display: flex;
		grid-column: 2;
		justify-content: space-between;
		margin-top: 0.4rem;
		font-size: 0.72rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	details {
		font-size: 0.85rem;
	}
	summary,
	.how {
		display: inline-flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.sheet {
		max-height: 18rem;
		overflow: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th,
	td {
		border-top: 1px solid var(--line);
		padding: 0.35rem 0.5rem;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	th:first-child {
		text-align: left;
		font-weight: 600;
	}
	thead th {
		position: sticky;
		top: 0;
		border: 0;
		background: var(--card);
		color: var(--strong);
	}
	@media (width >= 48rem) {
		.tiles {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.tiles button {
			grid-template-columns: minmax(0, 1fr);
			align-content: start;
			padding: 0.8rem 1rem;
		}
		.tiles strong {
			grid-row: auto;
		}
		.plot {
			height: 14rem;
		}
	}
	/* The line appears from the first day to the last. */
	@media (prefers-reduced-motion: no-preference) {
		svg {
			animation: draw 700ms ease-out;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tiles button {
			transition: none;
		}
	}
	@keyframes draw {
		from {
			clip-path: inset(-10px 100% -10px -10px);
		}
		to {
			clip-path: inset(-10px);
		}
	}
</style>
