<script lang="ts">
	/** Pick the countries of a channel. The form works with flags in a row, the main country
	 *  first; the server stores them as canonical ISO codes. The form posts one field. */
	import IconPlus from '~icons/lucide/plus';
	import { localeState } from '#lib/locale.svelte.js';
	import { m } from '#lib/paraglide/messages.js';
	import SearchSelect from '#lib/SearchSelect.svelte';
	import {
		flagToCode,
		joinBias,
		parseBias,
		regionFlag,
		regionName,
		regionOptions
	} from '../regions.js';

	interface Props {
		id: string;
		value: string;
		invalid?: boolean;
		describedby?: string;
		/** Countries that suggest themselves, as flags. */
		hints?: readonly string[];
	}
	let { id, value = $bindable(''), invalid = false, describedby, hints = [] }: Props = $props();

	const locale = $derived(localeState.value);
	const picked = $derived(parseBias(value).map((country) => regionFlag(country) ?? country));
	const current = $derived(
		picked.every((country) => flagToCode(country)) ? joinBias(picked) : value
	);
	const more = $derived(hints.filter((flag) => !picked.includes(flag)));
</script>

<SearchSelect
	{id}
	label={m.nmFieldRegion()}
	options={regionOptions(locale, current)}
	multiple
	bind:values={() => picked, (next) => (value = joinBias(next))}
	placeholder={m.nmFieldRegionSearch()}
	groupLabel={(group) => (group === 'suggested' ? m.nmRegionSuggested() : m.nmRegionAll())}
	required
	{invalid}
	{describedby}
/>
<input type="hidden" name="bias" {value} />

{#snippet choice(title: string, list: readonly string[], main: boolean)}
	<div class="mt-3" role="group" aria-label={title}>
		<span class="text-[0.8rem] font-semibold text-muted" aria-hidden="true">{title}</span>
		<div class="mt-[0.35rem] flex flex-wrap gap-[0.4rem]">
			{#each list as country (country)}
				<button
					type="button"
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5"
					aria-pressed={main ? country === picked[0] : undefined}
					aria-label={main
						? regionName(country, locale)
						: m.nmFormAddCountry({ country: regionName(country, locale) })}
					onclick={() => (value = joinBias(main ? [country, ...picked] : [...picked, country]))}
				>
					{#if !main}<IconPlus class="size-4" aria-hidden="true" />{/if}
					{#if regionFlag(country)}<span aria-hidden="true">{regionFlag(country)}</span>{/if}
					{regionName(country, locale)}
				</button>
			{/each}
		</div>
	</div>
{/snippet}
{#if picked.length > 1}{@render choice(m.nmFormMain(), picked, true)}{/if}
{#if more.length}{@render choice(m.nmFormCitedFrom(), more, false)}{/if}
