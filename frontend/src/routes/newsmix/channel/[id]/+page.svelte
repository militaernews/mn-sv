<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import FluentArrowLeft24Regular from '~icons/fluent/arrow-left-24-regular';
	import FluentEdit24Regular from '~icons/fluent/edit-24-regular';
	import FluentHeart24Regular from '~icons/fluent/heart-24-regular';
	import FluentHeart24Filled from '~icons/fluent/heart-24-filled';
	import IconNetwork from '~icons/lucide/network';
	import SimpleIconsTelegram from '~icons/simple-icons/telegram';
	import type { PageData } from './$types';
	import ChannelAvatar from '#mix/component/ChannelAvatar.svelte';
	import CitationFlow from '#mix/component/CitationFlow.svelte';
	import { channelLanguage } from '#mix/languages.js';
	import { favoritesStore } from '#mix/stores/favorites.svelte';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
	const { channel } = data;

	const BIAS_MAP: Record<string, string> = {
		'🇺🇦': 'Ukraine',
		'🇷🇺': 'Russia',
		'🇬🇧': 'United Kingdom',
		'🇯🇵': 'Japan',
		'🇨🇦': 'Canada'
	};

	let isFavorite = $state(false);

	onMount(() => {
		void favoritesStore.hydrate(data.userId ?? null).finally(() => {
			isFavorite = favoritesStore.isFavorite(channel.channelId);
		});
	});

	function goBack() {
		goto('/');
	}

	function editChannel() {
		goto(`/newsmix/channel/${channel.channelId}/edit`);
	}

	function toggleFavorite() {
		favoritesStore.toggle(channel.channelId);
		isFavorite = favoritesStore.isFavorite(channel.channelId);
	}

	function getBiasLabel(biasValue: string): string {
		return BIAS_MAP[biasValue] || biasValue;
	}
</script>

<svelte:head>
	<title>{channel.channelName} - Channel Details</title>
	<meta
		name="description"
		content={data.note?.paragraphs[0] ??
			channel.description ??
			`Details for ${channel.channelName}`}
	/>
	<meta name="view-transition" content="same-origin" />
</svelte:head>

