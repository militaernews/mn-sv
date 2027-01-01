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

<div class="w-full" bind:clientWidth={width}>
	<svg
		class="block w-full touch-pan-y overflow-visible cursor-crosshair"
		viewBox="0 0 {width} {HEIGHT}"
		height={HEIGHT}
		aria-hidden="true"
		onpointermove={follow}
		onpointerdown={follow}
	>
		{#each ticksOf(figure) as tick (tick)}
			<line class="stroke-line stroke-1" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
			<text
				x={LEFT - 8}
				y={y(tick)}
				class="fill-muted text-[12px] tabular-nums [text-anchor:end] [dominant-baseline:middle]"
				>{written(figure, tick, locale)}</text
			>
		{/each}
		{#each figure.labels as label, i (label)}
			<text
				x={x(i)}
				y={HEIGHT - 6}
				class={[
					'text-[12px] tabular-nums [text-anchor:middle]',
					i === at ? 'fill-strong font-extrabold' : 'fill-muted'
				]}>{label}</text
			>
		{/each}
		<line
			class="stroke-muted stroke-[1.5] [stroke-dasharray:3_3]"
			x1={x(at)}
			x2={x(at)}
			y1={TOP}
			y2={HEIGHT - BOTTOM}
		/>
		{#each figure.series as series, k (series.name)}
			<path
				d={path(series.values)}
				class="fill-none stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
				style:stroke="var(--nm-c{k + 1})"
			/>
		{/each}
		{#each figure.series as series, k (series.name)}
			<circle
				cx={x(at)}
				cy={y(series.values[at])}
				r="5"
				class="stroke-card stroke-2"
				style:fill="var(--nm-c{k + 1})"
			/>
		{/each}
	</svg>
</div>
<div class="-mt-1 mr-[calc(20px_-_0.8rem)] mb-0 ml-[calc(48px_-_0.8rem)]">
	<Slider
		bind:value={at}
		max={last}
		label={m.researchLinePosition()}
		valuetext="{figure.labels[at]}: {figure.series
			.map((series) => `${series.name} ${written(figure, series.values[at], locale)}`)
			.join(', ')}"
	/>
</div>

<ul
	class="mt-2 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-2"
	aria-label={figure.labels[at]}
>
	{#each figure.series as series, k (series.name)}
		<li
			class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 rounded-[0.8rem] bg-page-2 px-[0.8rem] py-[0.6rem] text-[0.85rem]"
		>
			<i
				class="h-1 w-[0.9rem] rounded-full"
				style:background="var(--nm-c{k + 1})"
				aria-hidden="true"
			></i>
			<span lang="en">{series.name}</span>
			<strong class="col-span-full text-[1.15rem] font-extrabold text-strong tabular-nums"
				>{written(figure, series.values[at], locale)}</strong
			>
			<small class="col-span-full min-h-[1lh] text-xs text-muted tabular-nums">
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
