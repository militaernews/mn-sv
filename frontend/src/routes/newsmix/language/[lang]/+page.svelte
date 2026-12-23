<script lang="ts">
	import IconArrowRight from '~icons/lucide/arrow-right';
	import IconChevronLeft from '~icons/lucide/chevron-left';
	import FilterChips from '#lib/FilterChips.svelte';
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

<header class="head">
	<a class="back" href="/newsmix">
		<IconChevronLeft class="size-4" aria-hidden="true" />{m.nmNavChannels()}
	</a>
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">
		{m.nmLanguageTitle({ language: name })}
	</h1>
	<a
		class="nm-pill is-small all"
		href={queryHref('/newsmix', { ...DEFAULT_QUERY, lang: data.language })}
	>
		{m.nmLanguageAllFilters()}<IconArrowRight class="size-4" aria-hidden="true" />
	</a>
</header>

<div class="languages">
	<FilterChips options={languages} value={data.language} label={m.nmLanguages()} />
</div>

{#key data.language}
	<GroupOverview channels={data.channels} bind:region bind:kind />
	<ChannelBrowser channels={data.channels} {region} {kind} bind:search bind:sort>
		{#snippet none()}
			<button
				type="button"
				class="nm-pill"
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
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 1rem;
		margin-bottom: 0.9rem;
	}
	h1 {
		flex: 1 1 14rem;
		min-width: 0;
		text-wrap: balance;
	}
	.back {
		display: inline-flex;
		min-height: 2.75rem;
		flex: 1 0 100%;
		align-items: center;
		gap: 0.2rem;
		margin-block: -0.6rem -0.4rem;
		font-size: 0.875rem;
		font-weight: 700;
		color: var(--accent);
	}
	.back:hover {
		text-decoration: underline;
	}
	.languages {
		min-width: 0;
		margin-bottom: 1rem;
	}
</style>
