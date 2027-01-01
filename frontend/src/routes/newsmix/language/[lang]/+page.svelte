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
		class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-4"
		href={queryHref('/newsmix', { ...DEFAULT_QUERY, lang: data.language })}
	>
		{m.nmLanguageAllFilters()}<IconArrowRight class="size-4" aria-hidden="true" />
	</a>
</PageHeader>

<div class="mb-4 min-w-0">
	<FilterChips options={languages} value={data.language} label={m.nmLanguages()} />
</div>

{#key data.language}
	<GroupOverview channels={data.channels} bind:region bind:kind />
	<ChannelBrowser channels={data.channels} {region} {kind} bind:search bind:sort>
		{#snippet none()}
			<button
				type="button"
				class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
				onclick={() => {
					search = '';
					region = '';
					kind = '';
				}}>{m.nmFilterReset()}</button
			>
		{/snippet}
	</ChannelBrowser>
{/key}
