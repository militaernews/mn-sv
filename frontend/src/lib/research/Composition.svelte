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
	<span class="flex min-w-0 gap-2 font-semibold text-strong">
		{#if by === 'countries' && row.code}
			<span aria-hidden="true">{regionFlag(row.code)}</span>
		{/if}
		<span class="min-w-0 truncate">{nameOf(row.code)}</span>
	</span>
	<span class="h-3" aria-hidden="true">
		<span
			class={[
				'block h-full min-w-[0.25rem] origin-left rounded-r-[4px] motion-safe:animate-[grow_250ms_cubic-bezier(0.22,1,0.36,1)_backwards]',
				row.code ? 'bg-[var(--nm-c1)]' : 'bg-[color-mix(in_srgb,var(--muted)_45%,var(--card))]'
			]}
			style:width="{row.share * 100}%"
		></span>
	</span>
	<span class="text-right font-bold text-ink tabular-nums">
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
		<ol class="mt-3">
			{#each shown as row (row.code)}
				{const href = $derived(hrefOf(row.code))}
				<li>
					{#if href}<a
							{href}
							class="grid min-h-11 grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem] items-center gap-3 rounded-xl px-[0.6rem] text-[0.9rem] hover:bg-page-2 hover:[&>span:first-child]:text-accent max-[30rem]:grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_2.75rem] max-[30rem]:gap-[0.6rem]"
							>{@render line(row)}</a
						>{:else}<div
							class="grid min-h-11 grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem] items-center gap-3 rounded-xl px-[0.6rem] text-[0.9rem] max-[30rem]:grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_2.75rem] max-[30rem]:gap-[0.6rem]"
						>
							{@render line(row)}
						</div>{/if}
				</li>
			{/each}
		</ol>
	{/key}
	<div class="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
		{#if rows.length > FEW}
			<button
				type="button"
				class="min-h-11 rounded-full border border-line bg-card px-[1.1rem] text-sm font-bold text-strong hover:border-accent"
				aria-expanded={all}
				onclick={() => (all = !all)}
			>
				{all ? m.statsShowFewer() : m.statsShowAll({ count: rows.length })}
			</button>
		{/if}
		<p class="text-xs text-muted">
			{m.researchAsOf({ date: formatDate(new Date(at)) })}
		</p>
	</div>
{:else}
	<p class="mt-4 text-sm leading-relaxed text-muted">
		{m.researchListMissing()}
		<a class="font-bold text-accent hover:underline" href="/newsmix/stats">
			{m.researchOpenStats()}
		</a>
	</p>
{/if}

<style>
	@keyframes -global-grow {
		from {
			transform: scaleX(0);
		}
	}
</style>
