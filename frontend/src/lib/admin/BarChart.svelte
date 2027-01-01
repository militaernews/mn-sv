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

<figure class="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
	<div
		class="flex flex-col justify-between text-right text-[0.72rem] leading-none tabular-nums text-muted"
		style:height="{height}px"
		aria-hidden="true"
	>
		<span>{full(top, locale)}</span>
		<span>0</span>
	</div>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div
		class="relative flex touch-pan-y border-y border-line [background:linear-gradient(var(--line),var(--line))_0_50%_/_100%_1px_no-repeat] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent"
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
			<span
				class={[
					'flex min-w-0 flex-1 items-end justify-center',
					series.length > 45 ? 'px-[0.5px]' : 'px-px'
				]}
			>
				<span
					class={[
						'w-full max-w-6 [transition:height_220ms_ease,opacity_120ms_ease] motion-reduce:transition-none',
						series.length > 45 ? 'rounded-t-[2px]' : 'rounded-t-[4px]',
						date >= today
							? '[background:repeating-linear-gradient(-45deg,var(--accent)_0_2px,color-mix(in_oklab,var(--accent)_35%,var(--card))_2px_5px)]'
							: 'bg-accent',
						at !== null && at !== index ? 'opacity-45' : ''
					]}
					style:height="{count ? Math.max(1.5, (count / top) * 100) : 0}%"
				></span>
			</span>
		{/each}
		{#if mean !== null && mean > 0}
			<span
				class="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-strong opacity-55"
				style:bottom="{(mean / top) * 100}%"
			></span>
		{/if}
		{#if shown && at !== null}
			<p
				class="pointer-events-none absolute bottom-[calc(100%_+_0.4rem)] z-[2] grid w-max min-w-[8.5rem] max-w-[14rem] -translate-x-1/2 rounded-[0.7rem] border border-line bg-card px-[0.7rem] py-[0.45rem] text-[0.78rem] leading-[1.4] text-ink shadow-[0_6px_20px_rgb(0_0_0/0.18)]"
				style:left="clamp(4.25rem, {((at + 0.5) / series.length) * 100}%, calc(100% - 4.25rem))"
				aria-hidden="true"
			>
				{formatDate(shown.date)}
				<strong class="text-[0.925rem] tabular-nums text-strong"
					>{unit}: {full(shown.count, locale)}</strong
				>
				{#if note}<span>{note(at)}</span>{/if}
			</p>
		{/if}
	</div>
	<p
		class="col-start-2 mt-[0.4rem] flex justify-between gap-3 text-xs tabular-nums text-muted"
		aria-hidden="true"
	>
		<span>{series.length ? short(series[0].date) : ''}</span>
		{#if mean !== null && mean > 0}
			<span
				class="before:mr-[0.35rem] before:inline-block before:w-[1.1rem] before:border-t-[1.5px] before:border-dashed before:border-strong before:align-middle before:opacity-60 before:content-['']"
			>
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
