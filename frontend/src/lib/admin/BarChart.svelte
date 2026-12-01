<script lang="ts">
	import { formatDate } from '#lib/date.js';

	/** Daily counts as simple bars, with labelled axes and a screen-reader table. */
	let {
		series,
		label,
		unit,
		height = 160
	}: {
		series: { date: string; count: number }[];
		label: string;
		unit: string;
		height?: number;
	} = $props();

	const max = $derived(Math.max(1, ...series.map((point) => point.count)));
	// Round the axis top up to a readable number.
	const top = $derived.by(() => {
		const magnitude = 10 ** Math.floor(Math.log10(max));
		return Math.ceil(max / magnitude) * magnitude;
	});
	const total = $derived(series.reduce((sum, point) => sum + point.count, 0));
	const short = (date: string) => formatDate(date).slice(0, 6);
	const tableId = $props.id();
</script>

<figure class="m-0">
	<div class="flex gap-2">
		<div
			class="flex shrink-0 flex-col justify-between pb-5 text-right font-mono text-[0.7rem] text-[var(--muted)]"
			style:height="{height}px"
			aria-hidden="true"
		>
			<span>{top}</span>
			<span>{Math.round(top / 2)}</span>
			<span>0</span>
		</div>
		<div class="min-w-0 flex-1">
			<div
				class="chart-plot flex items-end gap-[2px]"
				style:height="{height - 20}px"
				role="img"
				aria-label="{label}: {total} {unit}"
				aria-describedby={tableId}
			>
				{#each series as point (point.date)}
					<div class="chart-col" title="{formatDate(point.date)}: {point.count} {unit}">
						<div class="chart-bar" style:height="{(point.count / top) * 100}%"></div>
					</div>
				{/each}
			</div>
			<div
				class="mt-1 flex justify-between font-mono text-[0.7rem] text-[var(--muted)]"
				aria-hidden="true"
			>
				<span>{series.length ? short(series[0].date) : ''}</span>
				<span>{series.length ? short(series[series.length - 1].date) : ''}</span>
			</div>
		</div>
	</div>
	<table id={tableId} class="sr-only">
		<caption>{label}</caption>
		<tbody>
			{#each series as point (point.date)}
				<tr><th scope="row">{formatDate(point.date)}</th><td>{point.count}</td></tr>
			{/each}
		</tbody>
	</table>
	<figcaption class="mt-2 text-xs text-[var(--muted)]">{label} · {unit}</figcaption>
</figure>

<style>
	.chart-plot {
		border-left: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
		background-image: linear-gradient(
			to bottom,
			transparent calc(50% - 0.5px),
			color-mix(in srgb, var(--line) 60%, transparent) calc(50% - 0.5px),
			color-mix(in srgb, var(--line) 60%, transparent) calc(50% + 0.5px),
			transparent calc(50% + 0.5px)
		);
		padding-inline: 2px;
	}
	.chart-col {
		display: flex;
		height: 100%;
		flex: 1;
		align-items: flex-end;
	}
	.chart-bar {
		width: 100%;
		min-height: 1px;
		border-radius: 3px 3px 0 0;
		background: var(--accent);
	}
	.chart-col:hover .chart-bar {
		background: var(--strong);
	}
</style>
