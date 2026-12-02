<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import IconHeart from '~icons/lucide/heart';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import SeoHead from '#lib/SeoHead.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import ChannelCard from '#lib/newsmix/components/ChannelCard.svelte';
	import { favorites } from '#lib/newsmix/stores/favorites.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Un-hearting keeps the row until the next visit, so a slip is undone with one tap.
	const channels = $derived(data.channels);
</script>

<SeoHead title={m.nmFavoritesTitle()} description={m.nmFavoritesText()} path="/newsmix/favorites" />

<header class="mb-4">
	<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.nmNavFavorites()}</h1>
	<p class="mt-1 text-sm text-base-content/60">{m.nmFavoritesText()}</p>
</header>

{#if favorites.failed}
	<div role="alert" class="mb-4 alert rounded-box alert-error">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">{m.nmFavSaveFailed()}</span>
	</div>
{/if}

{#if data.loadError}
	<div role="alert" class="alert rounded-box alert-warning">
		<IconCircleAlert class="size-5" aria-hidden="true" />
		<span class="text-sm">{m.nmLoadError()}</span>
		<button type="button" class="btn btn-ghost btn-sm" onclick={() => invalidateAll()}>
			{m.nmRetry()}
		</button>
	</div>
{:else if channels.length}
	<ul class="tg-panel divide-y divide-base-300/40 overflow-hidden">
		{#each channels as channel, index (channel.channelId)}
			<ChannelCard {channel} {index} />
		{/each}
	</ul>
{:else}
	<div class="tg-panel px-6 py-10 text-center sm:py-14">
		<span
			class="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-base-300/60 text-base-content/50"
		>
			<IconHeart class="size-7" aria-hidden="true" />
		</span>
		<h2 class="text-lg font-semibold">{m.nmFavoritesEmptyTitle()}</h2>
		<p class="mx-auto mt-1 max-w-sm text-sm text-base-content/60">{m.nmFavoritesEmptyText()}</p>
		<a href="/newsmix" class="btn mt-5 rounded-full btn-primary btn-sm">{m.nmBrowseChannels()}</a>
	</div>
{/if}
