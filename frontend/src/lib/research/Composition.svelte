<script lang="ts">
	/** The languages or countries of the tracked sources, the most common first. */
	import { untrack } from 'svelte';
	import FilterChips from '../FilterChips.svelte';
	import { formatDate } from '../date.js';
	import { languageName } from '../newsmix/analysis.js';
	import { full } from '../newsmix/format.js';
	import { regionFlag, regionName } from '../newsmix/regions.js';
	import { m } from '../paraglide/messages.js';
	import { viewer } from '../viewer.svelte.js';
	import { composition } from './corpus.js';

	interface Row {
		code: string;
		sources: number;
	}
	let {
		languages,
		regions,
		at,
		locale
	}: {
		languages: readonly Row[];
		regions: readonly Row[];
		/** When the lists were read. */
		at: number;
		locale: string;
	} = $props();

	const FEW = 8;
	type By = 'languages' | 'countries';
	let by = $state<By>(untrack(() => (languages.length ? 'languages' : 'countries')));
	let all = $state(false);

	const shares = $derived({
		languages: composition(languages),
		countries: composition(regions)
	});
	const known = (list: readonly Row[]) => list.filter((row) => row.code).length;
	const rows = $derived(shares[by]);
	const shown = $derived(all ? rows : rows.slice(0, FEW));

	const nameOf = (code: string) =>
		by === 'languages'
			? code
				? languageName(code, locale)
				: m.researchNoLanguage()
			: code
				? regionName(code, locale) || code
				: m.researchNoCountry();
	const hrefOf = (code: string) => {
		if (!code) return undefined;
		if (by === 'countries') return `/intel/${code}`;
		return viewer.can('apps') ? `/newsmix/language/${encodeURIComponent(code)}` : undefined;
	};
</script>

{#snippet line(row: Row & { share: number })}
	<span class="name">
		{#if by === 'countries' && row.code}
			<span aria-hidden="true">{regionFlag(row.code)}</span>
		{/if}
		<span class="min-w-0 truncate">{nameOf(row.code)}</span>
	</span>
	<span class="bar" aria-hidden="true">
		<span style:width="{row.share * 100}%" class={[!row.code && 'is-rest']}></span>
	</span>
	<span class="count">
		<span aria-hidden="true">{full(row.sources, locale)}</span>
		<span class="sr-only">{m.researchSourceCount({ count: full(row.sources, locale) })}</span>
	</span>
{/snippet}

<FilterChips
	label={m.researchComposition()}
	bind:value={by}
	onpick={() => (all = false)}
	options={[
		{ id: 'languages', label: m.statsLanguages(), count: known(shares.languages) },
		{ id: 'countries', label: m.researchCountries(), count: known(shares.countries) }
	]}
/>

{#if rows.length}
	{#key by}
		<ol class="rows">
			{#each shown as row (row.code)}
				{const href = $derived(hrefOf(row.code))}
				<li>
					{#if href}<a {href}>{@render line(row)}</a>{:else}<div>{@render line(row)}</div>{/if}
				</li>
			{/each}
		</ol>
	{/key}
	<div class="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
		{#if rows.length > FEW}
			<button type="button" class="more" aria-expanded={all} onclick={() => (all = !all)}>
				{all ? m.statsShowFewer() : m.statsShowAll({ count: rows.length })}
			</button>
		{/if}
		<p class="text-xs text-[var(--muted)]">
			{m.researchAsOf({ date: formatDate(new Date(at)) })}
		</p>
	</div>
{:else}
	<p class="mt-4 text-sm leading-relaxed text-[var(--muted)]">
		{m.researchListMissing()}
		<a class="font-bold text-[var(--accent)] hover:underline" href="/newsmix/stats">
			{m.researchOpenStats()}
		</a>
	</p>
{/if}

<style>
	.rows {
		margin-top: 0.75rem;
	}
	li > * {
		display: grid;
		grid-template-columns: minmax(0, 11rem) minmax(0, 1fr) 3.5rem;
		align-items: center;
		gap: 0.75rem;
		min-height: 2.75rem;
		border-radius: 0.75rem;
		padding-inline: 0.6rem;
		font-size: 0.9rem;
	}
	.name {
		display: flex;
		min-width: 0;
		gap: 0.5rem;
		font-weight: 600;
		color: var(--strong);
	}
	.bar {
		height: 0.75rem;
	}
	.bar > span {
		display: block;
		min-width: 0.25rem;
		height: 100%;
		border-radius: 0 4px 4px 0;
		background: var(--nm-c1);
		transform-origin: 0 50%;
	}
	.bar > .is-rest {
		background: color-mix(in srgb, var(--muted) 45%, var(--card));
	}
	.count {
		text-align: right;
		font-weight: 700;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	li > a:hover {
		background: var(--bg-2);
	}
	li > a:hover .name {
		color: var(--accent);
	}
	.more {
		min-height: 2.75rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card);
		padding-inline: 1.1rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--strong);
	}
	.more:hover {
		border-color: var(--accent);
	}
	@media (max-width: 30rem) {
		li > * {
			grid-template-columns: minmax(0, 8.5rem) minmax(0, 1fr) 2.75rem;
			gap: 0.6rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bar > span {
			animation: grow 250ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
		}
	}
	@keyframes grow {
		from {
			transform: scaleX(0);
		}
	}
</style>
