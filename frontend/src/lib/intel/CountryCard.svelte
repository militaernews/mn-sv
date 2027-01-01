<script lang="ts">
	/** What is known about the country somebody tapped on the map. Every figure can be put on
	 *  the map, which answers "and how do the others do?". */
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconX from '~icons/lucide/x';
	import { ago } from '../convert/time.js';
	import { localeState } from '../locale.svelte.js';
	import { full } from '../newsmix/format.js';
	import { regionFlag, regionName } from '../newsmix/regions.js';
	import { m } from '../paraglide/messages.js';
	import ChangeMark from './ChangeMark.svelte';
	import FollowButton from './FollowButton.svelte';
	import Weeks from './Weeks.svelte';
	import { MEASURE_NAME } from './labels.js';
	import { MEASURES, change, placeOf, write, type MeasureId, type RegionRow } from './measures.js';

	interface Props {
		code: string;
		row: RegionRow | null;
		tables: Record<MeasureId, Map<string, number>>;
		/** What the map shows at the moment. */
		measure: MeasureId;
		now: number;
		onclose: () => void;
	}
	let { code, row, tables, measure = $bindable(), now, onclose }: Props = $props();

	const locale = $derived(localeState.value);
	const name = $derived(regionName(code, locale));
	const trend = $derived(row ? change(row.weeks) : null);
	const headline = $derived(row?.headlines[0]);
	const figures = $derived(
		MEASURES.flatMap((id) => {
			const value = tables[id].get(code);
			return value === undefined || id === 'change'
				? []
				: [{ id, value, place: placeOf(tables[id], code), of: tables[id].size }];
		})
	);
</script>

<article class="grid content-start gap-[0.9rem] px-4 pt-[0.9rem] pb-[1.1rem]" aria-label={name}>
	<header class="flex items-center">
		<span class="text-[1.9rem] leading-none" aria-hidden="true">{regionFlag(code) ?? ''}</span>
		<h3
			class="mr-1 ml-[0.7rem] min-w-0 flex-1 [font-family:var(--font-display)] text-xl leading-[1.2] font-extrabold [overflow-wrap:anywhere] text-strong"
		>
			{name}
		</h3>
		<FollowButton {code} {name} at={headline?.at} bare />
		<button
			type="button"
			class="grid size-11 flex-none -mr-[0.6rem] place-items-center rounded-full text-muted hover:bg-page-2 hover:text-strong"
			aria-label={m.uiClose()}
			title={m.uiClose()}
			onclick={onclose}
		>
			<IconX class="size-4" aria-hidden="true" />
		</button>
	</header>

	{#if row}
		<p class="flex items-center gap-3 text-sm leading-[1.4] text-ink">
			<Weeks weeks={row.weeks} />
			<span class="flex flex-wrap gap-x-[0.6rem] gap-y-[0.1rem]">
				{m.intelSourcesPosting({
					active: full(row.active, locale),
					sources: full(row.sources, locale)
				})}
				{#if trend !== null}<ChangeMark value={trend} />{/if}
			</span>
		</p>
		{#if headline}
			<figure class="border-l-[3px] border-accent pl-3">
				<blockquote class="line-clamp-4 text-[0.9rem] leading-[1.4] text-strong">
					{headline.text}
				</blockquote>
				<figcaption class="mt-1 text-[0.78rem] text-muted">
					{headline.channel} · {ago(headline.at * 1000, now, locale)}
				</figcaption>
			</figure>
		{/if}
	{:else}
		<p class="text-sm text-muted">{m.intelNoFigures()}</p>
	{/if}

	{#if figures.length}
		<ul class="-mx-[0.6rem]">
			{#each figures as { id, value, place, of } (id)}
				<li>
					<button
						type="button"
						class="grid min-h-10 w-full grid-cols-[minmax(0,1fr)_auto_4.6rem] items-baseline gap-[0.6rem] rounded-[0.6rem] px-[0.6rem] py-2 text-left text-[0.85rem] text-ink transition-colors duration-150 ease-[ease] hover:bg-page-2 aria-pressed:bg-accent-soft motion-reduce:transition-none"
						aria-pressed={measure === id}
						title={m.intelShowOnMap()}
						onclick={() => (measure = id)}
					>
						<span>{MEASURE_NAME[id]()}</span>
						<strong class="tabular-nums text-strong">{write(id, value, locale)}</strong>
						<small class="text-right text-xs tabular-nums text-muted"
							>{m.intelPlace({ place: place ?? 0, count: of })}</small
						>
					</button>
				</li>
			{/each}
		</ul>
	{/if}

	<a
		class="btn btn-primary h-auto min-h-11 rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
		href="/intel/{code}"
	>
		{m.intelOpenCountry()}
		<IconArrowRight class="size-4" aria-hidden="true" />
	</a>
</article>
