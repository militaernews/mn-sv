<script lang="ts">
	/** Pick one or more countries for a channel. The value stays the stored
	 * `bias` string (the flags in a row, primary country first), so existing
	 * data keeps working; the form posts it as one `bias` field. */
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { joinBias, parseBias, regionOptions } from '#lib/newsmix/regions.js';
	import SearchSelect from '#lib/SearchSelect.svelte';

	interface Props {
		id: string;
		value: string;
		invalid?: boolean;
		describedby?: string;
	}

	let { id, value = $bindable(''), invalid = false, describedby }: Props = $props();

	const locale = $derived(localeState.value);
	const options = $derived(regionOptions(locale, value));
</script>

<SearchSelect
	{id}
	label={m.nmFieldRegion()}
	{options}
	multiple
	bind:values={() => parseBias(value), (next) => (value = joinBias(next))}
	placeholder={m.nmFieldRegionSearch()}
	groupLabel={(group) => (group === 'suggested' ? m.nmRegionSuggested() : m.nmRegionAll())}
	required
	{invalid}
	{describedby}
/>
<input type="hidden" name="bias" {value} />
