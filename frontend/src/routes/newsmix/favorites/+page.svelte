<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import IconCopy from '~icons/lucide/copy';
	import IconHeart from '~icons/lucide/heart';
	import EmptyState from '#lib/EmptyState.svelte';
	import Notice from '#lib/Notice.svelte';
	import PageHeader from '#lib/PageHeader.svelte';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localeState } from '#lib/locale.svelte.js';
	import { keepInUrl } from '#lib/navigate.js';
	import { copyText } from '#lib/toast.svelte.js';
	import ChannelBrowser from '#lib/newsmix/components/ChannelBrowser.svelte';
	import ChannelRows from '#lib/newsmix/components/ChannelRows.svelte';
	import GroupOverview from '#lib/newsmix/components/GroupOverview.svelte';
	import { full } from '#lib/newsmix/format.js';
	import { isChannelSort, type ChannelSort } from '#lib/newsmix/sortChannels.js';
	import { favorites } from '#lib/newsmix/stores/favorites.svelte.js';
	import type { ChannelSummary } from '#lib/newsmix/types.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const locale = $derived(localeState.value);

	// An idea with a heart moves up into the list. Taking a heart away keeps the row until the
	// next visit, so a slip is undone with one tap.
	const taken = $derived(
		data.ideas.filter((idea) => favorites.has(idea.channel.channelId)).map((idea) => idea.channel)
	);
	const channels = $derived([...data.channels, ...taken]);
	const ideas = $derived(data.ideas.filter((idea) => !taken.includes(idea.channel)));
	const by = $derived(new Map(ideas.map((idea) => [idea.channel.channelId, idea.by])));
	/** The favourites cite these; without any links they are the most cited channels overall. */
	const related = $derived(ideas.some((idea) => idea.by > 0));
	/** What is saved right now, for the figures and the copied list. */
	const kept = $derived(
		favorites.ready ? channels.filter((channel) => favorites.has(channel.channelId)) : channels
	);

	const started = page.url.searchParams.get('sort') ?? '';
	let sort = $state<ChannelSort>(isChannelSort(started) ? started : 'name');
	let search = $state('');
	let region = $state('');
	let kind = $state('');
	$effect(() => keepInUrl({ sort: [sort, 'name'] }));

	function copy() {
		const lines = kept.map((channel) => {
			const link = channel.username
				? `https://t.me/${channel.username}`
				: `${page.url.origin}/newsmix/channel/${channel.channelId}`;
			return `${channel.name} ${link}`;
		});
		const done = m.nmFavCopied({ count: full(kept.length, locale) });
		void copyText(lines.join('\n'), done, m.toastCopyFailed());
	}

	function reason(channel: ChannelSummary): string | null {
		const count = by.get(channel.channelId);
		return count ? m.nmCitedByYours({ count: full(count, locale) }) : null;
	}
</script>

<SeoHead title={m.nmFavoritesTitle()} description={m.nmFavoritesText()} path="/newsmix/favorites" />

<PageHeader title={m.nmNavFavorites()} lead={m.nmFavoritesText()}>
	{#if kept.length}
		<button
			type="button"
			class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-4"
			onclick={copy}
		>
			<IconCopy class="size-4" aria-hidden="true" />{m.nmFavCopy()}
		</button>
	{/if}
</PageHeader>

{#if favorites.failed || data.loadError}
	<div class="mb-4 grid gap-3">
		{#if favorites.failed}<Notice text={m.nmFavSaveFailed()} />{/if}
		{#if data.loadError}
			<Notice text={m.nmLoadError()}>
				<button
					type="button"
					class="btn h-auto min-h-11 flex-none rounded-full border-line bg-card px-4 text-sm font-bold text-strong shadow-none transition-colors hover:border-accent hover:bg-card hover:text-accent aria-pressed:border-accent aria-pressed:bg-accent-soft active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55 px-3.5 mt-2"
					onclick={() => refreshAll()}
				>
					{m.nmRetry()}
				</button>
			</Notice>
		{/if}
	</div>
{/if}

{#if !data.loadError}
	{#if channels.length}
		<GroupOverview channels={kept} bind:region bind:kind />
		<ChannelBrowser {channels} {region} {kind} bind:search bind:sort>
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
	{:else}
		<div>
			<EmptyState
				icon={IconHeart}
				title={m.nmFavoritesEmptyTitle()}
				text={m.nmFavoritesEmptyText()}
			>
				<a
					href="/newsmix"
					class="btn btn-primary h-auto min-h-11 flex-none rounded-full border-transparent px-4 text-sm font-bold shadow-none transition-colors active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-55"
					>{m.nmBrowseChannels()}</a
				>
			</EmptyState>
		</div>
	{/if}

	{#if ideas.length}
		<section class="mt-8">
			<h2 class="text-[1.1rem] font-extrabold text-strong">
				{related ? m.nmIdeasCited() : m.nmIdeasMost()}
			</h2>
			<p class="mt-[0.2rem] mb-3 max-w-2xl text-[0.9rem] text-muted [text-wrap:pretty]">
				{related ? m.nmIdeasCitedText() : m.nmIdeasMostText()}
			</p>
			<ChannelRows
				channels={ideas.map((idea) => idea.channel)}
				sort={related ? 'relevance' : 'cited'}
				note={reason}
			/>
		</section>
	{/if}
{/if}
