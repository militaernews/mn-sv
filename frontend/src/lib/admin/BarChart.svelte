<script lang="ts">
	/** Counts per day as columns. Pointing at a day, or the arrow keys, name it; the dashed
	 *  line is the average of the days that are over. A table says the same to screen readers. */
	import { formatDate } from '#lib/date.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { full } from '#lib/newsmix/format.js';
	import { m } from '#lib/paraglide/messages.js';
	import { axisTop, meanOfWholeDays } from './usage.js';

	let {
		series,
		label,
		unit,
		note,
		today = new Date().toISOString().slice(0, 10),
		height = 160,
		at = $bindable(null)
	}: {
		/** One entry per UTC day, `date` as YYYY-MM-DD. */
		series: { date: string; count: number }[];
		label: string;
		/** What is counted, e.g. "Events". */
		unit: string;
		/** A second line for the day somebody points at. */
		note?: (index: number) => string;
		/** The running day: it is drawn as not finished and stays out of the average. */
		today?: string;
		height?: number;
		/** The day somebody points at. Charts of the same days that share it move together. */
		at?: number | null;
	} = $props();

	const locale = $derived(localeState.value);
	const top = $derived(axisTop(Math.max(0, ...series.map(({ count }) => count))));
	const mean = $derived(meanOfWholeDays(series, today));
	const total = $derived(series.reduce((sum, { count }) => sum + count, 0));
	const short = (date: string) => formatDate(date).slice(0, 6);
	const tableId = $props.id();

	const shown = $derived(at === null ? undefined : series[at]);
	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		const index = Math.floor(((event.clientX - left) / width) * series.length);
		at = Math.min(Math.max(index, 0), series.length - 1);
	}
	function onkeydown(event: KeyboardEvent) {
		const last = series.length - 1;
		const next = {
			ArrowLeft: (at ?? series.length) - 1,
			ArrowRight: (at ?? -1) + 1,
			Home: 0,
			End: last
		}[event.key];
		if (next === undefined) return;
		event.preventDefault();
		at = Math.min(Math.max(next, 0), last);
	}
</script>

<figure class="chart">
	<div class="scale" style:height="{height}px" aria-hidden="true">
		<span>{full(top, locale)}</span>
		<span>0</span>
	</div>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div
		class={['plot', series.length > 45 && 'dense']}
		style:height="{height}px"
		role="img"
		tabindex="0"
		aria-label="{label}. {shown
			? `${formatDate(shown.date)}, ${unit}: ${full(shown.count, locale)}`
			: `${unit}: ${full(total, locale)}`}"
		aria-describedby={tableId}
		onpointermove={point}
		onpointerdown={point}
		onpointerleave={() => (at = null)}
		onblur={() => (at = null)}
		{onkeydown}
	>
		{#each series as { date, count }, index (date)}
			<span class={['slot', at !== null && at !== index && 'faded']}>
				<span
					class={{ running: date >= today }}
					style:height="{count ? Math.max(1.5, (count / top) * 100) : 0}%"
				></span>
			</span>
		{/each}
		{#if mean !== null && mean > 0}
			<span class="mean" style:bottom="{(mean / top) * 100}%"></span>
		{/if}
		{#if shown && at !== null}
			<p
				class="tip"
				style:left="clamp(4.25rem, {((at + 0.5) / series.length) * 100}%, calc(100% - 4.25rem))"
				aria-hidden="true"
			>
				{formatDate(shown.date)}
				<strong>{unit}: {full(shown.count, locale)}</strong>
				{#if note}<span>{note(at)}</span>{/if}
			</p>
		{/if}
	</div>
	<p class="axis" aria-hidden="true">
		<span>{series.length ? short(series[0].date) : ''}</span>
		{#if mean !== null && mean > 0}
			<span class="key">
				{m.intelPaceMean({
					count: full(mean < 10 ? Math.round(mean * 10) / 10 : Math.round(mean), locale)
				})}
			</span>
		{/if}
		<span>
			{#if series.length}
				{series.at(-1)!.date >= today ? m.intelTalkingToday() : short(series.at(-1)!.date)}
			{/if}
		</span>
	</p>
	<!-- Not on the table itself: tables keep the width of their text and would widen the page. -->
	<div class="sr-only">
		<table id={tableId}>
			<caption>{label}</caption>
			<tbody>
				{#each series as { date, count }, index (date)}
					<tr>
						<th scope="row">{formatDate(date)}</th>
						<td>{unit}: {count}{note ? `, ${note(index)}` : ''}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</figure>

<style>
	.chart {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		column-gap: 0.5rem;
		margin: 0;
	}
	.scale {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		text-align: right;
		font-size: 0.72rem;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.plot {
		position: relative;
		display: flex;
		border-block: 1px solid var(--line);
		/* One quiet line at half the height. */
		background: linear-gradient(var(--line), var(--line)) 0 50% / 100% 1px no-repeat;
		touch-action: pan-y;
	}
	.plot:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	.slot {
		display: flex;
		min-width: 0;
		flex: 1;
		align-items: flex-end;
		justify-content: center;
		padding-inline: 1px;
	}
	.dense .slot {
		padding-inline: 0.5px;
	}
	.slot > span {
		width: 100%;
		max-width: 24px;
		border-radius: 4px 4px 0 0;
		background: var(--accent);
		transition:
			height 220ms ease,
			opacity 120ms ease;
	}
	.dense .slot > span {
		border-radius: 2px 2px 0 0;
	}
	.slot > .running {
		background: repeating-linear-gradient(
			-45deg,
			var(--accent) 0 2px,
			color-mix(in oklab, var(--accent) 35%, var(--card)) 2px 5px
		);
	}
	.faded > span {
		opacity: 0.45;
	}
	.mean {
		position: absolute;
		inset-inline: 0;
		border-top: 1.5px dashed var(--strong);
		opacity: 0.55;
		pointer-events: none;
	}
	.tip {
		position: absolute;
		bottom: calc(100% + 0.4rem);
		z-index: 2;
		display: grid;
		width: max-content;
		min-width: 8.5rem;
		max-width: 14rem;
		transform: translateX(-50%);
		border: 1px solid var(--line);
		border-radius: 0.7rem;
		background: var(--card);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.18);
		padding: 0.45rem 0.7rem;
		font-size: 0.78rem;
		line-height: 1.4;
		pointer-events: none;
		color: var(--ink);
	}
	.tip strong {
		font-size: 0.925rem;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.axis {
		display: flex;
		grid-column: 2;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 0.4rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.key::before {
		content: '';
		display: inline-block;
		width: 1.1rem;
		margin-right: 0.35rem;
		border-top: 1.5px dashed var(--strong);
		opacity: 0.6;
		vertical-align: middle;
	}
	@media (prefers-reduced-motion: reduce) {
		.slot > span {
			transition: none;
		}
	}
</style>