<!-- Back Button -->
<div class="mb-8 flex items-center justify-between">
	<button
		onclick={goBack}
		class="group inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-2)]"
	>
		<FluentArrowLeft24Regular class="size-4 transition-transform group-hover:-translate-x-1" />
		<span class="text-sm font-medium">Back to Search</span>
	</button>

	<div class="flex items-center gap-2">
		<button
			onclick={toggleFavorite}
			class="group inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-[var(--ink)] transition-colors {isFavorite
				? 'border-red-500/40 bg-red-500/10 hover:border-red-500/60 hover:bg-red-500/20'
				: 'border-[var(--line)] bg-[var(--card)] hover:border-[var(--accent)] hover:bg-[var(--bg-2)]'}"
			title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
		>
			{#if isFavorite}
				<FluentHeart24Filled class="size-4 text-[var(--strong)]" />
			{:else}
				<FluentHeart24Regular class="size-4" />
			{/if}
			<span class="text-sm font-medium">{isFavorite ? 'Favorited' : 'Favorite'}</span>
		</button>

		<a
			href="/newsmix/network"
			class="group inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-2)]"
		>
			<IconNetwork class="size-4" aria-hidden="true" />
			<span class="text-sm font-medium">Network</span>
		</a>

		<button
			onclick={editChannel}
			class="group inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-2)]"
		>
			<FluentEdit24Regular class="size-4" />
			<span class="text-sm font-medium">Edit</span>
		</button>
	</div>
</div>

<!-- Channel Header Card -->
<div
	class="mb-8 rounded-lg border border-[var(--line)] bg-[var(--card)] p-8"
	style="view-transition-name: channel-{channel.channelId}"
>
	<div class="flex flex-col items-center gap-6 text-center">
		<ChannelAvatar
			username={channel.username}
			avatarUrl={channel.avatar}
			alt={channel.channelName}
			size="lg"
			priority={true}
		/>

		<!-- Channel Info -->
		<div class="space-y-3">
			<h1 class="text-3xl font-bold text-[var(--ink)]">
				{channel.displayName}
			</h1>
			<div class="flex flex-col items-center gap-2">
				{#if channel.username}
					<p class="text-[var(--muted)]">
						@{channel.username}
					</p>
				{/if}
				{#if channel.bias}
					<div class="flex items-center gap-2 text-[var(--muted)]">
						<span class="text-sm">Region:</span>
						<span class="text-sm font-medium">{getBiasLabel(channel.bias)}</span>
					</div>
				{/if}
				{#if channelLanguage(channel.username, channel.language)}
					<div class="flex items-center gap-2 text-[var(--muted)]">
						<span class="text-sm">Language:</span>
						<span class="text-sm font-medium">
							{channelLanguage(channel.username, channel.language)}
						</span>
					</div>
				{/if}
				{#if channel.description}
					<p class="max-w-md text-sm text-[var(--muted)]">{channel.description}</p>
				{/if}
			</div>
		</div>
	</div>
</div>

<!-- Editorial context and registry metadata -->
<section class="mb-8 rounded-lg border border-[var(--line)] bg-[var(--card)] p-6">
	<h2 class="mb-3 text-sm font-semibold tracking-wide text-[var(--muted)] uppercase">
		{data.note?.heading ?? 'About this source'}
	</h2>
	{#if data.note}
		{#each data.note.paragraphs as paragraph}
			<p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">{paragraph}</p>
		{/each}
		<div class="mt-4 flex flex-wrap gap-2">
			{#each data.note.topics as topic (topic)}
				<span class="badge badge-outline badge-sm">{topic}</span>
			{/each}
		</div>
	{:else if channel.description}
		<p class="text-sm leading-relaxed text-[var(--muted)]">{channel.description}</p>
	{:else}
		<p class="text-sm leading-relaxed text-[var(--muted)]">
			Tracked source in the Newsmix registry. No editorial notes have been added yet.
		</p>
	{/if}
	<dl class="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-5 text-sm sm:grid-cols-4">
		<div>
			<dt class="text-[var(--muted)]">Channel ID</dt>
			<dd class="font-mono text-xs text-[var(--ink)]">{channel.channelId}</dd>
		</div>
		<div>
			<dt class="text-[var(--muted)]">Rating</dt>
			<dd class="font-semibold text-[var(--ink)]">{channel.rating ?? '—'}</dd>
		</div>
		<div>
			<dt class="text-[var(--muted)]">Destination</dt>
			<dd class="font-semibold text-[var(--ink)]">{channel.destinationName ?? '—'}</dd>
		</div>
		<div>
			<dt class="text-[var(--muted)]">Posting account</dt>
			<dd class="font-semibold text-[var(--ink)]">{channel.accountName ?? '—'}</dd>
		</div>
	</dl>
</section>

<!-- Statistics: citation graph numbers for every channel, TGStat figures for MN_DE -->
<section class="mb-8 rounded-lg border border-[var(--line)] bg-[var(--card)] p-6">
	<h2 class="mb-4 text-sm font-semibold tracking-wide text-[var(--muted)] uppercase">Statistics</h2>
	<dl class="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
		<div>
			<dt class="text-[var(--muted)]">Posts tracked</dt>
			<dd class="font-semibold text-[var(--ink)]">{data.stats.posts.toLocaleString()}</dd>
		</div>
		<div>
			<dt class="text-[var(--muted)]">Times cited</dt>
			<dd class="font-semibold text-[var(--ink)]">{data.stats.cited.toLocaleString()}</dd>
		</div>
		<div>
			<dt class="text-[var(--muted)]">Times citing</dt>
			<dd class="font-semibold text-[var(--ink)]">{data.stats.citing.toLocaleString()}</dd>
		</div>
		{#if data.channelStats}
			<div>
				<dt class="text-[var(--muted)]">Subscribers</dt>
				<dd class="font-semibold text-[var(--ink)]">
					{data.channelStats.subscribers.toLocaleString()}
				</dd>
			</div>
		{/if}
	</dl>
	{#if data.channelStats}
		<div class="mt-4 border-t border-[var(--line)] pt-4 text-sm text-[var(--muted)]">
			<p>
				{data.channelStats.rank} · Citation index {data.channelStats.citationIndex} ·
				{data.channelStats.mentioningChannels} channels mentioning ·
				{data.channelStats.mentions.toLocaleString()} mentions ·
				{data.channelStats.forwards.toLocaleString()} forwards
			</p>
			<a
				href={data.channelStats.url}
				target="_blank"
				rel="noopener noreferrer"
				class="mt-2 inline-block text-primary hover:underline"
			>
				All channel figures on Newsmix · as of {data.channelStats.asOf}
			</a>
		</div>
	{/if}
</section>

{#if data.isAdmin}
	<div class="mb-8 rounded-lg border border-[var(--line)] bg-[var(--card)] p-6">
		<h2 class="mb-4 text-sm font-semibold tracking-wide text-[var(--muted)] uppercase">
			Admin Info
		</h2>
		<dl class="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
			<div>
				<dt class="text-[var(--muted)]">Rating</dt>
				<dd class="text-[var(--ink)]">{channel.rating ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-[var(--muted)]">Active</dt>
				<dd class="text-[var(--ink)]">{channel.isActive ? 'Yes' : 'No'}</dd>
			</div>
			<div>
				<dt class="text-[var(--muted)]">Spread</dt>
				<dd class="text-[var(--ink)]">{channel.isSpread ? 'Yes' : 'No'}</dd>
			</div>
			<div>
				<dt class="text-[var(--muted)]">Destination</dt>
				<dd class="text-[var(--ink)]">{channel.destinationName ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-[var(--muted)]">Posting Account</dt>
				<dd class="text-[var(--ink)]">{channel.accountName ?? '—'}</dd>
			</div>
		</dl>
	</div>
{/if}

<!-- Action Buttons -->
<div class="space-y-3">
	{#if channel.username}
		<a
			href={`https://t.me/${channel.username}`}
			target="_blank"
			rel="noopener noreferrer"
			class="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-6 py-4 font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-2)]"
		>
			<SimpleIconsTelegram class="size-5" />
			Open in Telegram
		</a>
	{:else if channel.invite}
		<a
			href={`https://t.me/+${channel.invite}`}
			target="_blank"
			rel="noopener noreferrer"
			class="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-6 py-4 font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-2)]"
		>
			<SimpleIconsTelegram class="size-5" />
			Join Channel
		</a>
	{:else}
		<div
			class="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-6 py-4 font-medium text-[var(--muted)]"
		>
			<SimpleIconsTelegram class="size-5" />
			Channel can't be joined currently.
		</div>
	{/if}
</div>

<CitationFlow
	name={channel.displayName}
	incoming={data.incoming}
	outgoing={data.outgoing}
	cited={data.stats.cited}
	citing={data.stats.citing}
/>

<!-- Similar channels cover the same region, ordered by rating. -->
<section class="mt-8">
	<h2 class="text-sm font-semibold tracking-wide text-[var(--muted)] uppercase">
		Similar channels
	</h2>
	<p class="mt-1 text-xs text-[var(--muted)]">Other channels from the same region</p>
	<div class="mt-3 flex flex-wrap gap-2">
		{#each data.similar as item (item.channelId)}
			<a
				href={`/newsmix/channel/${item.channelId}`}
				class="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-sm text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-2)]"
			>
				{item.name}
				{#if item.rating}
					<span class="badge badge-sm">{item.rating}</span>
				{/if}
			</a>
		{:else}
			<p class="text-sm text-[var(--muted)]">No similar channels yet.</p>
		{/each}
	</div>
</section>
