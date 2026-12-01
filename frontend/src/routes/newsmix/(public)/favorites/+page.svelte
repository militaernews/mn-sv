<!-- src/routes/favorites/+page.svelte -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import FluentArrowLeft24Regular from '~icons/fluent/arrow-left-24-regular';
	import FluentArrowRight24Regular from '~icons/fluent/arrow-right-24-regular';
	import FluentHeart24Regular from '~icons/fluent/heart-24-regular';
	import { favoritesStore } from '#lib/newsmix/stores/favorites.svelte';
	import ChannelAvatar from '#lib/newsmix/components/ChannelAvatar.svelte';

	import type { PageData } from './$types';
	import type { Channel } from '#lib/newsmix/types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	let channels = $state<Channel[]>([]);
	let loading = $state(true);

	const BIAS_MAP: Record<string, string> = {
		'🇺🇦': 'Ukraine',
		'🇷🇺': 'Russia',
		'🇬🇧': 'United Kingdom',
		'🇯🇵': 'Japan',
		'🇨🇦': 'Canada'
	};

	onMount(() => {
		loadFavorites();
	});

	async function loadFavorites() {
		loading = true;
		await favoritesStore.hydrate(data.user?.id ?? null);
		const favoriteIds = favoritesStore.ids;

		if (favoriteIds.length === 0) {
			channels = [];
			loading = false;
			return;
		}

		try {
			const response = await fetch(`/newsmix/api/favorites?ids=${favoriteIds.join(',')}`);
			const result = await response.json();
			channels = result.channels || [];
		} catch (error) {
			console.error('Failed to load favorites:', error);
			channels = [];
		} finally {
			loading = false;
		}
	}

	function goBack() {
		goto('/');
	}

	function getBiasLabel(biasValue: string): string {
		return BIAS_MAP[biasValue] || biasValue;
	}

	const showEmptyState = $derived(!loading && channels.length === 0);
</script>

<svelte:head>
	<title>Favorites - Telegram Channel Search</title>
	<meta name="description" content="Your favorite Telegram channels" />
</svelte:head>

<!-- Header -->
<div class="mb-8 flex items-center justify-between">
	<button
		onclick={goBack}
		class="group inline-flex items-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-4 py-2 text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-2)]"
	>
		<FluentArrowLeft24Regular class="size-4 transition-transform group-hover:-translate-x-1" />
		<span class="text-sm font-medium">Back to Search</span>
	</button>

	<h1 class="text-2xl font-bold text-[var(--ink)]">
		Favorites {channels.length > 0 ? `(${channels.length})` : ''}
	</h1>
</div>

<!-- Loading State -->
{#if loading}
	<div class="mb-8 flex justify-center py-8">
		<div class="flex items-center gap-3 text-[var(--muted)]">
			<span class="loading loading-md loading-ring"></span>
			<span class="text-sm">Loading favorites...</span>
		</div>
	</div>
{/if}

<!-- Favorites List -->
{#if !loading}
	<div class="space-y-3">
		{#each channels as channel (channel.channelId)}
			<div
				class="group relative rounded-lg border border-[var(--line)] bg-[var(--card)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-2)]"
			>
				<a href={`/newsmix/channel/${channel.channelId}`} class="block p-4">
					<div class="flex items-center gap-4">
						<!-- Avatar -->
						<ChannelAvatar
							username={channel.username}
							avatarUrl={channel.avatar}
							alt={channel.channelName}
							size="md"
						/>

						<!-- Channel Info -->
						<div class="min-w-0 flex-1">
							<h3 class="truncate font-semibold text-[var(--ink)]">
								{channel.channelName}
							</h3>
							<div class="flex items-center gap-2">
								{#if channel.username}
									<p class="text-sm text-[var(--muted)]">
										@{channel.username}
									</p>
								{/if}
								{#if channel.bias}
									<span class="text-xs text-[var(--muted)]">•</span>
									<p class="text-sm text-[var(--muted)]">
										{getBiasLabel(channel.bias)}
									</p>
								{/if}
							</div>
						</div>

						<!-- Arrow -->
						<div class="flex shrink-0 items-center">
							<FluentArrowRight24Regular
								class="size-5 text-[var(--muted)] transition-transform group-hover:translate-x-1"
							/>
						</div>
					</div>
				</a>
			</div>
		{/each}

		<!-- Empty State -->
		{#if showEmptyState}
			<div
				class="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] px-6 py-16 text-center"
			>
				<div
					class="mx-auto mb-5 flex size-16 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card)]"
				>
					<FluentHeart24Regular class="size-8 text-[var(--muted)]" aria-hidden="true" />
				</div>
				<h3 class="text-lg font-semibold text-[var(--ink)]">No favorites yet</h3>
				<p class="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--muted)]">
					Tap the heart on a channel to keep it here. Your list is saved to your account and follows
					you on every device.
				</p>
				<button
					onclick={goBack}
					class="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-content transition-colors hover:brightness-110"
				>
					Browse channels
					<FluentArrowRight24Regular class="size-4" aria-hidden="true" />
				</button>
			</div>
		{/if}
	</div>
{/if}
