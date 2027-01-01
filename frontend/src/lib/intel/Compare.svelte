<script lang="ts">
	/** The published figures of a country, each on a line with all the others, and next to
	 *  up to three countries somebody picks. */
	import { untrack } from 'svelte';
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import { page } from '$app/state';
	import IconPlus from '~icons/lucide/plus';
	import IconX from '~icons/lucide/x';
	import { localeState } from '../locale.svelte.js';
	import { keepInUrl } from '../navigate.js';
	import { regionFlag, regionName } from '../newsmix/regions.js';
	import { m } from '../paraglide/messages.js';
	import {
		COMPARABLE,
		MOST_COMPARED,
		figureLines,
		pillarLines,
		withOf,
		writeFigure,
		yearOf,
		type Line,
		type Mark
	} from './figures.js';
	import { FIGURE_NAME, PILLAR_NAME } from './labels.js';
	import { placeOf, valuesOf } from './measures.js';
	import { powerIndex, powerSensitivity } from './power.js';

	interface Props {
		code: string;
		/** Countries around it, which are the first to be suggested. */
		nearby: string[];
	}
	let { code, nearby }: Props = $props();

	const locale = $derived(localeState.value);
	const name = (other: string) => regionName(other, locale);
	const still = $derived(prefersReducedMotion.current ? 0 : 200);

	// Read once: the page builds this section anew for every country.
	let others = $state(untrack(() => withOf(page.url.searchParams.get('with'), code)));
	$effect(() => keepInUrl({ with: [others.join(','), ''] }));

	const codes = $derived([code, ...others]);
	const pillars = $derived(pillarLines(codes));
	const figures = $derived(figureLines(codes));
	const scores = valuesOf('power', []);
	const heads = $derived(
		codes.map((other) => ({
			code: other,
			power: powerIndex(other),
			band: powerSensitivity(other),
			place: placeOf(scores, other)
		}))
	);

	const free = $derived(COMPARABLE.filter((other) => !codes.includes(other)));
	const suggested = $derived(
		[...nearby, 'US', 'CN', 'RU', 'DE'].filter(
			(other, index, list) => free.includes(other) && list.indexOf(other) === index
		)
	);
	function add(other: string) {
		if (others.length < MOST_COMPARED && free.includes(other)) others = [...others, other];
	}

	/** The country closest to the pointer on one of the lines. */
	let tip = $state<{ id: string; mark: Mark } | null>(null);
	function point(event: PointerEvent & { currentTarget: HTMLElement }, line: Line) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		const at = (event.clientX - left) / width;
		const mark = line.all.reduce((best, next) =>
			Math.abs(next.at - at) < Math.abs(best.at - at) ? next : best
		);
		tip = { id: line.id, mark };
	}
	const number = $derived(new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }));
	const score = $derived(
		new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
	);
	const SHAPES = [
		'rounded-full bg-[var(--tone-0)]',
		'rounded-[2px] bg-[var(--tone-1)]',
		'rotate-45 scale-[0.88] rounded-[1px] bg-[var(--tone-2)]',
		'rounded-full border-solid border-[var(--tone-3)] bg-card'
	];
</script>

