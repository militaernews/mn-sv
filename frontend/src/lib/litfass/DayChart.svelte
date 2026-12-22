<script lang="ts">
	/** One measure day by day, on a scale of its own. A line marks one day: it follows the
	 *  pointer, a finger or the arrow keys. */
	import { niceTicks } from '#lib/chart/scene.js';
	import { formatDate } from '#lib/date.js';
	import { spansYears } from '#lib/trend.js';

	let {
		days,
		values,
		at = $bindable(),
		label,
		locale,
		height = 150
	}: {
		/** ISO dates, one after the other. */
		days: readonly string[];
		values: readonly number[];
		/** The marked day, as its place in the list. */
		at: number;
		/** What is counted. */
		label: string;
		locale: string;
		height?: number;
	} = $props();

	const TOP = 10;
	const BOTTOM = 24;
	const RIGHT = 10;

	let width = $state(480);
	const last = $derived(days.length - 1);
	const ticks = $derived(niceTicks(0, Math.max(1, ...values), 3, true));
	const top = $derived(ticks[ticks.length - 1]);
	const number = $derived(new Intl.NumberFormat(locale));
	const compact = $derived(new Intl.NumberFormat(locale, { notation: 'compact' }));
	const tickLabels = $derived(ticks.map((tick) => (top < 10_000 ? number : compact).format(tick)));
	const left = $derived(12 + Math.max(...tickLabels.map((text) => text.length)) * 7);

	const x = (i: number) => left + (last ? i / last : 0.5) * (width - left - RIGHT);
	const y = (value: number) => TOP + (1 - value / top) * (height - TOP - BOTTOM);
	const line = $derived(values.map((value, i) => `${x(i).toFixed(1)} ${y(value).toFixed(1)}`));
	const step = $derived(last ? (width - left - RIGHT) / last : 0);
	const weekends = $derived(
		days.flatMap((day, i) => {
			const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
			return weekday === 0 || weekday === 6 ? [i] : [];
		})
	);

	/** The first and the last day below the chart; the year only where it changes in between. */
	const ends = $derived(
		[days[0], days[last]].map((day) => formatDate(day).slice(0, spansYears(days) ? undefined : 6))
	);

	function follow(event: PointerEvent & { currentTarget: HTMLElement }) {
		const box = event.currentTarget.getBoundingClientRect();
		// The page can be zoomed or scaled, so the position is read as a share of the width.
		const place = ((event.clientX - box.left) / box.width) * width;
		at = Math.min(last, Math.max(0, Math.round((place - left) / (step || 1))));
	}
</script>

<div
	class="plot"
	bind:clientWidth={width}
	onpointermove={follow}
	onpointerdown={follow}
	role="presentation"
>
	<svg viewBox="0 0 {width} {height}" {height} aria-hidden="true">
		{#each weekends as i (i)}
			<rect
				class="weekend"
				x={Math.max(left, x(i) - step / 2)}
				y={TOP}
				width={Math.min(step, width - RIGHT - x(i) + step / 2)}
				height={height - TOP - BOTTOM}
			/>
		{/each}
		{#each ticks as tick, i (tick)}
			<line class="level" x1={left} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
			<text class="tick" x={left - 8} y={y(tick)}>{tickLabels[i]}</text>
		{/each}
		<path class="wash" d="M{x(0)} {y(0)}L{line.join('L')}L{x(last)} {y(0)}Z" />
		<path class="line" d="M{line.join('L')}" />
		<line class="here" x1={x(at)} x2={x(at)} y1={TOP} y2={height - BOTTOM} />
		<circle cx={x(at)} cy={y(values[at])} r="5" />
		<text class="start" x={left} y={height - 5}>{ends[0]}</text>
		<text class="end" x={width - RIGHT} y={height - 5}>{ends[1]}</text>
	</svg>
	<input
		type="range"
		min="0"
		max={last}
		bind:value={at}
		aria-label={label}
		aria-valuetext="{formatDate(days[at])}: {number.format(values[at])}"
	/>
</div>

<style>
	.plot {
		position: relative;
		border-radius: 0.6rem;
		cursor: crosshair;
		/* A finger that scrolls the page must not get stuck here. */
		touch-action: pan-y;
	}
	.plot:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 4px;
	}
	/* The native control does the keyboard and screen readers; the plot around it is the pointer's. */
	input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		pointer-events: none;
	}
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.weekend {
		fill: var(--bg-2);
		opacity: 0.7;
	}
	.level {
		stroke: var(--line);
		stroke-width: 1;
	}
	.wash {
		fill: var(--accent);
		opacity: 0.1;
	}
	.line {
		fill: none;
		stroke: var(--accent);
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.here {
		stroke: var(--muted);
		stroke-width: 1.5;
	}
	circle {
		fill: var(--accent);
		stroke: var(--card);
		stroke-width: 2;
	}
	text {
		fill: var(--muted);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	.tick {
		text-anchor: end;
		dominant-baseline: middle;
	}
	.end {
		text-anchor: end;
	}
</style>
