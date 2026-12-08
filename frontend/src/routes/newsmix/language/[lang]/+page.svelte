<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import IconSearch from '~icons/lucide/search';
	import IconX from '~icons/lucide/x';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import ChannelCard from '#lib/newsmix/components/ChannelCard.svelte';
	import { full } from '#lib/newsmix/format.js';
	import { regionName } from '#lib/newsmix/regions.js';
	import { sortChannels, type ChannelSort } from '#lib/newsmix/sortChannels.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const locale = $derived(localeState.value);
	const sorts = $derived([
		{ value: 'subscribers', label: m.nmLanguageSortSubscribers() },
		{ value: 'cited', label: m.nmLanguageSortCited() },
		{ value: 'posts', label: m.nmLanguageSortPosts() },
		{ value: 'name', label: m.nmLanguageSortName() }
	]);
	const path = $derived(`/newsmix/language/${encodeURIComponent(data.language)}`);

	// Sorting happens here, not on the server: the list is already loaded.
	let sort = $state<ChannelSort>(untrack(() => data.sort));
	const channels = $derived(sortChannels(data.channels, sort));

	/** The figure the list is sorted by, shown on each card in place of the handle. */
	function metricFor(channel: (typeof data.channels)[number]) {
		if (sort === 'name') return null;
		if (sort === 'subscribers') return { value: channel.subscribers, label: m.nmSubscribers() };
		if (sort === 'cited') return { value: channel.cited, label: m.nmTimesCited() };
		return { value: channel.posts, label: m.nmPosts() };
	}

	// A quick name/handle/region filter for long language lists.
	let filter = $state('');
	const visible = $derived.by(() => {
		const needle = filter.trim().toLowerCase();
		if (!needle) return channels;
		return channels.filter((channel) =>
			[channel.name, channel.username ?? '', regionName(channel.region ?? '', locale)]
				.join(' ')
				.toLowerCase()
				.includes(needle)
		);
	});

	// Deep links and back/forward keep the buttons in step with the URL.
	$effect(() => {
		sort = data.sort;
	});

	/** Re-sorts instantly and makes the choice shareable through the URL. */
	function setSort(value: ChannelSort) {
		sort = value;
		const url = new URL(page.url.href);
		url.searchParams.set('sort', value);
		void goto(url.href, { state: page.state, shallow: true, replace: true });
	}
</script>

<SeoHead
	title={m.nmLanguageTitle({ language: data.language })}
	description={m.nmLanguageText({ language: data.language })}
	{path}
/>

<article class="space-y-3 sm:space-y-4">
	<header class="tg-panel p-4 sm:p-5">
		<p class="text-xs text-base-content/50">
			<a class="link" href="/newsmix">{m.nmNavLabel()}</a>
		</p>
		<h1 class="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
			{m.nmLanguageTitle({ language: data.language })}
		</h1>
		<p class="mt-1 max-w-xl text-sm text-base-content/60">
			{m.nmLanguageText({ language: data.language })}
		</p>
		<p class="mt-2 text-sm font-semibold tabular-nums">
			{m.nmLanguageCount({ count: full(data.total, locale) })}
		</p>
		<div class="mt-3 flex flex-wrap gap-1.5">
			{#each data.languages as language (language.value)}
				<a
					href="/newsmix/language/{encodeURIComponent(language.value)}"
					class="badge max-w-full truncate badge-sm transition-colors {language.value ===
					data.language
						? 'badge-primary'
						: 'badge-outline hover:border-primary hover:text-primary'}"
				>
					{language.value}
					<span class="tabular-nums opacity-60">{language.count}</span>
				</a>
			{/each}
		</div>
	</header>

	<div class="flex flex-wrap items-center gap-1.5" role="group" aria-label={m.nmSortLabel()}>
		<span class="mr-1 text-xs font-semibold text-base-content/60">{m.nmSortLabel()}</span>
		{#each sorts as sortOption (sortOption.value)}
			<button
				type="button"
				class="btn rounded-full transition-colors btn-xs {sort === sortOption.value
					? 'btn-primary'
					: 'btn-ghost'}"
				aria-current={sort === sortOption.value ? 'true' : undefined}
				onclick={() => setSort(sortOption.value as ChannelSort)}
			>
				{sortOption.label}
			</button>
		{/each}
		<div class="ml-auto flex items-center gap-2">
			{#if filter.trim()}
				<span class="text-xs text-base-content/60 tabular-nums"
					>{visible.length} / {channels.length}</span
				>
			{/if}
			<label class="input w-44 rounded-full input-sm">
				<IconSearch class="size-4 opacity-50" aria-hidden="true" />
				<input
					type="search"
					class="grow"
					placeholder={m.nmSearchPlaceholder()}
					aria-label={m.nmSearchLabel()}
					bind:value={filter}
				/>
				{#if filter}
					<button
						type="button"
						class="btn btn-circle btn-ghost btn-xs"
						aria-label={m.nmSearchClear()}
						onclick={() => (filter = '')}
					>
						<IconX class="size-3.5" aria-hidden="true" />
					</button>
				{/if}
			</label>
		</div>
	</div>

	{#if visible.length}
		<ul class="tg-panel divide-y divide-base-300/40 overflow-hidden">
			{#each visible as channel, index (channel.channelId)}
				<ChannelCard {channel} index={index % 40} metric={metricFor(channel)} />
			{/each}
		</ul>
	{:else}
		<p class="tg-panel p-6 text-center text-sm text-base-content/60">
			{m.nmEmptySearch({ query: filter.trim() })}
		</p>
	{/if}
</article>
