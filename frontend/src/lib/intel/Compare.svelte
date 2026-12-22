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
</script>

{#snippet shape(index: number)}<span class={['shape', `shape-${index}`]}></span>{/snippet}

{#snippet row(
	label: string,
	id: string,
	line: Line,
	say: (value: number) => string,
	year: string | null
)}
	<li>
		<span class="what">
			{label}
			{#if year}<small>{year}</small>{/if}
		</span>
		<span class="values">
			{#each line.marks as mark, index (codes[index])}
				{#if codes.length > 1 || mark}
					<span class="value">
						{#if codes.length > 1}
							{@render shape(index)}
							<span class="sr-only">{name(codes[index])}:</span>
						{/if}
						{mark ? say(mark.value) : '–'}
					</span>
				{/if}
			{/each}
			{#if codes.length === 1 && line.place}
				<small>{m.intelPlace({ place: line.place, count: line.all.length })}</small>
			{/if}
		</span>
		<span
			class="strip"
			aria-hidden="true"
			onpointermove={(event) => point(event, line)}
			onpointerdown={(event) => point(event, line)}
			onpointerleave={() => (tip = null)}
		>
			<svg viewBox="0 0 100 10" preserveAspectRatio="none">
				<path d={line.all.map(({ at }) => `M${(at * 100).toFixed(2)} 0V10`).join('')} />
			</svg>
			{#each line.marks.toReversed() as mark (mark?.code)}
				{#if mark}
					{const index = $derived(codes.indexOf(mark.code))}
					<span
						class={['shape', 'on-line', `shape-${index}`]}
						style:left="{mark.at * 100}%"
						in:fade={{ duration: still }}
					></span>
				{/if}
			{/each}
			{#if tip?.id === id}
				<span class="tip" style:left="clamp(4rem, {tip.mark.at * 100}%, calc(100% - 4rem))">
					{regionFlag(tip.mark.code)}
					{name(tip.mark.code)}
					<strong>{say(tip.mark.value)}</strong>
				</span>
			{/if}
		</span>
	</li>
{/snippet}

<section class="compare" aria-labelledby="country-figures">
	<h2 id="country-figures" class="i-h2">{m.intelPowerAndFigures()}</h2>
	<p class="i-lead">{m.intelCompareText()}</p>

	<ul class="heads">
		{#each heads as head, index (head.code)}
			<li animate:flip={{ duration: still }} in:fade={{ duration: still }}>
				<p class="who">
					{@render shape(index)}
					<span aria-hidden="true">{regionFlag(head.code) ?? ''}</span>
					{#if index}
						<a href="/intel/{head.code}">{name(head.code)}</a>
						<button
							type="button"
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
					<p class="score">
						<strong>{score.format(head.power.score)}</strong>
						{#if head.place}
							<span>{m.intelPlace({ place: head.place, count: scores.size })}</span>
						{/if}
					</p>
					{#if head.band}
						<p class="band">
							{m.intelPowerBand({
								low: score.format(head.band.low),
								high: score.format(head.band.high)
							})}
						</p>
					{/if}
				{:else}
					<p class="band">{m.intelPowerNone()}</p>
				{/if}
			</li>
		{/each}
		{#if others.length < MOST_COMPARED}
			<li class="add">
				<label>
					<span>{m.intelCompareAdd()}</span>
					<select
						class="select"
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
				<div class="offers">
					{#each suggested.slice(0, 3) as other (other)}
						<button type="button" onclick={() => add(other)}>
							<IconPlus class="size-3.5" aria-hidden="true" />
							{name(other)}
						</button>
					{/each}
				</div>
			</li>
		{/if}
	</ul>

	<div class="blocks">
		{#if pillars.length}
			<div>
				<h3>{m.intelPowerTitle()}</h3>
				<ul class="lines">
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
				<p class="source">
					{m.intelPowerHint()}
					<a href="/docs/intel#{m.intelPowerAnchor()}">{m.intelPowerDocs()}</a>
				</p>
			</div>
		{/if}
		{#if figures.length}
			<div>
				<h3>{m.intelFactsTitle()}</h3>
				<ul class="lines">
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
				<p class="source">{m.intelFiguresSource()}</p>
			</div>
		{/if}
	</div>
</section>

<style>
	.compare {
		--tone-0: var(--accent);
		--tone-1: light-dark(#e08a00, #f0a030);
		--tone-2: light-dark(#c2255c, #e24d8b);
		--tone-3: light-dark(#5c3bbf, #9887ef);
	}
	/* Each country has a colour and a shape, so that neither has to be told apart alone. */
	.shape {
		display: inline-block;
		width: 0.7rem;
		height: 0.7rem;
		flex: none;
		background: var(--tone-0);
	}
	.shape-0 {
		border-radius: 999px;
	}
	.shape-1 {
		border-radius: 2px;
		background: var(--tone-1);
	}
	.shape-2 {
		transform: rotate(45deg) scale(0.88);
		border-radius: 1px;
		background: var(--tone-2);
	}
	.shape-3 {
		border: 3px solid var(--tone-3);
		border-radius: 999px;
		background: var(--card);
	}
	.heads {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
		gap: 0.75rem;
		margin-top: 0.9rem;
	}
	.heads > li {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 0.8rem 1rem;
	}
	.who {
		display: flex;
		min-height: 1.75rem;
		align-items: center;
		gap: 0.5rem;
		font-weight: 700;
		line-height: 1.2;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.who a:hover {
		color: var(--accent);
	}
	.who button {
		position: relative;
		display: grid;
		width: 1.9rem;
		height: 1.9rem;
		flex: none;
		place-items: center;
		margin: -0.2rem -0.45rem -0.2rem auto;
		border-radius: 999px;
		color: var(--muted);
	}
	.who button::after {
		content: '';
		position: absolute;
		inset: -0.45rem;
	}
	.who button:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.score {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.score strong {
		font-size: 1.6rem;
		font-weight: 800;
		line-height: 1.3;
		color: var(--strong);
	}
	.band {
		font-size: 0.78rem;
		line-height: 1.4;
		color: var(--muted);
	}
	.heads .add {
		display: grid;
		align-content: center;
		gap: 0.6rem;
		border-style: dashed;
		background: transparent;
	}
	.add label > span {
		display: block;
		margin-bottom: 0.35rem;
		font-size: 0.85rem;
		font-weight: 700;
		color: var(--strong);
	}
	.add .select {
		width: 100%;
		min-height: 2.75rem;
		font-size: 1rem;
	}
	.offers {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.offers button {
		position: relative;
		display: inline-flex;
		min-height: 2.1rem;
		align-items: center;
		gap: 0.3rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0 0.7rem;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--strong);
		transition: border-color 150ms ease;
	}
	.offers button::after {
		content: '';
		position: absolute;
		inset: -0.25rem 0;
	}
	.offers button:hover {
		border-color: var(--accent);
	}
	.blocks {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		align-items: start;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}
	.blocks > div {
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--card);
		padding: 1rem 1.1rem;
	}
	h3 {
		font-size: 0.95rem;
		font-weight: 800;
		color: var(--strong);
	}
	.lines {
		display: grid;
		gap: 0.85rem;
		margin-top: 0.8rem;
	}
	.lines li {
		display: grid;
		grid-template-columns: minmax(0, auto) minmax(0, 1fr);
		align-items: baseline;
		gap: 0.1rem 0.9rem;
		font-size: 0.875rem;
	}
	.what {
		color: var(--ink);
	}
	small {
		margin-left: 0.2rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.values {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: flex-end;
		gap: 0.1rem 0.8rem;
	}
	.value {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.value .shape {
		width: 0.55rem;
		height: 0.55rem;
		border-width: 2px;
	}
	.strip {
		position: relative;
		height: 1.5rem;
		grid-column: 1 / -1;
		margin-inline: 0.35rem;
		touch-action: pan-y;
	}
	.strip svg {
		position: absolute;
		inset: 0.4rem 0;
		width: 100%;
		height: 0.7rem;
		overflow: visible;
	}
	.strip path {
		fill: none;
		stroke: color-mix(in oklab, var(--muted) 55%, var(--card));
		stroke-width: 1.5px;
		vector-effect: non-scaling-stroke;
	}
	.strip::before {
		content: '';
		position: absolute;
		inset: 50% 0 auto;
		border-top: 1px solid var(--line);
	}
	.on-line {
		position: absolute;
		top: 50%;
		width: 0.85rem;
		height: 0.85rem;
		margin: -0.425rem 0 0 -0.425rem;
		box-shadow: 0 0 0 2px var(--card);
		transition: left 350ms ease;
	}
	.tip {
		position: absolute;
		bottom: calc(100% - 0.1rem);
		z-index: 2;
		display: grid;
		width: max-content;
		max-width: 12rem;
		transform: translateX(-50%);
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--card);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.18);
		padding: 0.3rem 0.6rem;
		font-size: 0.78rem;
		line-height: 1.35;
		pointer-events: none;
		color: var(--ink);
	}
	.tip strong {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.source {
		margin-top: 1rem;
		font-size: 0.78rem;
		line-height: 1.5;
		color: var(--muted);
	}
	.source a {
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.on-line,
		.offers button {
			transition: none;
		}
	}
</style>
