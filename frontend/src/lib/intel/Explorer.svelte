<script lang="ts">
	/** The world by one figure: a map, the ranking beside it and a card for the country
	 *  somebody taps. Map, ranking and legend point at each other. */
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import { page } from '$app/state';
	import IconGlobe from '~icons/lucide/globe';
	import IconRefresh from '~icons/lucide/refresh-cw';
	import FilterChips from '../FilterChips.svelte';
	import SearchField from '../SearchField.svelte';
	import { localeState } from '../locale.svelte.js';
	import { keepInUrl } from '../navigate.js';
	import { COUNTRY_CODES, isCountryCode, regionFlag, regionName } from '../newsmix/regions.js';
	import { m } from '../paraglide/messages.js';
	import CountryCard from './CountryCard.svelte';
	import type WorldMapType from './WorldMap.svelte';
	import { findCountries } from './countries.js';
	import { MEASURE_NAME, MEASURE_NOTE, VIEW_NAME } from './labels.js';
	import type { ViewId } from './lands.js';
	import {
		MEASURES,
		NO_FIGURE,
		classes,
		ranked,
		shade,
		valuesOf,
		write,
		type MeasureId,
		type RegionRow
	} from './measures.js';

	interface Props {
		regions: RegionRow[];
		/** Countries with a report that has just come in. */
		fresh?: string[];
		now: number;
	}
	let { regions, fresh = [], now }: Props = $props();

	const VIEW_IDS = Object.keys(VIEW_NAME) as ViewId[];
	/** Rows of the ranking before somebody asks for all. */
	const FIRST = 12;

	const locale = $derived(localeState.value);
	const name = (code: string) => regionName(code, locale);

	// ── What is shown; all of it is part of the address ──

	const asked = page.url.searchParams;
	const known = <T extends string>(ids: readonly T[], value: string | null, standard: T): T =>
		ids.includes(value as T) ? (value as T) : standard;
	let measure = $state<MeasureId>(known(MEASURES, asked.get('show'), 'sources'));
	let view = $state<ViewId | 'own'>(known(VIEW_IDS, asked.get('view'), 'world'));
	const first = asked.get('country')?.toUpperCase() ?? '';
	let picked = $state<string | null>(isCountryCode(first) ? first : null);
	$effect(() =>
		keepInUrl({
			show: [measure, 'sources'],
			view: [view === 'own' ? 'world' : view, 'world'],
			country: [picked ?? '', '']
		})
	);

	const tables = $derived(
		Object.fromEntries(MEASURES.map((id) => [id, valuesOf(id, regions)])) as Record<
			MeasureId,
			Map<string, number>
		>
	);
	const values = $derived(tables[measure]);
	const ends = $derived(classes(measure, values.values()));
	const say = (value: number) => write(measure, value, locale);

	// ── Ranking ──

	let query = $state('');
	let all = $state(false);
	const rows = $derived(ranked(values, name));
	/** Bars start at zero, for a change on both sides of it. */
	const most = $derived(Math.max(...rows.map(([, value]) => Math.abs(value)), 0) || 1);
	const places = $derived(new Map(rows.map(([code], index) => [code, index + 1])));
	const found = $derived.by(() => {
		if (!query.trim()) return null;
		const codes = new Set(findCountries(COUNTRY_CODES, query, name));
		return [
			...rows.filter(([code]) => codes.has(code)),
			// A search finds every country, also those without a figure.
			...[...codes].filter((code) => !values.has(code)).map((code) => [code, null] as const)
		];
	});
	const shown = $derived(found ?? (all ? rows : rows.slice(0, FIRST)));

	// ── Pointing at each other ──

	let over = $state<string | null>(null);
	/** The class under the pointer in the legend, and the one somebody has pressed. */
	let pointed = $state<number | null>(null);
	let held = $state<number | null>(null);
	$effect(() => {
		void measure;
		held = null;
	});
	const lit = $derived(pointed ?? held);
	const span = (index: number) =>
		index === ends.length - 1
			? `≥ ${say(ends[index])}`
			: ends[index] === -Infinity
				? `< ${say(ends[1])}`
				: `${say(ends[index])} – ${say(ends[index + 1])}`;

	function open(code: string) {
		picked = code;
		query = '';
		map?.show(code);
	}

	// ── The map: its outlines weigh more than the rest of the page, so they come last ──

	let WorldMap = $state.raw<typeof WorldMapType>();
	let map = $state<{ show: (code: string) => void }>();
	let failed = $state(false);
	async function load() {
		failed = false;
		try {
			WorldMap = (await import('./WorldMap.svelte')).default;
		} catch {
			failed = true;
		}
	}
	onMount(load);
	// A link to a country opens with it in view.
	let shownFirst = false;
	$effect(() => {
		if (!map || shownFirst) return;
		shownFirst = true;
		if (picked) map.show(picked);
	});
