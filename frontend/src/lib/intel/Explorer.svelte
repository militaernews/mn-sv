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

<section
	class="overflow-clip rounded-[1.1rem] border border-line bg-card"
	aria-labelledby="intel-explorer"
>
	<header class="grid gap-[0.7rem] border-b border-line px-4 py-[0.9rem]">
		<h2
			id="intel-explorer"
			class="[font-family:var(--font-display)] text-[1.15rem] font-extrabold text-strong"
		>
			{m.intelExplore()}
		</h2>
		<FilterChips
			small
			label={m.intelMeasure()}
			options={MEASURES.map((id) => ({ id, label: MEASURE_NAME[id]() }))}
			bind:value={measure}
		/>
	</header>

	<div class="lg:grid lg:grid-cols-[minmax(0,1fr)_21.5rem]">
		<div class="flex min-w-0 flex-col">
			<div class="relative h-[clamp(15rem,60vw,26rem)] flex-[1_0_auto]">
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
					<div
						class="grid h-full place-content-center justify-items-center gap-3 bg-[color-mix(in_oklab,var(--accent)_5%,var(--card))] p-4 text-center text-[0.9rem] text-muted"
						role="alert"
					>
						<p>{m.intelMapBroken()}</p>
						<button
							type="button"
							class="btn h-auto min-h-11 rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 min-h-9 relative px-3.5 text-[0.825rem] after:absolute after:inset-x-0 after:-inset-y-1.5 min-h-11"
							onclick={load}
						>
							<IconRefresh class="size-4" aria-hidden="true" />
							{m.errorRetry()}
						</button>
					</div>
				{:else}
					<div
						class="grid h-full place-content-center justify-items-center gap-3 bg-[color-mix(in_oklab,var(--accent)_5%,var(--card))] p-4 text-center text-[0.9rem] text-muted"
					>
						<IconGlobe
							class="size-10 motion-safe:animate-[explorer-wait_1.6s_ease-in-out_infinite_alternate]"
							aria-hidden="true"
						/>
					</div>
				{/if}
			</div>
			<div class="grid gap-[0.8rem] border-t border-line px-4 pt-[0.8rem] pb-4">
				<FilterChips
					small
					label={m.intelView()}
					options={VIEW_IDS.map((id) => ({ id, label: VIEW_NAME[id]() }))}
					bind:value={() => view as ViewId, (next) => (view = next)}
				/>
				{#if ends.length}
					<div class="flex flex-wrap items-start gap-x-5 gap-y-3">
						<div
							class="relative flex h-[2.1rem] w-[min(100%,24rem)] gap-[2px]"
							role="group"
							aria-label={m.intelLegend()}
						>
							{#each ends as end, index (index)}
								<button
									type="button"
									style:background={shade(index, ends.length, measure)}
									class={[
										"relative h-[0.8rem] flex-1 transition-opacity duration-[180ms] ease-[ease] after:absolute after:inset-x-0 after:-top-[0.6rem] after:-bottom-[1.3rem] after:content-[''] aria-pressed:z-[1] aria-pressed:shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--strong)] motion-reduce:transition-none",
										index === 0 && 'rounded-l-full',
										index === ends.length - 1 && 'rounded-r-full',
										lit !== null && lit !== index && 'opacity-30'
									]}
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
									<span
										class="pointer-events-none absolute top-4 -translate-x-1/2 text-xs whitespace-nowrap tabular-nums text-muted"
										style:left="{(index / ends.length) * 100}%"
										aria-hidden="true"
									>
										{say(end)}
									</span>
								{/if}
							{/each}
						</div>
						<span class="inline-flex items-center gap-[0.4rem] text-xs leading-[0.8rem] text-muted">
							<span class="size-[0.8rem] rounded" style:background={NO_FIGURE}></span>
							{m.intelNoFigure()}
						</span>
					</div>
				{/if}
				<p class="text-[0.8rem] leading-[1.45] text-muted">
					{MEASURE_NOTE[measure]()}
					{#if measure === 'power'}
						<a
							class="text-accent underline underline-offset-2"
							href="/docs/intel#{m.intelPowerAnchor()}">{m.intelPowerDocs()}</a
						>
					{/if}
				</p>
			</div>
		</div>

		<div
			class="border-t border-line lg:relative lg:border-t-0 lg:border-l lg:border-line lg:[&>*]:absolute lg:[&>*]:inset-0 lg:[&>*]:content-start lg:[&>*]:overflow-y-auto lg:[&>*]:[scrollbar-width:thin]"
		>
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
				<div class="grid gap-[0.6rem] px-[0.6rem] py-[0.9rem]">
					<SearchField
						bind:value={query}
						label={m.intelFindCountry()}
						found={found ? String(found.length) : undefined}
						class="mx-[0.4rem]"
						onkeydown={(event) => {
							if (event.key === 'Enter' && found?.length) open(found[0][0]);
						}}
					/>
					<ol aria-label={MEASURE_NAME[measure]()}>
						{#each shown as [code, value] (code)}
							<li>
								<a
									href="/intel/{code}"
									class={[
										'grid min-h-10 grid-cols-[1.5rem_1.4rem_minmax(0,1fr)_auto] content-center items-center gap-x-2 gap-y-[0.15rem] rounded-[0.6rem] px-[0.4rem] py-[0.3rem] text-sm transition-colors duration-[120ms] ease-[ease] hover:bg-accent-soft motion-reduce:transition-none',
										over === code && 'bg-accent-soft'
									]}
									onpointerenter={() => (over = code)}
									onpointerleave={() => (over = null)}
									onfocus={() => (over = code)}
									onblur={() => (over = null)}
								>
									<span class="text-right text-xs tabular-nums text-muted"
										>{places.get(code) ?? ''}</span
									>
									<span class="text-center" aria-hidden="true">{regionFlag(code) ?? ''}</span>
									<span
										class="overflow-hidden text-ellipsis whitespace-nowrap font-semibold text-strong"
										>{name(code)}</span
									>
									<span class="font-bold tabular-nums text-strong"
										>{value === null ? '–' : say(value)}</span
									>
									{#if value !== null}
										<span
											class="mt-[0.15rem] block h-[3px] rounded-[2px] bg-page-2 [grid-column:3_/_-1]"
											aria-hidden="true"
										>
											<span
												class={[
													'block h-full rounded-[inherit] transition-[width] duration-[350ms] ease-[ease] motion-reduce:transition-none',
													measure === 'change'
														? value < 0
															? 'ml-[calc(50%_-_var(--share)*50%)] w-[max(3px,calc(var(--share)*50%))] bg-[#dc6a2c]'
															: 'ml-[50%] w-[max(3px,calc(var(--share)*50%))] bg-accent'
														: 'w-[max(3px,calc(var(--share)*100%))] bg-accent'
												]}
												style:--share={Math.abs(value) / most}
											></span>
										</span>
									{/if}
								</a>
							</li>
						{/each}
					</ol>
					{#if found && !found.length}
						<p class="p-2 text-sm text-muted">{m.intelNoCountry()}</p>
					{:else if !rows.length && !found}
						<p class="p-2 text-sm text-muted">{m.intelMapEmpty()}</p>
					{:else if !found && rows.length > FIRST}
						<button
							type="button"
							class="min-h-11 rounded-[0.6rem] text-sm font-bold text-accent hover:bg-page-2"
							onclick={() => (all = !all)}
						>
							{all ? m.intelShowLess() : m.intelShowAll({ count: rows.length })}
						</button>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	@keyframes -global-explorer-wait {
		from {
			opacity: 0.25;
		}
	}
</style>
