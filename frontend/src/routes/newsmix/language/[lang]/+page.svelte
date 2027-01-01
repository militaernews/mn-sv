<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import FilterChips from '#lib/FilterChips.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import ChannelBrowser from '#lib/newsmix/components/ChannelBrowser.svelte';
	import GroupOverview from '#lib/newsmix/components/GroupOverview.svelte';
	import { languageLabel } from '#lib/newsmix/languages.js';
	import { DEFAULT_QUERY, queryHref } from '#lib/newsmix/query.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const locale = $derived(localeState.value);
	const address = (language: string) => `/newsmix/language/${encodeURIComponent(language)}`;
	const name = $derived(languageLabel(data.language, locale, true));

	// Each starts as the address says and starts over with another language.
	let search = $derived(data.view.q);
	let region = $derived(data.view.region);
	let kind = $derived(data.view.kind);
	let sort = $derived(data.view.sort);

	$effect(() =>
		keepInUrl({
			q: [search.trim(), ''],
			region: [region, ''],
			kind: [kind, ''],
			sort: [sort, 'subscribers']
		})
	);

	const languages = $derived(
		data.languages.map(({ value, count }) => ({
			id: value,
			label: languageLabel(value, locale),
			count,
			href: address(value)
		}))
	);
</script>

<SeoHead
	title={m.nmLanguageTitle({ language: name })}
	description={m.nmLanguageText({ language: name })}
	path={address(data.language)}
/>

<PageHeader
	title={m.nmLanguageTitle({ language: name })}
	back={{ href: '/newsmix', label: m.nmNavChannels() }}
>
	<a
		class="mn-pill is-small mt-4"
		href={queryHref('/newsmix', { ...DEFAULT_QUERY, lang: data.language })}
	>
		{m.nmLanguageAllFilters()}<IconArrowRight class="size-4" aria-hidden="true" />
	</a>
</PageHeader>

<div class="languages">
	<FilterChips options={languages} value={data.language} label={m.nmLanguages()} />
</div>

{#key data.language}
	<GroupOverview channels={data.channels} bind:region bind:kind />
	<ChannelBrowser channels={data.channels} {region} {kind} bind:search bind:sort>
		{#snippet none()}
			<button
				type="button"
				class="mn-pill"
				onclick={() => {
					search = '';
					region = '';
					kind = '';
				}}>{m.nmFilterReset()}</button
			>
		{/snippet}
	</ChannelBrowser>
{/key}

<style>
	.languages {
		min-width: 0;
		margin-bottom: 1rem;
	}
</style>