</script>

<section class="explorer" aria-labelledby="intel-explorer">
	<header>
		<h2 id="intel-explorer">{m.intelExplore()}</h2>
		<FilterChips
			small
			label={m.intelMeasure()}
			options={MEASURES.map((id) => ({ id, label: MEASURE_NAME[id]() }))}
			bind:value={measure}
		/>
	</header>

	<div class="panes">
		<div class="left">
			<div class="canvas">
				{#if WorldMap}
					<WorldMap
						bind:this={map}
						bind:view
						bind:over
						{measure}
						{values}
						{ends}
						{name}
						{picked}
						{lit}
						{fresh}
						write={say}
						label={m.intelMapOf({ figure: MEASURE_NAME[measure]() })}
						onpick={(code) => (picked = code)}
					/>
				{:else if failed}
					<div class="state" role="alert">
						<p>{m.intelMapBroken()}</p>
						<button type="button" class="btn btn-outline btn-sm min-h-11" onclick={load}>
							<IconRefresh class="size-4" aria-hidden="true" />
							{m.errorRetry()}
						</button>
					</div>
				{:else}
					<div class="state waiting"><IconGlobe class="size-10" aria-hidden="true" /></div>
				{/if}
			</div>
			<div class="below">
				<FilterChips
					small
					label={m.intelView()}
					options={VIEW_IDS.map((id) => ({ id, label: VIEW_NAME[id]() }))}
					bind:value={() => view as ViewId, (next) => (view = next)}
				/>
				{#if ends.length}
					<div class="legend">
						<div class="scale" role="group" aria-label={m.intelLegend()}>
							{#each ends as end, index (index)}
								<button
									type="button"
									style:background={shade(index, ends.length, measure)}
									class={{ faint: lit !== null && lit !== index }}
									aria-pressed={held === index}
									aria-label={span(index)}
									title={span(index)}
									onclick={() => (held = held === index ? null : index)}
									onpointerenter={(event) => {
										if (event.pointerType === 'mouse') pointed = index;
									}}
									onpointerleave={() => (pointed = null)}
								></button>
								{#if index}
									<span class="tick" style:left="{(index / ends.length) * 100}%" aria-hidden="true">
										{say(end)}
									</span>
								{/if}
							{/each}
						</div>
						<span class="without">
							<span style:background={NO_FIGURE}></span>
							{m.intelNoFigure()}
						</span>
					</div>
				{/if}
				<p class="note">
					{MEASURE_NOTE[measure]()}
					{#if measure === 'power'}
						<a href="/docs/intel#{m.intelPowerAnchor()}">{m.intelPowerDocs()}</a>
					{/if}
				</p>
			</div>
		</div>

		<div class="side">
			{#if picked}
				{#key picked}
					<div in:fade={{ duration: prefersReducedMotion.current ? 0 : 180 }}>
						<CountryCard
							code={picked}
							row={regions.find((row) => row.region === picked) ?? null}
							{tables}
							{now}
							bind:measure
							onclose={() => (picked = null)}
						/>
					</div>
				{/key}
			{:else}
				<div class="ranking">
					<SearchField
						bind:value={query}
						label={m.intelFindCountry()}
						found={found ? String(found.length) : undefined}
						onkeydown={(event) => {
							if (event.key === 'Enter' && found?.length) open(found[0][0]);
						}}
					/>
					<ol aria-label={MEASURE_NAME[measure]()}>
						{#each shown as [code, value] (code)}
							<li>
								<a
									href="/intel/{code}"
									class={{ over: over === code }}
									onpointerenter={() => (over = code)}
									onpointerleave={() => (over = null)}
									onfocus={() => (over = code)}
									onblur={() => (over = null)}
								>
									<span class="place">{places.get(code) ?? ''}</span>
									<span class="flag" aria-hidden="true">{regionFlag(code) ?? ''}</span>
									<span class="name">{name(code)}</span>
									<span class="value">{value === null ? '–' : say(value)}</span>
									{#if value !== null}
										<span class={['bar', measure === 'change' && 'both']} aria-hidden="true">
											<span class={{ less: value < 0 }} style:--share={Math.abs(value) / most}
											></span>
										</span>
									{/if}
								</a>
							</li>
						{/each}
					</ol>
					{#if found && !found.length}
						<p class="none">{m.intelNoCountry()}</p>
					{:else if !rows.length && !found}
						<p class="none">{m.intelMapEmpty()}</p>
					{:else if !found && rows.length > FIRST}
						<button type="button" class="more" onclick={() => (all = !all)}>
							{all ? m.intelShowLess() : m.intelShowAll({ count: rows.length })}
						</button>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	.explorer {
		overflow: clip;
		border: 1px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
	}
	header {
		display: grid;
		gap: 0.7rem;
		border-bottom: 1px solid var(--line);
		padding: 0.9rem 1rem;
	}
	h2 {
		font-family: var(--font-display);
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--strong);
	}
	.left {
		display: flex;
		min-width: 0;
		flex-direction: column;
	}
	.canvas {
		position: relative;
		height: clamp(15rem, 60vw, 26rem);
		flex: 1 0 auto;
	}
	.state {
		display: grid;
		height: 100%;
		place-content: center;
		justify-items: center;
		gap: 0.75rem;
		background: color-mix(in oklab, var(--accent) 5%, var(--card));
		padding: 1rem;
		text-align: center;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.below {
		display: grid;
		gap: 0.8rem;
		border-top: 1px solid var(--line);
		padding: 0.8rem 1rem 1rem;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 0.75rem 1.25rem;
	}
	.scale {
		position: relative;
		display: flex;
		width: min(100%, 24rem);
		height: 2.1rem;
		gap: 2px;
	}
	.scale button {
		position: relative;
		height: 0.8rem;
		flex: 1;
		transition: opacity 180ms ease;
	}
	.scale button:first-child {
		border-radius: 999px 0 0 999px;
	}
	.scale button:nth-last-child(1 of button) {
		border-radius: 0 999px 999px 0;
	}
	.scale button::after {
		content: '';
		position: absolute;
		inset: -0.6rem 0 -1.3rem;
	}
	.scale button[aria-pressed='true'] {
		box-shadow:
			0 0 0 2px var(--card),
			0 0 0 4px var(--strong);
		z-index: 1;
	}
	.faint {
		opacity: 0.3;
	}
	.tick {
		position: absolute;
		top: 1rem;
		transform: translateX(-50%);
		white-space: nowrap;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		pointer-events: none;
		color: var(--muted);
	}
	.without {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.75rem;
		line-height: 0.8rem;
		color: var(--muted);
	}
	.without span {
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 0.25rem;
	}
	.note {
		font-size: 0.8rem;
		line-height: 1.45;
		color: var(--muted);
	}
	.note a {
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.side {
		border-top: 1px solid var(--line);
	}
	.ranking {
		display: grid;
		gap: 0.6rem;
		padding: 0.9rem 0.6rem;
	}
	.ranking > :global(.search-field) {
		margin-inline: 0.4rem;
	}
	li a {
		display: grid;
		min-height: 2.5rem;
		grid-template-columns: 1.5rem 1.4rem minmax(0, 1fr) auto;
		align-content: center;
		align-items: center;
		gap: 0.15rem 0.5rem;
		border-radius: 0.6rem;
		padding: 0.3rem 0.4rem;
		font-size: 0.875rem;
		transition: background-color 120ms ease;
	}
	li a:hover,
	li a.over {
		background: var(--accent-soft);
	}
	.place {
		text-align: right;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.flag {
		text-align: center;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 600;
		color: var(--strong);
	}
	.value {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	.bar {
		display: block;
		height: 3px;
		grid-column: 3 / -1;
		border-radius: 2px;
		background: var(--bg-2);
	}
	.bar span {
		display: block;
		width: max(3px, calc(var(--share) * 100%));
		height: 100%;
		border-radius: inherit;
		background: var(--accent);
		transition: width 350ms ease;
	}
	.bar.both span {
		width: max(3px, calc(var(--share) * 50%));
		margin-left: 50%;
	}
	.bar.both .less {
		margin-left: calc(50% - var(--share) * 50%);
		background: #dc6a2c;
	}
	.none {
		padding: 0.5rem;
		font-size: 0.875rem;
		color: var(--muted);
	}
	.more {
		min-height: 2.75rem;
		border-radius: 0.6rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.more:hover {
		background: var(--bg-2);
	}
	@media (width >= 64rem) {
		.panes {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 21.5rem;
		}
		.side {
			position: relative;
			border-top: 0;
			border-left: 1px solid var(--line);
		}
		.side > * {
			position: absolute;
			inset: 0;
			align-content: start;
			overflow-y: auto;
			scrollbar-width: thin;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.waiting :global(svg) {
			animation: wait 1.6s ease-in-out infinite alternate;
		}
	}
	@keyframes wait {
		from {
			opacity: 0.25;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		li a,
		.bar span,
		.scale button {
			transition: none;
		}
	}
</style>
