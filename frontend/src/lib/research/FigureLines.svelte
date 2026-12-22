<script lang="ts">
	/** Values over time. A line marks one place on the scale and the list below reads it off;
	 *  it follows the pointer, a finger or the slider. */
	import { untrack } from 'svelte';
	import { m } from '../paraglide/messages.js';
	import { shareOf, ticksOf, written, type PaperFigure } from './figures.js';
	import Slider from '#lib/Slider.svelte';

	let { figure, locale }: { figure: PaperFigure; locale: string } = $props();

	const HEIGHT = 250;
	const TOP = 10;
	const BOTTOM = 28;
	const LEFT = 48;
	const RIGHT = 20;

	let width = $state(640);
	const last = $derived(figure.labels.length - 1);
	let at = $state(untrack(() => figure.labels.length - 1));

	const x = (i: number) => LEFT + (i / last) * (width - LEFT - RIGHT);
	const y = (value: number) => TOP + (1 - shareOf(figure, value)) * (HEIGHT - TOP - BOTTOM);
	const path = (values: number[]) =>
		values.map((value, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join('');

	function follow(event: PointerEvent & { currentTarget: SVGSVGElement }) {
		const box = event.currentTarget.getBoundingClientRect();
		// The page can be zoomed or scaled, so the position is read as a share of the width.
		const place = ((event.clientX - box.left) / box.width) * width;
		at = Math.min(last, Math.max(0, Math.round(((place - LEFT) / (width - LEFT - RIGHT)) * last)));
	}

	const change = (values: number[]) =>
		new Intl.NumberFormat(locale, { maximumFractionDigits: 3, signDisplay: 'exceptZero' }).format(
			values[at] - values[at - 1]
		);
</script>

<div class="plot" bind:clientWidth={width}>
	<svg
		viewBox="0 0 {width} {HEIGHT}"
		height={HEIGHT}
		aria-hidden="true"
		onpointermove={follow}
		onpointerdown={follow}
	>
		{#each ticksOf(figure) as tick (tick)}
			<line class="level" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
			<text x={LEFT - 8} y={y(tick)} class="tick">{written(figure, tick, locale)}</text>
		{/each}
		{#each figure.labels as label, i (label)}
			<text x={x(i)} y={HEIGHT - 6} class={['place', i === at && 'is-at']}>{label}</text>
		{/each}
		<line class="here" x1={x(at)} x2={x(at)} y1={TOP} y2={HEIGHT - BOTTOM} />
		{#each figure.series as series, k (series.name)}
			<path d={path(series.values)} style:stroke="var(--nm-c{k + 1})" />
		{/each}
		{#each figure.series as series, k (series.name)}
			<circle cx={x(at)} cy={y(series.values[at])} r="5" style:fill="var(--nm-c{k + 1})" />
		{/each}
	</svg>
</div>
<div class="scrub">
	<Slider
		bind:value={at}
		max={last}
		label={m.researchLinePosition()}
		valuetext="{figure.labels[at]}: {figure.series
			.map((series) => `${series.name} ${written(figure, series.values[at], locale)}`)
			.join(', ')}"
	/>
</div>

<ul class="read" aria-label={figure.labels[at]}>
	{#each figure.series as series, k (series.name)}
		<li>
			<i style:background="var(--nm-c{k + 1})" aria-hidden="true"></i>
			<span lang="en">{series.name}</span>
			<strong>{written(figure, series.values[at], locale)}</strong>
			<small>
				{at > 0
					? m.researchLineChange({
							change: change(series.values),
							label: figure.labels[at - 1]
						})
					: ''}
			</small>
		</li>
	{/each}
</ul>

<style>
	svg {
		display: block;
		width: 100%;
		overflow: visible;
		cursor: crosshair;
		touch-action: pan-y;
	}
	.level {
		stroke: var(--line);
		stroke-width: 1;
	}
	.here {
		stroke: var(--muted);
		stroke-width: 1.5;
		stroke-dasharray: 3 3;
	}
	path {
		fill: none;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	circle {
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
	.place {
		text-anchor: middle;
	}
	.place.is-at {
		fill: var(--strong);
		font-weight: 800;
	}
	/* The thumb stands right below the line it moves: the plot starts at 48 px and ends 20 px
	   before the edge, and a thumb reaches half its width less far than the slider. */
	.scrub {
		margin: -0.25rem calc(20px - 0.8rem) 0 calc(48px - 0.8rem);
	}
	.read {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.read li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0 0.5rem;
		border-radius: 0.8rem;
		background: var(--bg-2);
		padding: 0.6rem 0.8rem;
		font-size: 0.85rem;
	}
	.read i {
		width: 0.9rem;
		height: 0.25rem;
		border-radius: 999px;
	}
	.read strong {
		grid-column: 1 / -1;
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
		font-variant-numeric: tabular-nums;
	}
	.read small {
		grid-column: 1 / -1;
		min-height: 1lh;
		font-size: 0.75rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
</style>
