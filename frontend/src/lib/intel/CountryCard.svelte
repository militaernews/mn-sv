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

<article class="country" aria-label={name}>
	<header>
		<span class="flag" aria-hidden="true">{regionFlag(code) ?? ''}</span>
		<h3>{name}</h3>
		<FollowButton {code} {name} at={headline?.at} bare />
		<button
			type="button"
			class="close"
			aria-label={m.uiClose()}
			title={m.uiClose()}
			onclick={onclose}
		>
			<IconX class="size-4" aria-hidden="true" />
		</button>
	</header>

	{#if row}
		<p class="coverage">
			<Weeks weeks={row.weeks} />
			<span>
				{m.intelSourcesPosting({
					active: full(row.active, locale),
					sources: full(row.sources, locale)
				})}
				{#if trend !== null}<ChangeMark value={trend} />{/if}
			</span>
		</p>
		{#if headline}
			<figure>
				<blockquote>{headline.text}</blockquote>
				<figcaption>{headline.channel} · {ago(headline.at * 1000, now, locale)}</figcaption>
			</figure>
		{/if}
	{:else}
		<p class="none">{m.intelNoFigures()}</p>
	{/if}

	{#if figures.length}
		<ul>
			{#each figures as { id, value, place, of } (id)}
				<li>
					<button
						type="button"
						aria-pressed={measure === id}
						title={m.intelShowOnMap()}
						onclick={() => (measure = id)}
					>
						<span>{MEASURE_NAME[id]()}</span>
						<strong>{write(id, value, locale)}</strong>
						<small>{m.intelPlace({ place: place ?? 0, count: of })}</small>
					</button>
				</li>
			{/each}
		</ul>
	{/if}

	<a class="mn-button is-main" href="/intel/{code}">
		{m.intelOpenCountry()}
		<IconArrowRight class="size-4" aria-hidden="true" />
	</a>
</article>

<style>
	.country {
		display: grid;
		align-content: start;
		gap: 0.9rem;
		padding: 0.9rem 1rem 1.1rem;
	}
	header {
		display: flex;
		align-items: center;
	}
	.flag {
		font-size: 1.9rem;
		line-height: 1;
	}
	h3 {
		min-width: 0;
		flex: 1;
		margin-inline: 0.7rem 0.25rem;
		font-family: var(--font-display);
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1.2;
		overflow-wrap: anywhere;
		color: var(--strong);
	}
	.close {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		margin-right: -0.6rem;
		border-radius: 999px;
		color: var(--muted);
	}
	.close:hover {
		background: var(--bg-2);
		color: var(--strong);
	}
	.coverage {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.875rem;
		line-height: 1.4;
		color: var(--ink);
	}
	.coverage > span:last-child {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.6rem;
	}
	.none {
		font-size: 0.875rem;
		color: var(--muted);
	}
	figure {
		border-left: 3px solid var(--accent);
		padding-left: 0.75rem;
	}
	blockquote {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		font-size: 0.9rem;
		line-height: 1.4;
		color: var(--strong);
	}
	figcaption {
		margin-top: 0.25rem;
		font-size: 0.78rem;
		color: var(--muted);
	}
	li button {
		display: grid;
		width: 100%;
		min-height: 2.5rem;
		grid-template-columns: minmax(0, 1fr) auto 4.6rem;
		align-items: baseline;
		gap: 0.6rem;
		border-radius: 0.6rem;
		padding: 0.5rem 0.6rem;
		text-align: left;
		font-size: 0.85rem;
		color: var(--ink);
		transition: background-color 150ms ease;
	}
	ul {
		margin-inline: -0.6rem;
	}
	li button:hover {
		background: var(--bg-2);
	}
	li button[aria-pressed='true'] {
		background: var(--accent-soft);
	}
	strong {
		font-variant-numeric: tabular-nums;
		color: var(--strong);
	}
	small {
		text-align: right;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	@media (prefers-reduced-motion: reduce) {
		li button {
			transition: none;
		}
	}
</style>