{#snippet shape(index: number, small = false)}<span
		class={[
			'inline-block flex-none',
			small ? 'size-[0.55rem]' : 'size-[0.7rem]',
			index === 3 && (small ? 'border-2' : 'border-[3px]'),
			SHAPES[index]
		]}
	></span>{/snippet}

{#snippet row(
	label: string,
	id: string,
	line: Line,
	say: (value: number) => string,
	year: string | null
)}
	<li
		class="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] items-baseline gap-x-[0.9rem] gap-y-[0.1rem] text-sm"
	>
		<span class="text-ink">
			{label}
			{#if year}<small class="ml-[0.2rem] text-xs tabular-nums text-muted">{year}</small>{/if}
		</span>
		<span class="flex flex-wrap items-baseline justify-end gap-x-[0.8rem] gap-y-[0.1rem]">
			{#each line.marks as mark, index (codes[index])}
				{#if codes.length > 1 || mark}
					<span class="inline-flex items-center gap-[0.35rem] font-bold tabular-nums text-strong">
						{#if codes.length > 1}
							{@render shape(index, true)}
							<span class="sr-only">{name(codes[index])}:</span>
						{/if}
						{mark ? say(mark.value) : '–'}
					</span>
				{/if}
			{/each}
			{#if codes.length === 1 && line.place}
				<small class="ml-[0.2rem] text-xs tabular-nums text-muted"
					>{m.intelPlace({ place: line.place, count: line.all.length })}</small
				>
			{/if}
		</span>
		<span
			class="relative col-span-full mx-[0.35rem] h-6 touch-pan-y before:absolute before:inset-x-0 before:top-1/2 before:border-t before:border-line before:content-['']"
			aria-hidden="true"
			onpointermove={(event) => point(event, line)}
			onpointerdown={(event) => point(event, line)}
			onpointerleave={() => (tip = null)}
		>
			<svg
				class="absolute inset-x-0 top-[0.4rem] h-[0.7rem] w-full overflow-visible"
				viewBox="0 0 100 10"
				preserveAspectRatio="none"
			>
				<path
					class="fill-none stroke-[color-mix(in_oklab,var(--muted)_55%,var(--card))] [stroke-width:1.5px] [vector-effect:non-scaling-stroke]"
					d={line.all.map(({ at }) => `M${(at * 100).toFixed(2)} 0V10`).join('')}
				/>
			</svg>
			{#each line.marks.toReversed() as mark (mark?.code)}
				{#if mark}
					{const index = $derived(codes.indexOf(mark.code))}
					<span
						class={[
							'absolute top-1/2 -ml-[0.425rem] -mt-[0.425rem] size-[0.85rem] shadow-[0_0_0_2px_var(--card)] transition-[left] duration-[350ms] ease-[ease] motion-reduce:transition-none',
							index === 3 && 'border-[3px]',
							SHAPES[index]
						]}
						style:left="{mark.at * 100}%"
						in:fade={{ duration: still }}
					></span>
				{/if}
			{/each}
			{#if tip?.id === id}
				<span
					class="pointer-events-none absolute bottom-[calc(100%_-_0.1rem)] z-[2] grid w-max max-w-[12rem] -translate-x-1/2 rounded-[0.6rem] border border-line bg-card px-[0.6rem] py-[0.3rem] text-[0.78rem] leading-[1.35] text-ink shadow-[0_6px_20px_rgb(0_0_0_/_0.18)]"
					style:left="clamp(4rem, {tip.mark.at * 100}%, calc(100% - 4rem))"
				>
					{regionFlag(tip.mark.code)}
					{name(tip.mark.code)}
					<strong class="tabular-nums text-strong">{say(tip.mark.value)}</strong>
				</span>
			{/if}
		</span>
	</li>
{/snippet}

<section
	class="[--tone-0:var(--accent)] [--tone-1:light-dark(#e08a00,#f0a030)] [--tone-2:light-dark(#c2255c,#e24d8b)] [--tone-3:light-dark(#5c3bbf,#9887ef)]"
	aria-labelledby="country-figures"
>
	<h2
		id="country-figures"
		class="[font-family:var(--font-display)] text-[1.3rem] font-extrabold tracking-[-0.01em] text-strong"
	>
		{m.intelPowerAndFigures()}
	</h2>
	<p class="mt-[0.3rem] max-w-[44rem] text-[0.925rem] leading-[1.5] text-muted">
		{m.intelCompareText()}
	</p>

	<ul class="mt-[0.9rem] grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-3">
		{#each heads as head, index (head.code)}
			<li
				class="rounded-2xl border border-line bg-card px-4 py-[0.8rem]"
				animate:flip={{ duration: still }}
				in:fade={{ duration: still }}
			>
				<p
					class="flex min-h-7 items-center gap-2 font-bold leading-[1.2] [overflow-wrap:anywhere] text-strong"
				>
					{@render shape(index)}
					<span aria-hidden="true">{regionFlag(head.code) ?? ''}</span>
					{#if index}
						<a class="hover:text-accent" href="/intel/{head.code}">{name(head.code)}</a>
						<button
							type="button"
							class="relative ml-auto -my-[0.2rem] -mr-[0.45rem] grid size-[1.9rem] flex-none place-items-center rounded-full text-muted after:absolute after:inset-[-0.45rem] after:content-[''] hover:bg-page-2 hover:text-strong"
							aria-label="{m.intelCompareRemove()}: {name(head.code)}"
							title={m.intelCompareRemove()}
							onclick={() => (others = others.filter((other) => other !== head.code))}
						>
							<IconX class="size-4" aria-hidden="true" />
						</button>
					{:else}
						<span>{name(head.code)}</span>
					{/if}
				</p>
				{#if head.power}
					<p class="flex items-baseline gap-2 text-[0.8rem] tabular-nums text-muted">
						<strong class="text-[1.6rem] leading-[1.3] font-extrabold text-strong"
							>{score.format(head.power.score)}</strong
						>
						{#if head.place}
							<span>{m.intelPlace({ place: head.place, count: scores.size })}</span>
						{/if}
					</p>
					{#if head.band}
						<p class="text-[0.78rem] leading-[1.4] text-muted">
							{m.intelPowerBand({
								low: score.format(head.band.low),
								high: score.format(head.band.high)
							})}
						</p>
					{/if}
				{:else}
					<p class="text-[0.78rem] leading-[1.4] text-muted">{m.intelPowerNone()}</p>
				{/if}
			</li>
		{/each}
		{#if others.length < MOST_COMPARED}
			<li
				class="grid content-center gap-[0.6rem] rounded-2xl border border-dashed border-line bg-transparent px-4 py-[0.8rem]"
			>
				<label>
					<span class="mb-[0.35rem] block text-[0.85rem] font-bold text-strong"
						>{m.intelCompareAdd()}</span
					>
					<select
						class="select min-h-11 w-full text-base"
						value=""
						onchange={(event) => {
							add(event.currentTarget.value);
							event.currentTarget.value = '';
						}}
					>
						<option value="" disabled>{m.intelCompareChoose()}</option>
						{#each free.toSorted((a, b) => name(a).localeCompare(name(b), locale)) as other (other)}
							<option value={other}>{name(other)}</option>
						{/each}
					</select>
				</label>
				<div class="flex flex-wrap gap-[0.4rem]">
					{#each suggested.slice(0, 3) as other (other)}
						<button
							type="button"
							class="relative inline-flex min-h-[2.1rem] items-center gap-[0.3rem] rounded-full border border-line px-[0.7rem] text-[0.8rem] font-bold text-strong transition-[border-color] duration-150 ease-[ease] after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:border-accent motion-reduce:transition-none"
							onclick={() => add(other)}
						>
							<IconPlus class="size-3.5" aria-hidden="true" />
							{name(other)}
						</button>
					{/each}
				</div>
			</li>
		{/if}
	</ul>

	<div class="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] items-start gap-3">
		{#if pillars.length}
			<div class="rounded-2xl border border-line bg-card px-[1.1rem] py-4">
				<h3 class="text-[0.95rem] font-extrabold text-strong">{m.intelPowerTitle()}</h3>
				<ul class="mt-[0.8rem] grid gap-[0.85rem]">
					{#each pillars as line (line.id)}
						{@render row(
							PILLAR_NAME[line.id](),
							line.id,
							line,
							(value) => number.format(value),
							null
						)}
					{/each}
				</ul>
				<p class="mt-4 text-[0.78rem] leading-normal text-muted">
					{m.intelPowerHint()}
					<a
						class="text-accent underline underline-offset-2"
						href="/docs/intel#{m.intelPowerAnchor()}">{m.intelPowerDocs()}</a
					>
				</p>
			</div>
		{/if}
		{#if figures.length}
			<div class="rounded-2xl border border-line bg-card px-[1.1rem] py-4">
				<h3 class="text-[0.95rem] font-extrabold text-strong">{m.intelFactsTitle()}</h3>
				<ul class="mt-[0.8rem] grid gap-[0.85rem]">
					{#each figures as line (line.id)}
						{@render row(
							FIGURE_NAME[line.id](),
							line.id,
							line,
							(value) => writeFigure(line.id, value, locale),
							yearOf(line.id, code)
						)}
					{/each}
				</ul>
				<p class="mt-4 text-[0.78rem] leading-normal text-muted">{m.intelFiguresSource()}</p>
			</div>
		{/if}
	</div>
</section>
