<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import IconCircleAlert from '~icons/lucide/circle-alert';
	import IconCopy from '~icons/lucide/copy';
	import IconHeart from '~icons/lucide/heart';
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

<header class="head">
	<div>
		<h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">{m.nmNavFavorites()}</h1>
		<p class="lead">{m.nmFavoritesText()}</p>
	</div>
	{#if kept.length}
		<button type="button" class="nm-pill is-small" onclick={copy}>
			<IconCopy class="size-4" aria-hidden="true" />{m.nmFavCopy()}
		</button>
	{/if}
</header>

{#if favorites.failed}
	<div role="alert" class="notice bad">
		<IconCircleAlert class="size-5 shrink-0" aria-hidden="true" />
		<p>{m.nmFavSaveFailed()}</p>
	</div>
{/if}

{#if data.loadError}
	<div role="alert" class="notice">
		<IconCircleAlert class="size-5 shrink-0" aria-hidden="true" />
		<p>{m.nmLoadError()}</p>
		<button type="button" class="nm-pill is-small" onclick={() => refreshAll()}>
			{m.nmRetry()}
		</button>
	</div>
{:else}
	{#if channels.length}
		<GroupOverview channels={kept} bind:region bind:kind />
		<ChannelBrowser {channels} {region} {kind} bind:search bind:sort>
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
	{:else}
		<div class="empty">
			<span class="heart"><IconHeart class="size-7" aria-hidden="true" /></span>
			<h2>{m.nmFavoritesEmptyTitle()}</h2>
			<p>{m.nmFavoritesEmptyText()}</p>
			<a href="/newsmix" class="nm-pill is-strong">{m.nmBrowseChannels()}</a>
		</div>
	{/if}

	{#if ideas.length}
		<section class="ideas">
			<h2>{related ? m.nmIdeasCited() : m.nmIdeasMost()}</h2>
			<p class="lead">{related ? m.nmIdeasCitedText() : m.nmIdeasMostText()}</p>
			<ChannelRows
				channels={ideas.map((idea) => idea.channel)}
				sort={related ? 'relevance' : 'cited'}
				note={reason}
			/>
		</section>
	{/if}
{/if}

<style>
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		justify-content: space-between;
		gap: 0.75rem 1rem;
		margin-bottom: 1rem;
	}
	.head div {
		flex: 1 1 18rem;
	}
	.lead {
		margin-top: 0.2rem;
		max-width: 42rem;
		font-size: 0.9rem;
		text-wrap: pretty;
		color: var(--muted);
	}
	.notice {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1rem;
		border: 1px solid color-mix(in srgb, #d28e05 50%, var(--line));
		border-radius: 1rem;
		background: color-mix(in srgb, #d28e05 12%, var(--card));
		padding: 0.9rem 1rem;
		font-size: 0.9rem;
	}
	.notice.bad {
		border-color: color-mix(in srgb, #ec4647 50%, var(--line));
		background: color-mix(in srgb, #ec4647 12%, var(--card));
	}
	.notice p {
		flex: 1 1 12rem;
	}
	.empty {
		display: grid;
		justify-items: center;
		gap: 0.4rem;
		border: 1px dashed var(--line);
		border-radius: 1rem;
		padding: 2rem 1.25rem;
		text-align: center;
		color: var(--muted);
	}
	.empty p {
		max-width: 24rem;
		margin-bottom: 0.8rem;
		font-size: 0.9rem;
	}
	.heart {
		display: grid;
		width: 3.5rem;
		height: 3.5rem;
		place-items: center;
		margin-bottom: 0.4rem;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
	}
	h2 {
		font-size: 1.1rem;
		font-weight: 800;
		color: var(--strong);
	}
	.ideas {
		margin-top: 2rem;
	}
	.ideas .lead {
		margin-bottom: 0.75rem;
	}
	@media (prefers-reduced-motion: no-preference) {
		.heart {
			animation: beat 1.8s ease-in-out 2;
		}
	}
	@keyframes beat {
		0%,
		30%,
		60%,
		100% {
			transform: scale(1);
		}
		15%,
		45% {
			transform: scale(1.12);
		}
	}
</style>
